const ratelimit=require('express-rate-limit');
const ailimiter=ratelimit({
    windowMs:60*1000,
    max:5,
    message:"Too many requests from this IP, please try again later."
});

module.exports = ailimiter;
