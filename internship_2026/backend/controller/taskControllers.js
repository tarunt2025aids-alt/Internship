const Task=require('../models/Task');
const createTask=async(req,res,next)=>{
    try{

        const{title,description,status,priority}=req.body;
        const task=await Task.create({title,description,status,priority,user:req.user._id});
        res.status(201).json(task);
    }catch(err){
        next(err);
    }
}
const getTasks=async(req,res,next)=>{
    try{
        const tasks=await Task.find({user:req.user._id});
        res.status(200).json(tasks);
    }catch(err){
        next(err);
    }   
}
const getTaskById=async(req,res,next)=>{
    try{
        const task=await Task.findById(req.params.id);
        if(!task){
            return res.status(404).json({error:'Task not found'});
        }       
        res.status(200).json(task);
    }catch(err){    
        next(err);
    }   
}
const updateTask=async(req,res,next)=>{
    try{
        const task=await Task.findByIdAndUpdate(req.params.id,req.body,{new:true
});        if(!task){
            return res.status(404).json({error:'Task not found'});
        }           
        res.status(200).json(task);
    }
    catch(err){ 
        next(err);
    }
}   
const deleteTask=async(req,res,next)=>{
    try{
        const task=await Task.findByIdAndDelete(req.params.id); 
         if(!task){         
            return res.status(404).json({error:'Task not found'});  
        }
                        
        res.status(200).json({message:'Task deleted successfully'});    
    }catch(err){
        next(err);
    }
}
module.exports={createTask,getTasks,getTaskById,updateTask,deleteTask};
