const express = require("express");
const rateLimit = require("express-rate-limit");
const router = express.Router();
const { AsyncHandler } = require("../auth/checkAuth");
const { optionalAuthUser } = require("../middleware/authUser");
const chatbotController = require("../controllers/chatbot.controller");

// Mỗi IP tối đa 20 câu hỏi/phút, tránh bị lạm dụng
const limiter = rateLimit({ windowMs: 60_000, limit: 20, standardHeaders: true, legacyHeaders: false });

router.post("/ask", limiter, optionalAuthUser, AsyncHandler(chatbotController.ask));

module.exports = router;