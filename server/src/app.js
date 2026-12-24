const express = require('express')
const cookieparser= require('cookie-parser')
const cors = require('cors')


const authRoutes = require('../src/routes/auth.routes')
const profileRoutes = require('./routes/profile.routes')
const jobRoutes = require('./routes/job.routes')
const adminRoutes = require('./routes/admin.routes')


const app = express()

app.use(cors({
    origin:'http://localhost:5173',
    credentials:true
}));

// middleware
app.use(cookieparser())
app.use(express.json())

// api routes
app.use('/api/auth',authRoutes)
app.use('/api/profile',profileRoutes)
app.use('/api/jobs',jobRoutes)
app.use('/api/admin',adminRoutes)

module.exports= app