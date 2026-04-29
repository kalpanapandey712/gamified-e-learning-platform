// Dictionary Routes

const express = require('express');
const router = express.Router();
const dictionaryController = require('../controllers/dictionaryController');
const { authMiddleware, optionalAuthMiddleware } = require('../middleware/authMiddleware');

// Public routes
router.get('/search', dictionaryController.searchWord);
router.get('/word-of-day', dictionaryController.getWordOfDay);
router.get('/popular', dictionaryController.getPopularWords);
router.get('/pronounce/:word', dictionaryController.getPronunciation);

// Protected routes
router.post('/favorites/:wordId', authMiddleware, dictionaryController.addToFavorites);
router.get('/favorites', authMiddleware, dictionaryController.getFavorites);
router.get('/recent', optionalAuthMiddleware, dictionaryController.getRecentSearches);

module.exports = router;