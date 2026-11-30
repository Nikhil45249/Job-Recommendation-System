require('dotenv').config();
const mongoose = require('mongoose')
const bcrypt = require('bcrypt')
const userModel = require('./models/user.model')
const connectDB = require('./db/db')

async function createAdmin(){
    try{
        await connectDB();
        // Get admin credentials from environment variables
        const username = process.env.ADMIN_USERNAME;
        const email = process.env.ADMIN_EMAIL;
        const password = process.env.ADMIN_PASSWORD;

        if(username ==null || email ==null || password==null){
            throw new Error("Admin credentials are missing from .env file");
        }
        
        // Check whether admin already exists
        const existingAdmin = await userModel.findOne({
            email: email
        });

        if (existingAdmin) {
            console.log("Admin account already exists");
            return;
        }

        // Hash admin password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Create admin account
        const admin = await userModel.create({
            username,
            email,
            password: hashedPassword,
            role: "admin"
        });

        console.log("Admin account created successfully!");
        console.log("Admin ID:", admin._id);
    }
    catch(error){
        console.error("Admin creation error:", error.message);
    }
    finally{
        // Close MongoDB connection
        await mongoose.disconnect();
    }
}

// to run this file run this command  :-  node src/createAdmin.js  //

createAdmin();