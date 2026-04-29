const express = require('express');
const { authMiddleware } = require('../middleware/authMiddleware');
const lessonController = require('../controllers/lessonController');

const router = express.Router();

// Public: fetch lessons (question pools stored in MongoDB)
router.get('/lessons', lessonController.getLessons);

// Protected: user progress & streak
router.get('/progress', authMiddleware, lessonController.getProgress);
router.post('/progress', authMiddleware, lessonController.postProgress);

module.exports = router;

