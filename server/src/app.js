const express = require('express')
const cookieparser= require('cookie-parser')
const connectDB = require('./db/db')
const authRoutes = require('../src/routes/auth.routes')
const authMiddleware = require('./middlewares/auth.middleware');
connectDB()
const app = express()
app.use(cookieparser())
app.use(express.json())
app.use('/api/auth',authRoutes)



app.get('/api/test-auth', authMiddleware, (req, res) => {
    return res.status(200).json({
        message: "Authentication successful!",
        user: req.user
    });
});
module.exports= app