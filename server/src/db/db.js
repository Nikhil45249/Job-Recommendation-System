const dns = require("dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);

const mongoose = require('mongoose')

async function connectDB(){
    try{
        await mongoose.connect(process.env.MONGO_URI)
        console.log("Database connected successfully!")

    }
    catch(error){
        console.log("Database connection failed!",error.message)
        process.exit(1);  //If MongoDB connection fails, the application should stop instead of running without a database.
    }
}

module.exports=connectDB