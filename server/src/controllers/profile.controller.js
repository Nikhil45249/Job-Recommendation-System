const profileModel = require("../models/profile.model")
async function createProfile(req, res) {
    try {
        // check profile is already exit or not
        const existingprofile = await profileModel.findOne({
            userId: req.user._id
        })

        // check profile is already created
        if (existingprofile != null) {
            return res.status(401).json({
                message: "profile is already created."
            })
        }

        // creating profile
        const profile = await profileModel.create({
            ...req.body,
            userId: req.user._id
        });

        return res.status(201).json({
            message: "Profile Created Successfully!"
        })
    }
    catch (error) {
        console.log("Create Profile error:", error)
        return res.status(500).json({
            message: "Internal server error",
            error: error.message
        });

    }
}

async function getMyProfile(req, res) {
    try {
        const profile = await profileModel.findOne({
            userId: req.user._id
        })

        if (profile == null) {
            return res.status(404).json({
                message: "Profile not found. Please create your profile."
            })
        }

        return res.status(200).json({
            mesaage: "Profile fetched successfully!",
            profile
        })

    }
    catch (error) {
        console.log("Profile fetching error", error);
        return res.status(500).json({
            message: "Internal server error"
        })

    }
}

async function updateProfile(req, res) {

    try {
        
        const profile = await profileModel.findOneAndUpdate(
            { userId: req.user._id },
            { $set: req.body },
            {
                new: true,
                runValidators: true
            }
        );

        if (profile == null) {
            return res.status(404).json({
                message: "Profile not found, First create your Profile"
            })
        }

        return res.status(200).json({
            message: "Profile update successfully!"
        })
    }
    catch (error) {
        console.log("Profile update error",error);
        return res.status(500).json({
            message:"Internal server error",
            error:error.message
        })

    }

}

module.exports = { createProfile, getMyProfile,updateProfile }