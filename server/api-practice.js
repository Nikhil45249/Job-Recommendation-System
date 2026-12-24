
require('dotenv').config();

const he = require('he');
const mongoose = require('mongoose');

const JSONbig = require('json-bigint')({
    storeAsString: true
});

const connectDB = require('./src/db/db');
const jobModel = require('./src/models/job.model');
const { extractSkills } = require('../utils/skillExtractor');


// ======================================
// 1. NORMALIZE EXPERIENCE LEVEL
// ======================================

function normalizeExperienceLevel(description, title) {
    const text = `${title || ''} ${description || ''}`.toLowerCase();
    const normalizedTitle = (title || '').toLowerCase();

    if (/\bintern(ship)?\b/.test(text)) {
        return 'internship';
    }

    if (/\b(fresher|freshers)\b/.test(text)) {
        return 'fresher';
    }

    if (/\b(senior|lead|principal)\b/.test(normalizedTitle)) {
        return 'senior';
    }

    const rangeMatch = text.match(
        /\b(\d+)\s*(?:-|–|to)\s*(\d+)\s*\+?\s*years?\b/
    );

    if (rangeMatch) {
        const minYears = Number(rangeMatch[1]);
        const maxYears = Number(rangeMatch[2]);

        if (maxYears <= 1) return 'entry';
        if (minYears >= 5) return 'senior';
        if (minYears >= 2 && maxYears <= 4) return 'mid';

        return 'not_specified';
    }

    const plusMatch = text.match(/\b(\d+)\+\s*years?\b/);

    if (plusMatch) {
        const years = Number(plusMatch[1]);

        if (years <= 1) return 'entry';
        if (years <= 4) return 'mid';

        return 'senior';
    }

    const exactMatch = text.match(/\b(\d+)\s*years?\b/);

    if (exactMatch) {
        const years = Number(exactMatch[1]);

        if (years <= 1) return 'entry';
        if (years <= 4) return 'mid';

        return 'senior';
    }

    return 'not_specified';
}


// ======================================
// 2. NORMALIZE LOCATION
// ======================================

function normalizeLocation(location) {
    if (!location) {
        return 'Not specified';
    }

    const normalizedLocation = location.toLowerCase().trim();

    if (
        normalizedLocation.includes('work from home') ||
        normalizedLocation.includes('remote')
    ) {
        return 'Remote';
    }

    if (normalizedLocation.includes('hybrid')) {
        return 'Hybrid';
    }

    const cityAliases = {
        bangalore: 'Bengaluru',
        kolkatta: 'Kolkata',
        gurgaon: 'Gurugram',
        bombay: 'Mumbai',
        calcutta: 'Kolkata'
    };

    const formattedLocation = location
        .trim()
        .toLowerCase()
        .replace(/\b\w/g, char => char.toUpperCase());

    return formattedLocation.replace(
        /\b(bangalore|kolkatta|gurgaon|bombay|calcutta)\b/gi,
        city => cityAliases[city.toLowerCase()]
    );
}


// ======================================
// 3. CLEAN DESCRIPTION
// ======================================

function cleanDescription(description) {
    if (!description) {
        return '';
    }

    return he.decode(
        String(description).replace(/<[^>]*>/g, ' ')
    ).replace(/\s+/g, ' ').trim();
}


// ======================================
// 4. EXTRACT SALARY FROM DESCRIPTION
// ======================================

function extractSalaryFromDescription(description) {
    if (!description) {
        return null;
    }

    const salaryMatch = description.match(
        /\b(?:salary|budget|ctc|compensation)\s*[:\-]?\s*(?:₹|rs\.?|inr)?\s*(\d[\d,]*(?:\.\d+)?(?:\s*(?:-|–|to)\s*\d[\d,]*(?:\.\d+)?)?\s*(?:lpa|l\.p\.a\.|lakhs?|lacs?|crores?|per\s+(?:month|annum|hour|day)|monthly|yearly|annual|p\.a\.|\/\s*(?:month|year|hr|hour|day))?)/i
    );

    return salaryMatch ? salaryMatch[1].trim() : null;
}


// ======================================
// 5. NORMALIZE SALARY
// ======================================

function normalizeSalary(salary) {
    if (!salary) {
        return {
            min: null,
            max: null,
            currency: 'INR',
            period: 'not_specified'
        };
    }

    const normalizedSalary = String(salary).toLowerCase().trim();

    let period = 'not_specified';

    if (/hour|hourly|per hr/.test(normalizedSalary)) {
        period = 'hourly';
    } else if (/day|daily|per day/.test(normalizedSalary)) {
        period = 'daily';
    } else if (/month|monthly|per month/.test(normalizedSalary)) {
        period = 'monthly';
    } else if (
        /year|yearly|annual|annum|p\.a\.|lpa|l\.p\.a\.|per annum|\bpa\b/.test(normalizedSalary)
    ) {
        period = 'yearly';
    }

    const numbers = normalizedSalary.match(/\d[\d,]*(?:\.\d+)?/g);

    if (!numbers) {
        return {
            min: null,
            max: null,
            currency: 'INR',
            period
        };
    }

    const parsedNumbers = numbers.map(value =>
        Number(value.replace(/,/g, ''))
    );

    let multiplier = 1;

    if (/crore|crores/.test(normalizedSalary)) {
        multiplier = 10000000;
    } else if (
        /lakh|lakhs|lac|lacs|\blpa\b|l\.p\.a\./.test(normalizedSalary)
    ) {
        multiplier = 100000;
    }

    return {
        min: parsedNumbers[0] * multiplier,
        max: parsedNumbers[parsedNumbers.length - 1] * multiplier,
        currency: 'INR',
        period
    };
}


// ======================================
// 6. NORMALIZE EMPLOYMENT TYPE
// ======================================

function normalizeEmploymentType(type) {
    if (!type) {
        return 'not_specified';
    }

    const normalizedType = String(type)
        .toLowerCase()
        .trim()
        .replace(/[_\s]+/g, '-');

    if (/^full-time$/.test(normalizedType)) {
        return 'full-time';
    }

    if (/^part-time$/.test(normalizedType)) {
        return 'part-time';
    }

    if (/contract/.test(normalizedType)) {
        return 'contract';
    }

    if (/intern/.test(normalizedType)) {
        return 'internship';
    }

    if (/temporary|temp/.test(normalizedType)) {
        return 'temporary';
    }

    return 'not_specified';
}


// ======================================
// 7. NORMALIZE JOOBLE JOB
// ======================================

function normalizeJoobleJob(job) {
    const description = cleanDescription(job.snippet);

    const salaryText =
        job.salary && String(job.salary).trim()
            ? job.salary
            : extractSalaryFromDescription(description);

    // Use the central technology skill extractor.
    const requiredSkills = [
        ...new Set(
            extractSkills(description).map(skill => skill.name)
        )
    ];

    return {
        title: String(job.title || '').trim(),

        companyName: String(job.company || '').trim(),

        description,

        requiredSkills,

        location: normalizeLocation(job.location),

        salary: normalizeSalary(salaryText),

        employmentType: normalizeEmploymentType(job.type),

        experienceLevel: normalizeExperienceLevel(
            description,
            job.title
        ),

        sources: [
            {
                sourceName: 'Jooble',
                sourceUrl: String(job.link || '').trim(),
                sourceJobId: job.id ? String(job.id) : null,
                applicationUrl: String(job.link || '').trim()
            }
        ]
    };
}


// ======================================
// 8. VALIDATE NORMALIZED JOB
// ======================================

function isValidJob(job) {
    return Boolean(
        job.title &&
        job.companyName &&
        job.description &&
        job.location &&
        job.sources[0].sourceUrl &&
        job.sources[0].applicationUrl
    );
}


// ======================================
// 9. NORMALIZE TEXT FOR DUPLICATE CHECK
// ======================================

function normalizeIdentityText(value) {
    return String(value || '')
        .toLowerCase()
        .normalize('NFKC')
        .replace(/[^\p{L}\p{N}]+/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}


function escapeRegex(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}


// ======================================
// 10. CHECK WHETHER SOURCE ALREADY EXISTS
// ======================================

async function findExistingSource(job) {
    const source = job.sources[0];

    const conditions = [
        {
            'sources.sourceUrl': source.sourceUrl
        }
    ];

    if (source.sourceJobId) {
        conditions.push({
            'sources.sourceName': 'Jooble',
            'sources.sourceJobId': source.sourceJobId
        });
    }

    return jobModel.findOne({
        $or: conditions
    });
}


// ======================================
// 11. CHECK WHETHER SAME JOB ALREADY EXISTS
// ======================================

async function findExistingJob(job) {
    const title = normalizeIdentityText(job.title);
    const company = normalizeIdentityText(job.companyName);
    const location = normalizeIdentityText(job.location);
    const description = normalizeIdentityText(job.description);

    const existingJobs = await jobModel.find({
        title: new RegExp(`^${escapeRegex(job.title.trim())}$`, 'i'),
        companyName: new RegExp(`^${escapeRegex(job.companyName.trim())}$`, 'i'),
        location: new RegExp(`^${escapeRegex(job.location.trim())}$`, 'i')
    });

    return existingJobs.find(existing => {
        return (
            normalizeIdentityText(existing.title) === title &&
            normalizeIdentityText(existing.companyName) === company &&
            normalizeIdentityText(existing.location) === location &&
            normalizeIdentityText(existing.description) === description
        );
    });
}



// ======================================
// 12. JOB SEARCH CONFIGURATION
// ======================================

// 14 categories, 2 keywords per category.
const SEARCH_CATEGORIES = [
    {
        category: 'IT & Software',
        keywords: ['Software Developer', 'Web Developer']
    },
    {
        category: 'Data & Analytics',
        keywords: ['Data Analyst', 'Data Scientist']
    },
    {
        category: 'Cloud & Cybersecurity',
        keywords: ['DevOps Engineer', 'Cybersecurity Analyst']
    },
    {
        category: 'Engineering',
        keywords: ['Mechanical Engineer', 'Civil Engineer']
    },
    {
        category: 'Design',
        keywords: ['UI UX Designer', 'Graphic Designer']
    },
    {
        category: 'Marketing',
        keywords: ['Digital Marketing Executive', 'SEO Specialist']
    },
    {
        category: 'Finance',
        keywords: ['Accountant', 'Financial Analyst']
    },
    {
        category: 'Human Resources',
        keywords: ['HR Executive', 'Recruiter']
    },
    {
        category: 'Sales',
        keywords: ['Sales Executive', 'Business Development Executive']
    },
    {
        category: 'Customer Support & Administration',
        keywords: ['Customer Support Executive', 'Administrative Assistant']
    },
    {
        category: 'Operations & Logistics',
        keywords: ['Operations Executive', 'Supply Chain Executive']
    },
    {
        category: 'Healthcare',
        keywords: ['Nurse', 'Medical Officer']
    },
    {
        category: 'Education',
        keywords: ['Teacher', 'Lecturer']
    },
    {
        category: 'Hospitality & Retail',
        keywords: ['Hotel Manager', 'Retail Sales Associate']
    }
];


// Maximum pages fetched for each keyword.
const MAX_PAGES_PER_KEYWORD = 3;

// Jooble's documented free plan allows 100 requests per day.
// Keep a safety margin.
const MAX_REQUESTS_PER_RUN = 90;

// Number of jobs requested per page.
const RESULT_ON_PAGE = 30;


// ======================================
// 13. IMPORT JOBS INTO MONGODB
// ======================================

async function importJobs() {

    const stats = {
        requests: 0,
        categoriesProcessed: 0,
        keywordsProcessed: 0,
        pagesFetched: 0,
        fetched: 0,
        valid: 0,
        invalid: 0,
        inserted: 0,
        duplicateSource: 0,
        duplicateIdentity: 0,
        errors: 0
    };

    let stopImport = false;

    try {

        if (!process.env.JOOBLE_API_KEY) {
            throw new Error('JOOBLE_API_KEY is missing from .env');
        }

        // Connect to MongoDB.
        await connectDB();

        console.log('\n================================');
        console.log('MULTI-CATEGORY JOOBLE IMPORTER');
        console.log('================================\n');

        console.log(
            'Total categories:',
            SEARCH_CATEGORIES.length
        );

        console.log(
            'Maximum pages per keyword:',
            MAX_PAGES_PER_KEYWORD
        );

        // Process each category.
        categoryLoop:
        for (const category of SEARCH_CATEGORIES) {

            console.log('\n--------------------------------');
            console.log('CATEGORY:', category.category);
            console.log('--------------------------------');

            stats.categoriesProcessed++;

            // Process each keyword.
            for (const keyword of category.keywords) {

                if (stopImport) {
                    break categoryLoop;
                }

                console.log('\nSearching:', keyword);

                stats.keywordsProcessed++;

                // Fetch multiple pages for this keyword.
                for (
                    let page = 1;
                    page <= MAX_PAGES_PER_KEYWORD;
                    page++
                ) {

                    if (stats.requests >= MAX_REQUESTS_PER_RUN) {
                        console.log(
                            '\nMaximum request budget reached.'
                        );

                        stopImport = true;
                        break categoryLoop;
                    }

                    try {

                        console.log(
                            `Fetching page ${page} for "${keyword}"`
                        );

                        const response = await fetch(
                            `https://in.jooble.org/api/${process.env.JOOBLE_API_KEY}`,
                            {
                                method: 'POST',
                                headers: {
                                    'Content-Type': 'application/json'
                                },
                                body: JSON.stringify({
                                    keywords: keyword,
                                    location: 'India',
                                    page: page,
                                    ResultOnPage: RESULT_ON_PAGE
                                })
                            }
                        );

                        stats.requests++;

                        // Stop if daily API limit is reached.
                        if (response.status === 429) {

                            console.log(
                                'Jooble daily API request limit reached.'
                            );

                            stopImport = true;
                            break categoryLoop;
                        }

                        if (!response.ok) {
                            throw new Error(
                                `HTTP Error: ${response.status}`
                            );
                        }

                        const rawData = await response.text();

                        const data = JSONbig.parse(rawData);

                        const joobleJobs = Array.isArray(data.jobs)
                            ? data.jobs
                            : [];

                        stats.pagesFetched++;

                        stats.fetched += joobleJobs.length;

                        console.log(
                            'Jobs returned:',
                            joobleJobs.length
                        );

                        // No more jobs for this keyword.
                        if (joobleJobs.length === 0) {
                            console.log(
                                'No more jobs available for this keyword.'
                            );

                            break;
                        }

                        // Normalize jobs.
                        const normalizedJobs = joobleJobs.map(
                            normalizeJoobleJob
                        );

                        // Validate jobs.
                        const validJobs = normalizedJobs.filter(
                            isValidJob
                        );

                        const invalidCount =
                            normalizedJobs.length - validJobs.length;

                        stats.valid += validJobs.length;
                        stats.invalid += invalidCount;

                        // Save valid jobs into MongoDB.
                        for (const job of validJobs) {

                            try {

                                // Check duplicate source URL or ID.
                                const existingSource =
                                    await findExistingSource(job);

                                if (existingSource) {

                                    stats.duplicateSource++;

                                    continue;
                                }

                                // Check whether the same job exists.
                                const existingJob =
                                    await findExistingJob(job);

                                if (existingJob) {

                                    existingJob.sources.push(
                                        job.sources[0]
                                    );

                                    await existingJob.save();

                                    stats.duplicateIdentity++;

                                    continue;
                                }

                                // Insert new job.
                                await jobModel.create(job);

                                stats.inserted++;

                            } catch (error) {

                                stats.errors++;

                                console.log(
                                    `Failed to import "${job.title}":`,
                                    error.message
                                );
                            }
                        }

                        // Check whether more result pages exist.
                        const totalCount = Number(data.totalCount);

                        if (
                            Number.isFinite(totalCount) &&
                            totalCount > 0 &&
                            page * RESULT_ON_PAGE >= totalCount
                        ) {
                            console.log(
                                'All reported results fetched for this keyword.'
                            );

                            break;
                        }

                        // If fewer than a full page was returned,
                        // assume this is the last page.
                        if (joobleJobs.length < RESULT_ON_PAGE) {

                            console.log(
                                'Last available page reached.'
                            );

                            break;
                        }

                    } catch (error) {

                        stats.errors++;

                        console.log(
                            `Error searching "${keyword}" page ${page}:`,
                            error.message
                        );

                        // Do not continue making requests after
                        // authentication or API access errors.
                        if (
                            error.message.includes('HTTP Error: 401') ||
                            error.message.includes('HTTP Error: 403')
                        ) {
                            stopImport = true;
                            break categoryLoop;
                        }

                        // Continue with the next keyword.
                        break;
                    }
                }
            }
        }

        // ======================================
        // IMPORT SUMMARY
        // ======================================

        console.log('\n================================');
        console.log('IMPORT SUMMARY');
        console.log('================================');

        console.log('API requests:', stats.requests);
        console.log('Categories processed:', stats.categoriesProcessed);
        console.log('Keywords processed:', stats.keywordsProcessed);
        console.log('Pages fetched:', stats.pagesFetched);

        console.log('Jobs fetched:', stats.fetched);
        console.log('Valid jobs:', stats.valid);
        console.log('Invalid jobs:', stats.invalid);

        console.log('New jobs inserted:', stats.inserted);

        console.log(
            'Duplicate sources skipped:',
            stats.duplicateSource
        );

        console.log(
            'Existing jobs updated:',
            stats.duplicateIdentity
        );

        console.log('Import errors:', stats.errors);

        if (stopImport) {
            console.log(
                '\nImport stopped because of an API limit or request budget.'
            );
        } else {
            console.log('\nAll category searches completed.');
        }

        console.log('\nJooble import finished!');

    } catch (error) {

        console.log('\nJooble import failed:', error.message);

    } finally {

        if (mongoose.connection.readyState !== 0) {

            await mongoose.disconnect();

            console.log('MongoDB connection closed.');
        }
    }
}


// ======================================
// START IMPORTER
// ======================================

importJobs();
