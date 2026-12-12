const express=require("express");
const router=express.Router();
const {askAi}=require("../controller/aiController");
const ailimiter=require("../middleware/ratelimiter");
router.use(ailimiter);
router.post("/ask",askAi);

module.exports=router;