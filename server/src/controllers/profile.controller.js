const profileModel = require("../models/profile.model")
async function createProfile(req,res){
    try{
        // check profile is already exit or not
        const existingprofile = await profileModel.findOne({
            userId:req.user._id
        })

        // check profile is already created
        if(existingprofile==null){
            return res.status(401).json({
                message:"profile is already created."
            })
        }

        // creating profile
        const profile = await profileModel.create({
            ...req.body,
            userId:req.body._id
        });

        return res.status(201).json({
            message:"Profile Created Successfully!"
        })
    }
    catch(error){
        console.log("Create Profile error:",error)
        return res.status(401).json({
            message:"Internal server error",
            error:error.message
        });

    }
}

module.exports ={createProfile}