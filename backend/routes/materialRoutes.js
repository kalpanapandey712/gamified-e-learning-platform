const express = require('express');
const materialController = require('../controllers/materialController');
const { authMiddleware, requireRole } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/my', authMiddleware, requireRole('student', 'admin'), materialController.getMyMaterials);

module.exports = router;

