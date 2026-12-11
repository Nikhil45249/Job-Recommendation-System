
const fs = require('fs');
const path = require('path');

// ==========================================
// 1. LOAD TECHNOLOGY CATALOGUE
// ==========================================

const taxonomyPath = path.join(
    __dirname,
    '..',
    'data',
    'technology-taxonomy.json'
);

const taxonomy = JSON.parse(
    fs.readFileSync(taxonomyPath, 'utf8')
);

console.log('Technology catalogue loaded!');
console.log('Total technologies:', taxonomy.technologies.length);


// ==========================================
// 2. NORMALIZE TECHNOLOGY TEXT
// ==========================================

function normalizeTechnologyText(text) {
    return String(text || '')
        .toLowerCase()
        .normalize('NFKC')
        .replace(/[._/-]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}


// ==========================================
// 3. SPECIAL MATCHING TERMS
// ==========================================

// These terms map to existing canonical technologies.
// They do not create new technology records.

const specialTerms = {
    'HTML/CSS': ['HTML', 'CSS']
};


// ==========================================
// 4. CREATE SEARCHABLE TECHNOLOGY INDEX
// ==========================================

const technologyIndex = new Map();

for (const technology of taxonomy.technologies) {

    // Add canonical technology name
    const canonicalName = normalizeTechnologyText(
        technology.name
    );

    if (
        canonicalName &&
        !technologyIndex.has(canonicalName)
    ) {
        technologyIndex.set(canonicalName, technology);
    }

    // Add special matching terms
    for (const term of specialTerms[technology.name] || []) {

        const normalizedTerm = normalizeTechnologyText(term);

        if (
            normalizedTerm &&
            !technologyIndex.has(normalizedTerm)
        ) {
            technologyIndex.set(normalizedTerm, technology);
        }
    }

    // Add technology aliases
    for (const alias of technology.aliases || []) {

        const normalizedAlias = normalizeTechnologyText(alias);

        if (
            normalizedAlias &&
            !technologyIndex.has(normalizedAlias)
        ) {
            technologyIndex.set(normalizedAlias, technology);
        }
    }
}

console.log('\nTechnology index created!');
console.log('Total searchable terms:', technologyIndex.size);


// ==========================================
// 5. EXTRACT SKILLS FROM TEXT
// ==========================================

function extractSkills(text) {

    const normalizedText = normalizeTechnologyText(text);

    if (!normalizedText) {
        return [];
    }

    const matchedSkills = [];

    for (const [searchTerm, technology] of technologyIndex) {

        if (!searchTerm) {
            continue;
        }

        // Escape special regex characters
        const escapedTerm = searchTerm.replace(
            /[.*+?^${}()|[\]\\]/g,
            '\\$&'
        );

        // Match complete words or phrases.
        // Allows punctuation around technology names.
        const regex = new RegExp(
            `(^|[^\\p{L}\\p{N}])${escapedTerm}(?![\\p{L}\\p{N}])`,
            'iu'
        );

        if (regex.test(normalizedText)) {

            matchedSkills.push({
                name: technology.name,
                canonicalId: technology.canonical_id
            });
        }
    }


    // ==========================================
    // 6. REMOVE DUPLICATE CANONICAL TECHNOLOGIES
    // ==========================================

    const uniqueSkills = [
        ...new Map(
            matchedSkills.map(skill => [
                skill.canonicalId,
                skill
            ])
        ).values()
    ];


    // ==========================================
    // 7. REMOVE OVERLAPPING TECHNOLOGY MATCHES
    // ==========================================

    const filteredSkills = uniqueSkills.filter(skill => {

        return !uniqueSkills.some(otherSkill => {

            if (skill.canonicalId === otherSkill.canonicalId) {
                return false;
            }

            const shorterName = normalizeTechnologyText(
                skill.name
            );

            const longerName = normalizeTechnologyText(
                otherSkill.name
            );

            return (
                longerName.length > shorterName.length &&
                longerName.startsWith(shorterName + ' ')
            );
        });
    });

    return filteredSkills;
}


// ==========================================
// 8. TEST TEXT NORMALIZATION
// ==========================================

console.log('\nText normalization tests:');

console.log(normalizeTechnologyText('Node.JS'));
console.log(normalizeTechnologyText('React.js'));
console.log(normalizeTechnologyText('Mongo-DB'));
console.log(normalizeTechnologyText('  PYTHON  '));


// ==========================================
// 9. TEST SKILL EXTRACTION
// ==========================================

const testDescription = `
    We are looking for a Full Stack Developer.

    Required skills:
    JavaScript, TypeScript, Node.js, Express.js,
    React.js, Angular, MongoDB, MySQL, PostgreSQL,
    Python, Java, PHP, Docker, Kubernetes,
    AWS, Git, HTML, CSS, Redis, GraphQL.

    Experience with REST APIs and Microservices is preferred.
`;

console.log('\nExtracted skills:');

console.dir(
    extractSkills(testDescription),
    { depth: null }
);
