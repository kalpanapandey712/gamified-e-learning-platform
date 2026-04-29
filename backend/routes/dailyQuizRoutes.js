// Daily Quiz Routes

const express = require('express');
const router = express.Router();
const { authMiddleware } = require('../middleware/authMiddleware');
const dailyQuizController = require('../controllers/dailyQuizController');

router.get('/today', authMiddleware, dailyQuizController.getTodayQuiz);
router.post('/attempt', authMiddleware, dailyQuizController.submitAttempt);
router.get('/progress', authMiddleware, dailyQuizController.getProgress);

module.exports = router;

