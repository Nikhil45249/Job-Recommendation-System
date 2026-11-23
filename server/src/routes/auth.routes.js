const express = require('express')
const routes = express.Router()
const authController = require('../controllers/auth.controller')
routes.post('/register',authController.registerUser)

module.exports=routes