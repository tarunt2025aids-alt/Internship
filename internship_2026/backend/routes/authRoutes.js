const express = require('express');
const router = express.Router();
const { registerUser } = require('../controller/authController');

router.post('/register', registerUser);
router.post('/login', require('../controller/authController').loginUser);
module.exports = router;
