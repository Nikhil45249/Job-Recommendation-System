// In Express.js, middleware is a function that executes between receiving a request and sending a response.
const jwt = require("jsonwebtoken")
const userModel = require("../models/user.model")
async function authMiddleware(req,res,next){
    try{
        // get token from frontend
        const token = req.cookies?.token;

        // check token available or not 
        if(token == null){
            return res.status(401).json({
                message:"Please Login First!"
            })
        }

        // verify token
        const decode = jwt.verify(token,process.env.JWT_SECRET)  // decode will get id: user._id which we have save at register authentication

        // FIND USER IN DATABASE

        const user = await userModel.findById(decode.id);


        if(user==null){
            return res.status(401).json({
                message:"user not found?"
            })
        }

        // req.user = user
        // This is particularly important.
        // It attaches the authenticated users MongoDB document to the request.
        // Now any controller executed after this middleware can access:
        req.user =user  


        next()


    }
    catch(error){
        console.log("Authentication error",error)
        return res.status(401).json({
            message:"invalid or expired token "
        })

    }
}

module.exports= authMiddleware;