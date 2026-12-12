const openrouter=require("../config/openrouter");
const askAi=async(req,res)=>{
    try{
        const {prompt}=req.body;
        if(typeof prompt!=="string"||prompt.trim()===""){
            return res.status(400).json({message:"Invalid prompt"});
        }
        if(prompt.length>2000){
            return res.status(400).json({message:"Prompt is too long"});
        }
        const response=await openrouter.chat.completions.create({
            model:'nvidia/nemotron-3-ultra-550b-a55b:free',
            messages:[
                {role:"user",content:prompt.trim()}
            ],
            max_tokens:1000,
        });
        const answer=response.choices[0].message.content;
        res.json({ answer });
    }catch(error){
        console.log(error);
        res.status(500).json({message:"Internal Server Error"});
    }
}
module.exports={askAi};