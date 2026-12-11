require('dotenv').config();
const he = require('he');
const JSONbig = require('json-bigint')({
    storeAsString: true
});


async function getJobs() {
    try {
        const response = await fetch(
            `https://in.jooble.org/api/${process.env.JOOBLE_API_KEY}`,
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    keywords: 'Node.js Developer',
                    location: 'India',
                    page: '1'
                })
            }
        );

        if (!response.ok) {
            throw new Error(`HTTP Error: ${response.status}`);
        }



        const rawData = await response.text();
        const data = JSONbig.parse(rawData);  // data is object it contain jobs array


        // it normalize experience level 

        function normalizeExperienceLevel(description, title) {
            const text = `${title || ""} ${description || ""}`.toLowerCase();
            const normalizedTitle = (title || "").toLowerCase();

            // Check for internship
            if (/\bintern(ship)?\b/.test(text)) {
                return "internship";
            }

            // Check for fresher
            if (/\b(fresher|freshers)\b/.test(text)) {
                return "fresher";
            }

            // Check for senior job titles (check title only)
            if (/\b(senior|lead|principal)\b/.test(normalizedTitle)) {
                return "senior";
            }

            // Extract experience range, e.g. 2-4 years or 3 to 5 years
            const rangeMatch = text.match(
                /\b(\d+)\s*(?:-|–|to)\s*(\d+)\s*\+?\s*years?\b/
            );

            if (rangeMatch) {
                const minYears = Number(rangeMatch[1]);
                const maxYears = Number(rangeMatch[2]);

                if (maxYears <= 1) {
                    return "entry";
                }

                if (minYears >= 5) {
                    return "senior";
                }

                if (minYears >= 2 && maxYears <= 4) {
                    return "mid";
                }

                // Overlapping ranges are ambiguous
                return "not_specified";
            }

            // Extract experience with +, e.g. 5+ years
            const plusMatch = text.match(/\b(\d+)\+\s*years?\b/);

            if (plusMatch) {
                const years = Number(plusMatch[1]);

                if (years <= 1) {
                    return "entry";
                }

                if (years <= 4) {
                    return "mid";
                }

                return "senior";
            }

            // Extract exact experience, e.g. 3 years
            const exactMatch = text.match(/\b(\d+)\s*years?\b/);

            if (exactMatch) {
                const years = Number(exactMatch[1]);

                if (years <= 1) {
                    return "entry";
                }

                if (years <= 4) {
                    return "mid";
                }

                return "senior";
            }

            return "not_specified";
        }


        // it normalize location
        function normalizeLocation(location) {
            if (!location) {
                return "Not specified";
            }

            const normalizedLocation = location.toLowerCase().trim();

            if (
                normalizedLocation.includes("work from home") ||
                normalizedLocation.includes("remote")
            ) {
                return "Remote";
            }

            if (normalizedLocation.includes("hybrid")) {
                return "Hybrid";
            }

            const cityAliases = {
                "bangalore": "Bengaluru",
                "kolkatta": "Kolkata",
                "gurgaon": "Gurugram",
                "bombay": "Mumbai",
                "calcutta": "Kolkata"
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


        function normalizeSkills(description) {
            const skillAliases = {
                "Node.js": ["node.js", "nodejs", "node js"],
                "JavaScript": ["javascript", "js"],
                "TypeScript": ["typescript", "ts"],
                "React.js": ["react.js", "reactjs", "react js"],
                "Express.js": ["express.js", "expressjs", "express js"],
                "Angular": ["angular"],
                "Python": ["python"],
                "Java": ["java"],
                "MongoDB": ["mongodb", "mongo db"],
                "MySQL": ["mysql", "my sql"],
                "PostgreSQL": ["postgresql", "postgres"],
                "AWS": ["aws", "amazon web services"],
                "REST APIs": ["rest api", "rest apis", "restful api", "restful apis"]
            };

            const text = (description || "").toLowerCase();

            const matchedSkills = Object.keys(skillAliases).filter(skill => {
                return skillAliases[skill].some(alias => {
                    const escapedAlias = alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

                    const regex = new RegExp(`\\b${escapedAlias}\\b`, "i");

                    return regex.test(text);
                });
            });

            return matchedSkills;
        }

        function extractSalaryFromDescription(description) {
            if (!description) {
                return null;
            }

            const salaryMatch = description.match(
                /\b(?:salary|budget|ctc|compensation)\s*[:\-]?\s*(?:₹|rs\.?|inr)?\s*(\d[\d,]*(?:\.\d+)?(?:\s*(?:-|–|to)\s*\d[\d,]*(?:\.\d+)?)?\s*(?:lpa|l\.p\.a\.|lakhs?|lacs?|crores?|per\s+(?:month|annum|hour|day)|monthly|yearly|annual|p\.a\.|\/\s*(?:month|year|hr|hour|day))?)/i
            );

            if (salaryMatch) {
                return salaryMatch[1].trim();
            }

            return null;
        }


        function normalizeJoobleJob(job) {
            const description = cleanDescription(job.snippet);

            // First use Jooble's salary field.
            // If it is empty, extract salary from the description.
            const salaryText =
                job.salary && String(job.salary).trim()
                    ? job.salary
                    : extractSalaryFromDescription(description);

            return {
                title: job.title,
                companyName: job.company,
                description: description,
                requiredSkills: normalizeSkills(description),
                location: normalizeLocation(job.location),
                salary: normalizeSalary(salaryText),
                employmentType: normalizeEmploymentType(job.type),
                experienceLevel: normalizeExperienceLevel(
                    description,
                    job.title
                ),

                sources: [
                    {
                        sourceName: "Jooble",
                        sourceUrl: job.link,
                        sourceJobId: job.id,
                        applicationUrl: job.link
                    }
                ]
            };
        }

        // this function to validate each normalized job
        function isValidJob(job) {
            if (
                !job.title ||
                !job.companyName ||
                !job.description ||
                !job.location
            ) {
                return false;
            }

            return true;
        }

        // // this function used to clean description where html is present
        function cleanDescription(description) {
            if (!description) {
                return "";
            }

            return he.decode(
                description.replace(/<[^>]*>/g, '')
            ).trim();
        }


        function normalizeSalary(salary) {
            if (!salary) {
                return {
                    min: null,
                    max: null,
                    currency: "INR",
                    period: "not_specified"
                };
            }

            const normalizedSalary = String(salary).toLowerCase().trim();

            let period = "not_specified";

            // Detect salary period
            if (/hour|hourly|per hr/.test(normalizedSalary)) {
                period = "hourly";
            } else if (/day|daily|per day/.test(normalizedSalary)) {
                period = "daily";
            } else if (/month|monthly|per month/.test(normalizedSalary)) {
                period = "monthly";
            } else if (
                /year|yearly|annual|annum|p\.a\.|lpa|l\.p\.a\.|per annum|\bpa\b/.test(normalizedSalary)
            ) {
                period = "yearly";
            }

            // Extract numbers
            const numbers = normalizedSalary.match(/\d[\d,]*(?:\.\d+)?/g);

            if (!numbers) {
                return {
                    min: null,
                    max: null,
                    currency: "INR",
                    period
                };
            }

            const parsedNumbers = numbers.map(value =>
                Number(value.replace(/,/g, ""))
            );

            let multiplier = 1;

            // Detect crore
            if (/crore|crores/.test(normalizedSalary)) {
                multiplier = 10000000;
            }
            // Detect lakh, lac, or LPA
            else if (/lakh|lakhs|lac|lacs|\blpa\b|l\.p\.a\./.test(normalizedSalary)) {
                multiplier = 100000;
            }

            return {
                min: parsedNumbers[0] * multiplier,
                max: parsedNumbers[parsedNumbers.length - 1] * multiplier,
                currency: "INR",
                period
            };
        }



        function normalizeEmploymentType(type) {
            if (!type) {
                return "not_specified";
            }

            const normalizedType = type
                .toLowerCase()
                .trim()
                .replace(/[_\s]+/g, "-");

            if (/^full-time$/.test(normalizedType)) {
                return "full-time";
            }

            if (/^part-time$/.test(normalizedType)) {
                return "part-time";
            }

            if (/contract/.test(normalizedType)) {
                return "contract";
            }

            if (/intern/.test(normalizedType)) {
                return "internship";
            }

            if (/temporary|temp/.test(normalizedType)) {
                return "temporary";
            }

            return "not_specified";
        }





        const normalizedJobs = data.jobs.map(job => {

            return normalizeJoobleJob(job);
        });
        console.log(normalizedJobs);

        const validJobs = normalizedJobs.filter(job => {
            return isValidJob(job);
        });

        console.log("Total normalized jobs:", normalizedJobs.length);
        console.log("Valid jobs:", validJobs.length);
        console.log("Invalid jobs:", normalizedJobs.length - validJobs.length);



    }
    catch (error) {
        console.log("API error:", error.message);

    }
}

getJobs()