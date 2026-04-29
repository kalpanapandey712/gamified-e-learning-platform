// Game Routes

const express = require('express');
const router = express.Router();
const gameController = require('../controllers/gameController');
const { authMiddleware } = require('../middleware/authMiddleware');

// Protected routes (require authentication)
router.post('/save-score', authMiddleware, gameController.saveScore);
router.get('/my-scores', authMiddleware, gameController.getUserScores);
router.get('/stats/:gameName', authMiddleware, gameController.getGameStats);
router.get('/daily-challenge', authMiddleware, gameController.getDailyChallenge);
router.post('/daily-challenge/submit', authMiddleware, gameController.submitDailyChallenge);
// Keep grammar play public so users can always start the game.
router.get('/grammar/questions', gameController.getGrammarQuestions);
router.post('/grammar/progress', authMiddleware, gameController.saveGrammarProgress);

// Public routes
router.get('/leaderboard/:gameName?', gameController.getLeaderboard);

module.exports = router;