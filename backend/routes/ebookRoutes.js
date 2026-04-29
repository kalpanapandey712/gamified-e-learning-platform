// E-Book Routes

const express = require('express');
const router = express.Router();
const ebookController = require('../controllers/ebookController');
const { authMiddleware, optionalAuthMiddleware } = require('../middleware/authMiddleware');

// Public routes
router.get('/catalog', ebookController.getCatalogBooks);
router.get('/external', ebookController.getExternalBooks);
router.get('/', ebookController.getAllBooks);
router.get('/search', ebookController.searchBooks);
router.get('/recommended', optionalAuthMiddleware, ebookController.getRecommendedBooks);
router.get('/:id', ebookController.getBookById);
router.get('/:id/content', ebookController.getBookContent);
router.get('/:id/download', ebookController.downloadBook);

// Protected routes
router.post('/:id/read', authMiddleware, ebookController.markAsRead);
router.get('/progress', authMiddleware, ebookController.getReadingProgress);

module.exports = router;