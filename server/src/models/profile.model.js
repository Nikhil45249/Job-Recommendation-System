const mongoose = require('mongoose')

const profileSchema = new mongoose.Schema({
    userId:{
        type:mongoose.Schema.Types.ObjectId,
        ref:'User',
        required:true,
        unique:true

    },
    personalInfo:{
        fullname:{
            type:String,
            trim:true
        },
        phone:{
            type:String,
            trim:true
        },
        location:{
            type:String,
            trim:true
        },
        bio:{
            type:String,
            trim:true
        },
        profilepicture:{
            type:String,
            default: ''
        }

    },
    education:[{
        degree:String,
        institution:String,
        specialization:String,
        graduationYear:Number,
        cgpa:Number
    }],
    skills: [{
        name: {
            type: String,
            required: true,
            trim: true
        },
        proficiency: {
            type: String,
            enum: ['Beginner', 'Intermediate', 'Advanced', 'Expert'],
            default: 'Beginner'
        }
    }],
    experience: [{
        company: String,
        position: String,
        description: String,
        startDate: Date,
        endDate: Date,
        currentlyWorking: {
            type: Boolean,
            default: false
        }
    }],
    careerPreferences: {
        desiredRoles: [String],
        preferredLocations: [String],
        jobTypes: [{
            type: String,
            enum: ['Full-time', 'Part-time', 'Internship', 'Contract', 'Remote']
        }],
        expectedSalary: {
            min: Number,
            max: Number
        }
    },
    resume: {
        fileName: String,
        fileUrl: String,
        uploadedAt: Date
    }
}, { timestamps: true });

const profileModel = mongoose.model('Profile', profileSchema);
module.exports = profileModel;