const express = require('express');
const path = require('path');
const multer = require('multer');
const adminController = require('../controllers/adminController');
const { authMiddleware, requireRole } = require('../middleware/authMiddleware');

const router = express.Router();

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, path.join(__dirname, '..', 'uploads')),
    filename: (req, file, cb) => {
        const safeName = `${Date.now()}-${file.originalname.replace(/\s+/g, '_')}`;
        cb(null, safeName);
    }
});

const upload = multer({
    storage,
    fileFilter: (req, file, cb) => {
        const isPdf = file.mimetype === 'application/pdf';
        cb(isPdf ? null : new Error('Only PDF files are allowed'), isPdf);
    }
});

router.use(authMiddleware, requireRole('admin'));

router.get('/overview', adminController.getOverview);
router.get('/analytics', adminController.getAnalytics);
router.get('/students', adminController.getStudents);
router.get('/materials', adminController.getMaterials);
router.get('/leaderboard', adminController.getLeaderboard);
router.get('/streak-risk', adminController.getStreakRiskUsers);
router.post('/materials', upload.single('file'), adminController.uploadMaterial);
router.post('/rewards', adminController.assignReward);
router.post('/streak/rebuild', adminController.rebuildStreakProfiles);

module.exports = router;
