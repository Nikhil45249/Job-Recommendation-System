const express = require('express')
const routes = express.Router()
const authMiddleware = require("../middlewares/auth.middleware")
const profileController = require("../controllers/profile.controller")
routes.post('/create',authMiddleware,profileController.createProfile)
routes.get('/me',authMiddleware,profileController.getMyProfile)

module.exports= routes