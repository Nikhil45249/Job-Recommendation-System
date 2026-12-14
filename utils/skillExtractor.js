const fs = require('fs');
const path = require('path');

// ======================================================
// 1. LOAD TECHNOLOGY TAXONOMY
// ======================================================

const taxonomyPath = path.join(
    __dirname,
    '..',
    'data',
    'technology-taxonomy.json'
);

if (!fs.existsSync(taxonomyPath)) {
    throw new Error(`Technology taxonomy not found: ${taxonomyPath}`);
}

const taxonomy = JSON.parse(
    fs.readFileSync(taxonomyPath, 'utf8')
);

if (!Array.isArray(taxonomy.technologies)) {
    throw new Error(
        'Invalid taxonomy: technologies must be an array.'
    );
}

// ======================================================
// 2. TEXT NORMALIZATION
// ======================================================

function normalizeTechnologyTextPreserveCase(text) {
    return String(text || '')
        .normalize('NFKC')
        .replace(/\.net\b/gi, ' dotnet ')
        .replace(/[^\p{L}\p{N}+#]+/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function normalizeTechnologyText(text) {
    return normalizeTechnologyTextPreserveCase(text)
        .toLowerCase();
}



function normalizeTechnologyTextWithPositions(text) {
    const originalText = String(text || '');
    const segments = [];

    const segmenter = new Intl.Segmenter(undefined, {
        granularity: 'grapheme'
    });

    for (const item of segmenter.segment(originalText)) {
        const normalized = item.segment.normalize('NFKC');

        for (const character of normalized) {
            segments.push({
                character,
                start: item.index,
                end: item.index + item.segment.length
            });
        }
    }

    const replaced = [];

    for (let i = 0; i < segments.length; i++) {
        const current = segments[i];

        const isDotNet =
            current.character === '.' &&
            segments[i + 1]?.character.toLowerCase() === 'n' &&
            segments[i + 2]?.character.toLowerCase() === 'e' &&
            segments[i + 3]?.character.toLowerCase() === 't' &&
            !/[A-Za-z0-9_]/.test(
                segments[i + 4]?.character || ''
            );

        if (isDotNet) {
            const start = current.start;
            const end = segments[i + 3].end;

            for (const character of ' dotnet ') {
                replaced.push({ character, start, end });
            }

            i += 3;
            continue;
        }

        replaced.push(current);
    }

    const output = [];

    for (const item of replaced) {
        const isAllowed = /[\p{L}\p{N}+#]/u.test(item.character);
        const character = isAllowed ? item.character : ' ';

        if (character === ' ') {
            if (
                output.length === 0 ||
                output[output.length - 1].character === ' '
            ) {
                if (output.length > 0) {
                    output[output.length - 1].end = item.end;
                }
                continue;
            }
        }

        output.push({
            character,
            start: item.start,
            end: item.end
        });
    }

    while (output.length && output[0].character === ' ') {
        output.shift();
    }

    while (
        output.length &&
        output[output.length - 1].character === ' '
    ) {
        output.pop();
    }

    const normalizedText = output
        .map(item => item.character)
        .join('');

    const positionMap = [];

    for (const item of output) {
        for (let i = 0; i < item.character.length; i++) {
            positionMap.push({
                start: item.start,
                end: item.end
            });
        }
    }

    return {
        normalizedText,
        positionMap
    };
}



// ======================================================
// 3. CANONICAL NAME OVERRIDES
// ======================================================

const canonicalNameOverrides = {
    'Haksell': 'Haskell',
    'React.js': 'React',
    'Angular.js': 'Angular',
    'Torch/PyTorch': 'PyTorch',
    'Amazon Web Services (AWS)': 'AWS',
    'Microsoft Azure': 'Azure',
    'Golang': 'Go',
    'Apache Kafka': 'Kafka',
    'GraphGL': 'GraphQL',
    'Microsoft PowerBI': 'Power BI',
    'Huggingface Transformers': 'Hugging Face Transformers',
    'Virtual Basic (VB)': 'Visual Basic',
    'MS Dynamics AX': 'Microsoft Dynamics AX'
};

// ======================================================
// 4. SPECIAL SEARCH TERMS
// ======================================================

const specialTerms = {
    'Node.js': [
        'NodeJS',
        'Node JS'
    ],

    'Kubernetes': [
        'k8s'
    ],

    'Go': [
        'Go language',
        'Go programming'
    ],

    'AWS': [
        'Amazon Web Services'
    ]
};

// ======================================================
// 5. UNRELIABLE ALIAS CONFIGURATION
// ======================================================

const ignoredAliasesByTechnology = {
    'Haksell': [
        'Haskell'
    ],

    'SASS': [
        'CSS',
        'SAS',
        'SCSS'
    ],

    'SCSS': [
        'SASS'
    ],

    'SAP EWM': [
        'SAP WM'
    ]
};

const caseSensitiveTerms = new Set([
    'go',
    'c',
    'r',
    'ai',
    'qa',
    'ea',
    'qt',
    's3',
    'js',
    'ts',
    'k6'
]);

// ======================================================
// 6. DUPLICATE RECORD SELECTION
// ======================================================

function getRecordQualityScore(record) {
    let score = 0;

    if (record.description) {
        score += 30;
    }

    if (record.explanation) {
        score += 20;
    }

    score += Number(record.revision || 0) * 10;

    if (record.lifecycle === 'active') {
        score += 5;
    }

    if (Array.isArray(record.category_ids)) {
        score += record.category_ids.length;
    }

    if (Array.isArray(record.domain_ids)) {
        score += record.domain_ids.length;
    }

    return score;
}

function selectBestRecord(records, canonicalName) {
    return [...records].sort((a, b) => {

        const aExact = a.name === canonicalName ? 1 : 0;
        const bExact = b.name === canonicalName ? 1 : 0;

        if (aExact !== bExact) {
            return bExact - aExact;
        }

        const scoreDifference =
            getRecordQualityScore(b) -
            getRecordQualityScore(a);

        if (scoreDifference !== 0) {
            return scoreDifference;
        }

        return String(b.updated_at || '')
            .localeCompare(String(a.updated_at || ''));

    })[0];
}

// ======================================================
// 7. BUILD CANONICAL TECHNOLOGY COLLECTION
// ======================================================

const canonicalGroups = new Map();

for (const record of taxonomy.technologies) {

    const canonicalName =
        canonicalNameOverrides[record.name] ||
        record.name;

    const key = normalizeTechnologyText(canonicalName);

    if (!key) continue;

    if (!canonicalGroups.has(key)) {
        canonicalGroups.set(key, {
            canonicalName,
            records: []
        });
    }

    canonicalGroups.get(key).records.push(record);
}

const originalCanonicalNames = new Set(
    taxonomy.technologies.map(record =>
        normalizeTechnologyText(record.name)
    )
);

for (const [source, target] of Object.entries(
    canonicalNameOverrides
)) {
    if (!originalCanonicalNames.has(
        normalizeTechnologyText(target)
    )) {
        throw new Error(
            `Invalid canonical override: ${source} -> ${target}. ` +
            `Target does not exist in taxonomy.`
        );
    }
}

const canonicalTechnologyMap = new Map();

for (const [key, group] of canonicalGroups) {

    const selectedRecord = selectBestRecord(
        group.records,
        group.canonicalName
    );

    canonicalTechnologyMap.set(key, {
        name: group.canonicalName,
        canonicalId: selectedRecord.canonical_id,
        requiresContext: group.records.some(
            record => record.requires_context === true
        )
    });
}

// ======================================================
// 8. CANONICAL NAME LOOKUP
// ======================================================

const canonicalNameLookup = new Map(
    canonicalTechnologyMap
);

// ======================================================
// 9. SEARCH INDEX CONSTRUCTION
// ======================================================

const technologyIndex = new Map();

const diagnostics = {
    acceptedAliases: 0,
    ignoredAliases: 0,
    rejectedAmbiguousAliases: 0,
    shadowedAliasConflicts: 0,
    duplicateCanonicalGroups: 0
};

for (const group of canonicalGroups.values()) {
    if (group.records.length > 1) {
        diagnostics.duplicateCanonicalGroups++;
    }
}

function addSearchTerm(term, technology, source) {

    const key = normalizeTechnologyText(term);

    if (!key || !technology) {
        return false;
    }

    if (technologyIndex.has(key)) {
        return false;
    }

    technologyIndex.set(key, {
        searchTerm: String(term),
        technology,
        source
    });

    return true;
}

// ------------------------------------------------------
// PRIORITY 1: CANONICAL TECHNOLOGY NAMES
// ------------------------------------------------------

for (const record of taxonomy.technologies) {

    const canonicalName =
        canonicalNameOverrides[record.name] ||
        record.name;

    const technology = canonicalNameLookup.get(
        normalizeTechnologyText(canonicalName)
    );

    if (!technology) continue;

    addSearchTerm(
        record.name,
        technology,
        'canonical'
    );

    addSearchTerm(
        canonicalName,
        technology,
        'canonical'
    );
}

// ------------------------------------------------------
// PRIORITY 2: EXPLICIT SPECIAL TERMS
// ------------------------------------------------------

for (const [targetName, terms] of Object.entries(
    specialTerms
)) {

    const technology = canonicalNameLookup.get(
        normalizeTechnologyText(targetName)
    );

    if (!technology) {
        console.warn(
            `Special term target not found: ${targetName}`
        );

        continue;
    }

    for (const term of terms) {
        addSearchTerm(
            term,
            technology,
            'special'
        );
    }
}

// ------------------------------------------------------
// PRIORITY 3: COLLECT TAXONOMY ALIASES
// ------------------------------------------------------

const aliasCandidates = new Map();

for (const record of taxonomy.technologies) {

    const canonicalName =
        canonicalNameOverrides[record.name] ||
        record.name;

    const technology = canonicalNameLookup.get(
        normalizeTechnologyText(canonicalName)
    );

    if (!technology) continue;

    const ignoredAliases =
        ignoredAliasesByTechnology[record.name] || [];

    for (const alias of record.aliases || []) {

        const aliasKey = normalizeTechnologyText(alias);

        const isIgnored = ignoredAliases.some(
            ignored =>
                normalizeTechnologyText(ignored) === aliasKey
        );

        if (isIgnored) {
            diagnostics.ignoredAliases++;
            continue;
        }

        if (!aliasKey) continue;

        if (!aliasCandidates.has(aliasKey)) {
            aliasCandidates.set(aliasKey, {
                term: alias,
                technologies: new Map()
            });
        }

        aliasCandidates.get(aliasKey).technologies.set(
            technology.canonicalId,
            technology
        );
    }
}

// ------------------------------------------------------
// PRIORITY 4: ACCEPT ONLY SAFE ALIASES
// ------------------------------------------------------

for (const [key, candidate] of aliasCandidates) {

    const owners = [
        ...candidate.technologies.values()
    ];

    if (technologyIndex.has(key)) {

        const existing = technologyIndex.get(key);

        const conflictingOwners = owners.some(
            owner =>
                owner.canonicalId !==
                existing.technology.canonicalId
        );

        if (conflictingOwners) {
            diagnostics.shadowedAliasConflicts++;
        }

        continue;
    }

    if (owners.length !== 1) {
        diagnostics.rejectedAmbiguousAliases++;
        continue;
    }

    if (addSearchTerm(
        candidate.term,
        owners[0],
        'alias'
    )) {
        diagnostics.acceptedAliases++;
    }
}

// ======================================================
// 10. COMPILE SEARCH MATCHERS
// ======================================================

function escapeRegex(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const compiledMatchers = [];

for (const [key, entry] of technologyIndex) {

    const requiresCaseSensitiveMatch =
        caseSensitiveTerms.has(key) ||
        (
            entry.technology.requiresContext &&
            !key.includes(' ') &&
            key.length <= 3
        );

    const searchText =
        normalizeTechnologyTextPreserveCase(
            entry.searchTerm
        );

    if (!searchText) continue;

    const escapedTerm = escapeRegex(searchText);

    const regex = new RegExp(
        `(^|[^\\p{L}\\p{N}_+#])${escapedTerm}` +
        `(?![\\p{L}\\p{N}_+#])`,
        requiresCaseSensitiveMatch ? 'u' : 'iu'
    );

    compiledMatchers.push({
        searchTerm: entry.searchTerm,
        technology: entry.technology,
        regex,
        caseSensitive: requiresCaseSensitiveMatch
    });
}

// ======================================================
// 11. EXTRACT SKILLS
// ======================================================



function extractSkills(text) {
    if (typeof text !== 'string' || !text.trim()) {
        return [];
    }

    const {
        normalizedText,
        positionMap
    } = normalizeTechnologyTextWithPositions(text);

    if (!normalizedText) {
        return [];
    }

    const matchedSkills = new Map();

    for (const matcher of compiledMatchers) {
        matcher.regex.lastIndex = 0;

        const match = matcher.regex.exec(normalizedText);

        if (!match) continue;

        const technology = matcher.technology;

        if (matchedSkills.has(technology.canonicalId)) {
            continue;
        }

        // Exclude the leading boundary character from the match.
        const normalizedStart = match.index + match[1].length;
        const normalizedEnd = normalizedStart +
            match[0].length - match[1].length;

        // Map normalized positions back to original text positions.
        const startIndex = positionMap[normalizedStart].start;
        const endIndex = positionMap[normalizedEnd - 1].end;

        // Extract the exact original text.
        const matchedText = text.slice(startIndex, endIndex);

        matchedSkills.set(technology.canonicalId, {
            name: technology.name,
            canonicalId: technology.canonicalId,
            matchedText,
            startIndex,
            endIndex
        });
    }

    return [...matchedSkills.values()];
}



// ======================================================
// 12. EXTRACTOR STATISTICS
// ======================================================

function getExtractorStats() {

    return {
        taxonomyRecords: taxonomy.technologies.length,
        canonicalTechnologies: canonicalTechnologyMap.size,
        searchableTerms: technologyIndex.size,
        compiledMatchers: compiledMatchers.length,
        ...diagnostics
    };
}
// ======================================================
// 13. UNKNOWN SKILL CANDIDATE DETECTION
// ======================================================

function findUnknownSkillCandidates(text, extractedSkills = []) {

    // Normalize all already-recognized skills.
    const knownSkills = new Set(
        extractedSkills
            .filter(skill =>
                skill && typeof skill.name === 'string'
            )
            .map(skill =>
                normalizeTechnologyText(skill.name)
            )
    );

    // Generic job-description words that are not technologies.
    const ignoredWords = new Set([
        'required',
        'preferred',
        'skills',
        'skill',
        'experience',
        'knowledge',
        'working',
        'ability',
        'strong',
        'good',
        'excellent',
        'responsibilities',
        'qualifications',
        'education',
        'development',
        'developer',
        'engineer',
        'candidate',
        'role',
        'job',
        'team',
        'years',
        'year',
        'must',
        'should',
        'will',
        'plus',
        'proficiency'
    ]);

    // Find capitalized words and short capitalized phrases.
    const words = String(text || '').match(
        /\b[A-Z][A-Za-z0-9+#.-]*(?:\s+[A-Z][A-Za-z0-9+#.-]*){0,2}\b/g
    ) || [];

    const candidates = new Set();

    for (const word of words) {

        const candidate = word.trim();

        const normalizedCandidate =
            normalizeTechnologyText(candidate);

        if (normalizedCandidate.length < 2) {
            continue;
        }

        // Ignore generic headings such as Required.
        if (ignoredWords.has(normalizedCandidate)) {
            continue;
        }

        // Ignore phrases made entirely of generic words.
        const candidateWords =
            normalizedCandidate.split(' ');

        if (
            candidateWords.every(part =>
                ignoredWords.has(part)
            )
        ) {
            continue;
        }

        // Ignore technologies already recognized by taxonomy.
        if (knownSkills.has(normalizedCandidate)) {
            continue;
        }

        candidates.add(candidate);
    }

    return [...candidates];
}

// ======================================================
// 14. EXPORT FUNCTIONS
// ======================================================

module.exports = {
    extractSkills,
    normalizeTechnologyText,
    getExtractorStats,
    findUnknownSkillCandidates
};

// ======================================================
// 15. TESTS
// ======================================================

if (require.main === module) {

    const assert = require('assert');

    console.log('\n================================');
    console.log('TECHNOLOGY SKILL EXTRACTOR');
    console.log('================================');

    console.log('\nTechnology catalogue loaded!');

    console.log(
        'Total technology records:',
        taxonomy.technologies.length
    );

    console.log('\nTechnology index created!');

    console.log(
        JSON.stringify(getExtractorStats(), null, 2)
    );

    // --------------------------------------------------
    // NORMALIZATION TESTS
    // --------------------------------------------------

    console.log('\nNORMALIZATION TESTS');

    const normalizationTests = [
        ['Node.js', 'node js'],
        ['React.js', 'react js'],
        ['MongoDB', 'mongodb'],
        ['.NET', 'dotnet'],
        ['ASP.NET', 'asp dotnet'],
        ['.NET Core', 'dotnet core'],
        ['C++', 'c++'],
        ['C#', 'c#']
    ];

    for (const [input, expected] of normalizationTests) {

        const actual = normalizeTechnologyText(input);

        const passed = actual === expected;

        console.log(
            `${passed ? 'PASS' : 'FAIL'} | ${input} -> ${actual}`
        );

        assert.strictEqual(
            actual,
            expected,
            `Normalization failed for ${input}`
        );
    }

    // --------------------------------------------------
    // SKILL EXTRACTION TESTS
    // --------------------------------------------------

    console.log('\nSKILL EXTRACTION TESTS');

    let failedTests = 0;

    function runTest(description, text, check) {

        const results = extractSkills(text);

        const names = results.map(skill => skill.name);

        const passed = check(names);

        console.log(
            `${passed ? 'PASS' : 'FAIL'} | ${description}`
        );

        if (!passed) {
            failedTests++;

            console.log('Actual results:', names);
        }

        return passed;
    }

    runTest(
        'Go developer detects Go',
        'We need an experienced Go developer.',
        names => names.includes('Go')
    );

    runTest(
        'Ordinary lowercase go is ignored',
        'We go beyond expectations.',
        names => !names.includes('Go')
    );

    runTest(
        'CSS does not become SASS or HTML/CSS',
        'Experience with CSS is required.',
        names =>
            !names.includes('SASS') &&
            !names.includes('HTML/CSS')
    );

    runTest(
        'SCSS remains separate',
        'Experience with SCSS.',
        names =>
            names.includes('SCSS') &&
            !names.includes('SASS')
    );

    runTest(
        'SASS remains separate',
        'Experience with SASS.',
        names =>
            names.includes('SASS') &&
            !names.includes('SCSS')
    );

    runTest(
        'GraphGL resolves to GraphQL',
        'Experience with GraphGL.',
        names => names.includes('GraphQL')
    );

    runTest(
        'NodeJS resolves to Node.js',
        'Experience with NodeJS.',
        names => names.includes('Node.js')
    );

    runTest(
        '.NET Core is detected',
        'Experience with .NET Core.',
        names => names.includes('.NET Core')
    );

    runTest(
        'ASP.NET is detected',
        'Experience with ASP.NET.',
        names => names.includes('ASP.NET')
    );

    runTest(
        'Net salary does not become .NET',
        'The role offers a competitive net salary.',
        names =>
            !names.some(name =>
                normalizeTechnologyText(name)
                    .startsWith('dotnet')
            )
    );

    runTest(
        'HTML/CSS combined phrase is detected',
        'Experience with HTML/CSS.',
        names => names.includes('HTML/CSS')
    );

    // --------------------------------------------------
    // REALISTIC JOB DESCRIPTION TEST
    // --------------------------------------------------

    console.log('\nREALISTIC JOB DESCRIPTION TEST');

    const testDescription = `
        We are looking for a Full Stack Developer.

        Required skills:
        JavaScript, TypeScript, Node.js, Express.js,
        React.js, Angular, MongoDB, MySQL,
        PostgreSQL, Python, Java, PHP,
        Docker, Kubernetes, AWS, Git,
        HTML, CSS, Redis, GraphQL and REST APIs.

        Experience with microservices is preferred.
    `;

    const extractedSkills = extractSkills(testDescription);

    console.log(
        JSON.stringify(extractedSkills, null, 2)
    );

       // --------------------------------------------------
    // EVIDENCE AND POSITION TESTS
    // --------------------------------------------------

    console.log('\n================================');
    console.log('TEST SUMMARY');
    console.log('================================');

    // --------------------------------------------------
    // EVIDENCE AND POSITION TESTS
    // --------------------------------------------------

    console.log('\nEVIDENCE AND POSITION TESTS');

    function runEvidenceTest(description, sourceText, skillName, expectedText) {
        const skill = extractSkills(sourceText).find(
            item => item.name === skillName
        );

        const passed = Boolean(
            skill &&
            skill.matchedText === expectedText &&
            sourceText.slice(skill.startIndex, skill.endIndex) === expectedText
        );

        console.log(
            `${passed ? 'PASS' : 'FAIL'} | ${description}`
        );

        if (!passed) {
            failedTests++;
            console.log('Actual result:', skill || 'Skill not found');
        }
    }

    runEvidenceTest(
        'Node.js preserves original punctuation and positions',
        'Build APIs with Node.js and Express.',
        'Node.js',
        'Node.js'
    );

    runEvidenceTest(
        '.NET evidence includes the original dot',
        'Experience with .NET development.',
        '.NET',
        '.NET'
    );

    runEvidenceTest(
        'HTML/CSS preserves the original comma',
        'Experience with HTML, CSS and JavaScript.',
        'HTML/CSS',
        'HTML, CSS'
    );

    runEvidenceTest(
        'Unicode characters before a skill preserve positions',
        '🚀 Build with Node.js',
        'Node.js',
        'Node.js'
    );

    // --------------------------------------------------
    // UNKNOWN SKILL CANDIDATE TEST
    // --------------------------------------------------

    console.log('\nUNKNOWN SKILL CANDIDATE TEST');

    const sampleText = `
        Required skills:
        Node.js, React, MongoDB, Bun, Drizzle ORM
    `;

    const knownSkills = extractSkills(sampleText);

    const unknownCandidates = findUnknownSkillCandidates(
        sampleText,
        knownSkills
    );

    console.log('Known skills:');

    console.log(
        knownSkills.map(skill => skill.name)
    );

    console.log('Unknown candidates:');

    console.log(unknownCandidates);

    const expectedUnknownCandidates = [
        'Bun',
        'Drizzle ORM'
    ];

    const unknownTestsPassed =
        JSON.stringify(unknownCandidates) ===
        JSON.stringify(expectedUnknownCandidates);

    console.log(
        `${unknownTestsPassed ? 'PASS' : 'FAIL'} | ` +
        'Ignores Required and detects Bun and Drizzle ORM'
    );

    if (!unknownTestsPassed) {
        failedTests++;
        console.log('Expected:', expectedUnknownCandidates);
        console.log('Actual:', unknownCandidates);
    }

    // --------------------------------------------------
    // FINAL OVERALL SUMMARY
    // --------------------------------------------------

        const totalTests = 24;
    const passedTests = totalTests - failedTests;

    console.log('\n================================');
    console.log('FINAL TEST SUMMARY');
    console.log('================================');

    console.log('Total tests:', totalTests);
    console.log('Passed:', passedTests);
    console.log('Failed:', failedTests);

    if (failedTests > 0) {
        process.exitCode = 1;
        console.log('\nSome tests need attention.');
    } else {
        console.log('\nAll tests passed successfully!');
    }

    console.log('\n================================');
    console.log('ALL TESTING COMPLETED');
    console.log('================================');
}

