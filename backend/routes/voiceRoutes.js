// Voice Routes

const express = require('express');
const router = express.Router();
const { authMiddleware } = require('../middleware/authMiddleware');
const voiceController = require('../controllers/voiceController');

router.get('/prompt', authMiddleware, voiceController.getPrompt);
router.post('/compare', authMiddleware, voiceController.compare);
router.get('/history', authMiddleware, voiceController.getHistory);
router.delete('/attempts/:attemptId', authMiddleware, voiceController.deleteAttempt);
router.delete('/history', authMiddleware, voiceController.clearHistory);

module.exports = router;

