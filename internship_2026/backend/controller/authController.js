const User=require("../models/User");
const bcrypt=require("bcryptjs"); 
const jwt=require("jsonwebtoken"); 
const registerUser=async(req,res)=>{
    try {
        const {name,password}=req.body;
        const emailAddress = req.body.email?.trim().toLowerCase();
        if (!name?.trim() || !emailAddress || !password) {
            return res.status(400).json({ success: false, message: 'Name, email, and password are required' });
        }
        const existingUser=await User.findOne({email: emailAddress});
        if(existingUser){
            return res.status(400).json({
                success:false,
                message:"User already exists"
            });

        }
        const hashedPassword=await bcrypt.hash(password,10);
        const user=await User.create({
            name,
            email: emailAddress,
            password:hashedPassword
        });
        res.status(201).json({
            success:true,
            user
        });
    } catch (error) {
        res.status(500).json({
            success:false,
            message:error.message
        });
    }
};
const loginUser=async(req,res)=>{
    try {
        const {password}=req.body;
        const emailAddress = req.body.email?.trim().toLowerCase();
        const user=await User.findOne({email: emailAddress});
        if(!user){
            return res.status(400).json({
                success:false,
                message:"Invalid credentials"
            });
        }
        const isMatch=await bcrypt.compare(password,user.password);
        if(!isMatch){
            return res.status(400).json({
                success:false,
                message:"Invalid credentials"
            });
        }
        const token=jwt.sign({id:user._id},process.env.JWT_SECRET,{expiresIn:"1d"});
        res.status(200).json({
            success:true,
            token
        });
    } catch (error) {
        res.status(500).json({
            success:false,
            message:error.message
        });
    }
};
module.exports={registerUser,loginUser};
