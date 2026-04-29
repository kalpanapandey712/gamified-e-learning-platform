// Notes Routes

const express = require('express');
const router = express.Router();
const noteController = require('../controllers/noteController');
const { authMiddleware } = require('../middleware/authMiddleware');

router.post('/', authMiddleware, noteController.saveNote);
router.get('/', authMiddleware, noteController.getNotes);

module.exports = router;
