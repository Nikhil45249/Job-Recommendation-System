
const jobModel = require('../models/job.model');
const { extractSkills } = require('../../../utils/skillExtractor')

// Create a new job     
async function createJob(req, res) {
    try {

        const {
            title,
            companyName,
            description,
            location,
            requiredSkills,
            experienceLevel,
            employmentType,
            salary,
            sources,
            postedAt,
            expiresAt
        } = req.body;

        // Extract technology skills from the job description
        const extractedSkills = extractSkills(description || '')
            .map(skill => skill.name);

        // Merge manually supplied skills with automatically extracted skills
        const manualSkills = Array.isArray(requiredSkills) ? requiredSkills : [];

        const finalRequiredSkills = [
            ...new Map(
                [...manualSkills, ...extractedSkills]
                    .filter(skill => typeof skill === 'string' && skill.trim())
                    .map(skill => [skill.trim().toLowerCase(), skill.trim()])
            ).values()
        ];

        // Check whether a job with the same source URL already exists
        if (sources && sources.length > 0) {
            const sourceUrls = sources.map(source => source.sourceUrl);

            const existingJob = await jobModel.findOne({
                'sources.sourceUrl': { $in: sourceUrls }
            });

            if (existingJob) {
                return res.status(409).json({
                    message: "A job from this source URL already exists"
                });
            }
        }

        // Create job in database
        const job = await jobModel.create({
            title,
            companyName,
            description,
            location,
            requiredSkills: finalRequiredSkills,
            experienceLevel,
            employmentType,
            salary,
            sources,
            postedAt,
            expiresAt
        });

        return res.status(201).json({
            message: "Job created successfully!",
            job
        });

    } catch (error) {
        console.log("Create job error:", error);

        return res.status(500).json({
            message: "Error while creating job",
            error: error.message
        });
    }
}

// Get all active jobs  GET /api/jobs → Shows public information for multiple job cards.
async function getAllJobs(req, res) {
    try {

        // Find all active jobs
        const jobs = await jobModel.find({
            status: 'active'
        }).select('-sources');

        // Send response
        return res.status(200).json({
            message: "Jobs fetched successfully!",
            totalJobs: jobs.length,
            jobs
        });

    } catch (error) {

        console.log("Get all jobs error:", error);

        return res.status(500).json({
            message: "Error while fetching jobs",
            error: error.message
        });
    }
}

// GET /api/jobs/:id → Shows the full public description of one job.
async function getJobById(req, res) {
    try {
        const { id } = req.params;
        const job = await jobModel.findOne({
            _id: id,
            status: 'active'
        }).select('-sources');
        if (job == null) {
            return res.status(404).json({
                message: "Job not found."
            })
        }
        return res.status(200).json({
            message: "Job fetched successfully!",
            job
        })

    }
    catch (error) {
        console.log("Get job by id", error);

        if (error.name == 'CastError') {
            return res.status(400).json({
                message: "Invalid job ID",
            })
        }
        return res.status(500).json({
            message: "Error while Fetching job",
            error: error.message,
        })
    }
}

// GET /api/jobs/:id/sources → Shows application links only to authenticated users.
async function getJobSources(req, res) {
    try {

        const { id } = req.params;

        // Find job and return only its sources
        const job = await jobModel.findOne({
            _id: id,
            status: 'active'
        }).select('sources');

        if (!job) {
            return res.status(404).json({
                message: "Job not found"
            });
        }

        return res.status(200).json({
            message: "Job sources fetched successfully!",
            sources: job.sources
        });

    } catch (error) {

        console.log("Get job sources error:", error);

        if (error.name === 'CastError') {
            return res.status(400).json({
                message: "Invalid job ID"
            });
        }

        return res.status(500).json({
            message: "Error while fetching job sources",
            error: error.message
        });
    }
}

// Update an existing job (Admin only)
async function updateJob(req, res) {
    try {

        const { id } = req.params;

        // Fields that admin is allowed to update
        const allowedFields = [
            'title',
            'companyName',
            'description',
            'location',
            'requiredSkills',
            'experienceLevel',
            'employmentType',
            'salary',
            'status',
            'postedAt',
            'expiresAt'
        ];

        // Check whether request body contains invalid fields
        const requestedFields = Object.keys(req.body);

        const invalidFields = requestedFields.filter(
            field => !allowedFields.includes(field)
        );

        if (invalidFields.length > 0) {
            return res.status(400).json({
                message: "Invalid fields provided",
                invalidFields
            });
        }

        // Create an object containing only allowed fields
        const updateData = {};

allowedFields.forEach(field => {
    if (req.body[field] !== undefined) {
        updateData[field] = req.body[field];
    }
});

// Re-extract skills whenever the job description is updated
if (req.body.description !== undefined) {
    const extractedSkills = extractSkills(req.body.description || '')
        .map(skill => skill.name);

    const manualSkills = Array.isArray(req.body.requiredSkills)
        ? req.body.requiredSkills
        : [];

    updateData.requiredSkills = [
        ...new Map(
            [...manualSkills, ...extractedSkills]
                .filter(skill => typeof skill === 'string' && skill.trim())
                .map(skill => [skill.trim().toLowerCase(), skill.trim()])
        ).values()
    ];
}

        // Check whether request body is empty
        if (Object.keys(updateData).length === 0) {
            return res.status(400).json({
                message: "Please provide at least one field to update"
            });
        }

        // Update job in database
        const updatedJob = await jobModel.findByIdAndUpdate(
            id,
            { $set: updateData },
            {
                new: true,
                runValidators: true
            }
        ).select('-sources');

        if (!updatedJob) {
            return res.status(404).json({
                message: "Job not found"
            });
        }

        return res.status(200).json({
            message: "Job updated successfully!",
            job: updatedJob
        });

    } catch (error) {

        console.log("Update job error:", error);

        if (error.name === 'CastError') {
            return res.status(400).json({
                message: "Invalid job ID"
            });
        }

        return res.status(500).json({
            message: "Error while updating job",
            error: error.message
        });
    }
}

// delete/ close expire jobs
async function closeJob(req, res) {
    try {
        const { id } = req.params;
        const job = await jobModel.findByIdAndUpdate(
            id,
            {
                $set: {
                    status: 'closed'
                }
            },
            {
                new: true,
                runValidators: true
            }

        ).select('-sources')

        if (!job) {
            return res.status(404).json({
                message: "Job not found"
            });
        }

        return res.status(200).json({
            message: "Job closed successfully!",
            job
        });
    }
    catch (error) {
        console.log("Close job error:", error);

        if (error.name === 'CastError') {
            return res.status(400).json({
                message: "Invalid job ID"
            });
        }

        return res.status(500).json({
            message: "Error while closing job",
            error: error.message
        });

    }

}

// search and filter jobs
async function searchJob(req, res) {
    try {
        const page = req.query.page === undefined
            ? 1
            : Number(req.query.page);

        const limit = req.query.limit === undefined
            ? 10
            : Number(req.query.limit);

        // Validate pagination values
        if (
            !Number.isInteger(page) ||
            !Number.isInteger(limit) ||
            page < 1 ||
            limit < 1 ||
            limit > 100
        ) {
            return res.status(400).json({
                message: "Invalid pagination values. Page must be at least 1 and limit must be between 1 and 100."
            });
        }

        // Calculate jobs to skip
        const skip = (page - 1) * limit;


        const {
            title,
            companyName,
            location,
            skills,
            experienceLevel,
            employmentType,
            minSalary,
            maxSalary,
            postedWithin
        } = req.query;

        // always filter active jobs
        const filter = {
            status: 'active'
        };

        // Search by job title
        if (title) {
            filter.title = {
                $regex: title,
                $options: 'i'
            };
        }

        // search by job companyname
        if (companyName) {
            filter.companyName = {
                $regex: companyName,
                $options: 'i'
            }
        }

        // Search by location
        if (location) {
            filter.location = {
                $regex: location,
                $options: 'i'
            };
        }

        // Filter by required skills
        if (skills) {
            const skillsArray = skills.split(',').map(skill => skill.trim());

            filter.requiredSkills = {
                $in: skillsArray.map(skill => new RegExp(skill, 'i'))
            };
        }

        // Filter by experience level
        if (experienceLevel) {
            filter.experienceLevel = experienceLevel;
        }

        // Filter by employment type
        if (employmentType) {
            filter.employmentType = employmentType;
        }

        // Filter by minimum salary
        if (minSalary) {
            filter['salary.max'] = {
                $gte: Number(minSalary)
            };
        }

        // Filter by maximum salary
        if (maxSalary) {
            filter['salary.min'] = {
                $lte: Number(maxSalary)
            };
        }

        // Filter jobs by posting date
        if (postedWithin !== undefined) {

            const days = Number(postedWithin);

            // Validate number of days
            if (
                !Number.isInteger(days) ||
                days < 1 ||
                days > 365
            ) {
                return res.status(400).json({
                    message: "postedWithin must be a number between 1 and 365"
                });
            }

            const date = new Date();
            date.setDate(date.getDate() - days);

            filter.postedAt = {
                $gte: date
            };
        }

        const totalJobs = await jobModel.countDocuments(filter);
        const totalPages = Math.ceil(totalJobs / limit);

        // Find matching jobs
        const jobs = await jobModel.find(filter)
            .select('-sources')
            .sort({ postedAt: -1 })
            .skip(skip)
            .limit(limit);

        return res.status(200).json({
            message: "Jobs searched successfully!",

            pagination: {
                totalJobs,
                totalPages,
                currentPage: page,
                limit
            },

            jobs
        });

    }
    catch (error) {
        console.log("Search jobs error:", error);

        return res.status(500).json({
            message: "Error while searching jobs",
            error: error.message
        });

    }
}

module.exports = { createJob, getAllJobs, getJobById, getJobSources, updateJob, closeJob, searchJob };
