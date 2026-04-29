const express = require('express');
const chatbotController = require('../controllers/chatbotController');
const { authMiddleware } = require('../middleware/authMiddleware');

const router = express.Router();

/** Block admins only — student chat; allow role "student", missing role (legacy), or "teacher" */
function blockAdminFromStudentChat(req, res, next) {
    if (req.user?.role === 'admin') {
        return res.status(403).json({
            success: false,
            message: 'This chat is for learners. Use the admin dashboard.'
        });
    }
    next();
}

router.post('/ask', authMiddleware, blockAdminFromStudentChat, chatbotController.ask);

module.exports = router;

