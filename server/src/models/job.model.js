
const mongoose = require('mongoose');

// Schema for individual job sources
const jobSourceSchema = new mongoose.Schema({
    sourceName: {
        type: String,
        required: true,
        trim: true
    },
    sourceUrl: {
        type: String,
        required: true,
        trim: true
    },
    sourceJobId: {
        type: String,
        default: null,
        trim: true
    },
    applicationUrl: {
        type: String,
        required: true,
        trim: true
    },
    collectedAt: {
        type: Date,
        default: Date.now
    }
}, { _id: false });


const jobSchema = new mongoose.Schema({

    // Basic job information
    title: {
        type: String,
        required: true,
        trim: true
    },

    companyName: {
        type: String,
        required: true,
        trim: true
    },

    description: {
        type: String,
        required: true
    },

    location: {
        type: String,
        required: true,
        trim: true
    },

    // Job requirements
    requiredSkills: {
        type: [String],
        default: []
    },

    experienceLevel: {
        type: String,
        enum: [
            'internship',
            'fresher',
            'entry',
            'mid',
            'senior',
            'not_specified'
        ],
        default: 'not_specified'
    },

    employmentType: {
        type: String,
        enum: [
            'full-time',
            'part-time',
            'contract',
            'internship',
            'temporary',
            'not_specified'
        ],
        default: 'not_specified'
    },

    // Salary information
    salary: {
        min: {
            type: Number,
            default: null
        },
        max: {
            type: Number,
            default: null
        },
        currency: {
            type: String,
            default: 'INR'
        },
        period: {
            type: String,
            enum: ['hourly', 'daily', 'monthly', 'yearly', 'not_specified'],
            default: 'not_specified'
        }
    },

    // Multiple sources for the same job
    sources: {
        type: [jobSourceSchema],
        default: []
    },

    // Job status
    status: {
        type: String,
        enum: ['active', 'expired', 'closed'],
        default: 'active'
    },

    postedAt: {
        type: Date,
        default: null
    },

    expiresAt: {
        type: Date,
        default: null
    }

}, { timestamps: true });


// Export Job model
const jobModel = mongoose.model('Job', jobSchema);

module.exports = jobModel;
