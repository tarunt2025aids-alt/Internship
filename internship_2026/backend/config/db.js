const mongoose=require('mongoose');

const connectDB=async()=>{
    try{
        await mangoose.connect(process.env.MANGO_URL);
    }
    catch(err){
        console.log(err);

    }
}