const mongoose = require('mongoose')
const userSchema = new mongoose.Schema({
    username :{
        type:String,
        trim:true,
        required:true,
    },
    email:{
        type:String,
        unique:true,
        required:true,
        lowercase:true,
        trim:true
    },
    password:{
        type:String,
        required:true,
        minlength:8,
        select : false,
    },
    role: {
        type: String,
        enum: ['user', 'admin'],
        default: 'user'
    },
    profileCompleted: {
        type: Boolean,
        default: false
    }


},{ timestamps: true })

const userModel = mongoose.model('User',userSchema)
module.exports=userModel