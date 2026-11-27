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
    catch (error) {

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


async function loginUser(req, res) {
    try {
        const { email, password } = req.body;
        if (email == null || password == null) {
            return res.status(400).json({
                message: "email and password are required!"
            })
        }
        const User = await userModel.findOne({ email: email.trim().toLowerCase() }).select('+password')
        if (User == null) {
            return res.status(401).json({
                message: "Invalid user or password"
            })
        }

        const isPasswordCorrect = await bcrypt.compare(password, User.password);
        if (isPasswordCorrect == false) {
            return res.status(401).json({
                message: "invalid user or password",
            })
        }

        const token = jwt.sign({ id: User._id }, process.env.JWT_SECRET, { expiresIn: '1d' });
        
        res.cookie('token', token, {      // we are saving cookies in httpOnly setting prevents frontend JavaScript from directly reading the cookie
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: 24 * 60 * 60 * 1000
        });

        return res.status(200).json({
            message: "Login Successfully!",
            user: {
                id: User._id,
                username: User.username,
                email: User.email,
                role: User.role,
                profileCompleted: User.profileCompleted
            }
        })

    }
    catch (error) {
        console.log("Login Error:", error);
        return res.status(500).json({
            message: "Internal server error!"
        })

    }
}

module.exports = { registerUser, loginUser }