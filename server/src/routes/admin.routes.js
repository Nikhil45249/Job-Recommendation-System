const express = require("express")
const  routes = express.Router()

const authMiddleware = require("../middlewares/auth.middleware")
const adminMiddleware = require("../middlewares/admin.middleware")

routes.get('/dashboard',authMiddleware,adminMiddleware,
    (req, res) => {
        return res.status(200).json({
            message: "Welcome to the Admin Dashboard!",
            admin: {
                id: req.user._id,
                username: req.user.username,
                email: req.user.email,
                role: req.user.role
            }
        });}
)

module.exports = routes;