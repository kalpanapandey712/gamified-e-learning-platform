const express = require('express');
const { authMiddleware } = require('../middleware/authMiddleware');
const streakController = require('../controllers/streakController');

const router = express.Router();

// Authenticated decision endpoint for current user.
router.post('/decision', authMiddleware, streakController.getDecision);

// Log notification outcome so the bandit can learn online.
router.post('/feedback', authMiddleware, streakController.postFeedback);

// View today's profile snapshot.
router.get('/profile', authMiddleware, streakController.getProfile);

module.exports = router;
