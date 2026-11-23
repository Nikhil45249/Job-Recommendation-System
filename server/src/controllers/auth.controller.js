const userModel = require('../models/user.model')
const jwt = require('jsonwebtoken')
const bcrypt = require('bcrypt')
async function registerUser(req, res) {

    try {

        const { username, email, password } = req.body

        // validated fields
        if (username == null || email == null || password == null) {
            return res.status(400).json({
                message: 'all fields are required!',
            })
        }

        // check password lenght
        if (password.length < 8) {
            return res.status(400).json({
                message: "Password must contain at least 8 characters!"
            })
        }

        // check email is already used or not
        const existinguser = await userModel.findOne({ email })
        if (existinguser != null) {
            return res.status(409).json({
                message: "email is already registered!"
            })
        }

        // encrypt our password
        const hashedPassword = await bcrypt.hash(password, 10)

        const user = await userModel.create({
            username,
            email,
            password: hashedPassword,
        })

        const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET)
        res.cookie('token', token)

        return res.status(201).json({
            message: "User created successfully!",
            user: {
                id: user._id,
                username: user.username,
                email: user.email,
                role: user.role,
                profileCompleted: user.profileCompleted
            }
        })

    }
    catch(error){

        console.error("Registration error:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                message: "Email already registered!"
            });
        }

        return res.status(500).json({
            message: "Internal server error!"
        });

    }
    
}

module.exports = { registerUser }