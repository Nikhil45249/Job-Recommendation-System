const express = require('express')
const cookieparser= require('cookie-parser')
const connectDB = require('./db/db')
const authRoutes = require('../src/routes/auth.routes')
const profileRoutes = require('./routes/profile.routes')
connectDB()
const app = express()

app.use(cookieparser())
app.use(express.json())

app.use('/api/auth',authRoutes)
app.use('/api/profile',profileRoutes)

module.exports= app