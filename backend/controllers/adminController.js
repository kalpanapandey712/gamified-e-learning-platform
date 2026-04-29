const User = require('../models/User');
const StudyMaterial = require('../models/StudyMaterial');
const UserStreakProfile = require('../models/UserStreakProfile');
const { refreshAllStreakProfiles } = require('../jobs/streakProfileJob');

const getOverview = async (req, res) => {
    try {
        const [totalStudents, totalMaterials, scoreStats] = await Promise.all([
            User.countDocuments({ role: 'student' }),
            StudyMaterial.countDocuments({}),
            User.aggregate([
                { $match: { role: 'student' } },
                { $group: { _id: null, avgScore: { $avg: '$stats.totalPoints' } } }
            ])
        ]);

        res.json({
            totalStudents,
            totalMaterials,
            averageScores: Number((scoreStats[0]?.avgScore || 0).toFixed(2))
        });
    } catch (error) {
        console.error('Admin overview error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

const getAnalytics = async (req, res) => {
    try {
        const [materialsBySubject, studentsByGrade, avgPointsByGrade] = await Promise.all([
            StudyMaterial.aggregate([
                { $group: { _id: '$subject', count: { $sum: 1 } } },
                { $project: { _id: 0, subject: '$_id', count: 1 } }
            ]),
            User.aggregate([
                { $match: { role: 'student' } },
                { $group: { _id: '$grade', count: { $sum: 1 } } },
                { $project: { _id: 0, grade: '$_id', count: 1 } },
                { $sort: { grade: 1 } }
            ]),
            User.aggregate([
                { $match: { role: 'student' } },
                { $group: { _id: '$grade', avgPoints: { $avg: '$stats.totalPoints' } } },
                { $project: { _id: 0, grade: '$_id', avgPoints: { $round: ['$avgPoints', 2] } } },
                { $sort: { grade: 1 } }
            ])
        ]);

        res.json({
            materialsBySubject,
            studentsByGrade,
            avgPointsByGrade
        });
    } catch (error) {
        console.error('Admin analytics error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

const getStudents = async (req, res) => {
    try {
        const students = await User.find({ role: 'student' })
            .select('fullName email grade stats progress')
            .sort({ createdAt: -1 })
            .lean();

        const normalized = students.map((student) => ({
            id: student._id,
            name: student.fullName,
            phone: student.email,
            grade: student.grade,
            completedLessons: Math.round(
                ((student.progress?.math || 0) +
                    (student.progress?.english || 0) +
                    (student.progress?.hindi || 0) +
                    (student.progress?.gk || 0)) / 4
            ),
            scores: student.stats?.totalPoints || 0,
            gamesPlayed: student.stats?.gamesPlayed || 0
        }));

        res.json(normalized);
    } catch (error) {
        console.error('Admin students error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

const uploadMaterial = async (req, res) => {
    try {
        const { title, subject, grade, description } = req.body;
        if (!title || !subject || !grade || !req.file) {
            return res.status(400).json({ message: 'Title, subject, class and PDF are required' });
        }

        const material = await StudyMaterial.create({
            title,
            subject,
            grade: Number(grade),
            description,
            fileName: req.file.originalname,
            fileUrl: `/uploads/${req.file.filename}`,
            uploadedBy: req.userId
        });

        res.status(201).json(material);
    } catch (error) {
        console.error('Upload material error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

const getMaterials = async (req, res) => {
    try {
        const materials = await StudyMaterial.find({})
            .populate('uploadedBy', 'fullName')
            .sort({ createdAt: -1 });
        res.json(materials);
    } catch (error) {
        console.error('Get materials error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

const assignReward = async (req, res) => {
    try {
        const { studentId, badgeName, points = 0, stars = 0 } = req.body;
        const student = await User.findById(studentId);
        if (!student || student.role !== 'student') {
            return res.status(404).json({ message: 'Student not found' });
        }

        if (badgeName && !student.badges.some((b) => b.name === badgeName)) {
            student.badges.push({ name: badgeName, icon: 'fas fa-medal' });
        }

        student.stats.totalPoints += Number(points) || 0;
        student.stats.highestScore = Math.max(student.stats.highestScore, Number(points) || 0);

        student.recentActivities.unshift({
            type: 'achievement',
            title: `Rewarded by admin (${stars}⭐)`,
            description: `${badgeName || 'Performance reward'} +${points} points`,
            timestamp: new Date()
        });

        await student.save();
        res.json({ message: 'Reward assigned successfully' });
    } catch (error) {
        console.error('Assign reward error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

const getLeaderboard = async (req, res) => {
    try {
        const topStudents = await User.find({ role: 'student' })
            .select('fullName grade stats')
            .sort({ 'stats.totalPoints': -1 })
            .limit(10)
            .lean();

        res.json(
            topStudents.map((student, index) => ({
                rank: index + 1,
                name: student.fullName,
                grade: student.grade,
                points: student.stats?.totalPoints || 0
            }))
        );
    } catch (error) {
        console.error('Get leaderboard error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

const getStreakRiskUsers = async (req, res) => {
    try {
        const limit = Math.min(Number(req.query.limit) || 20, 100);
        const minRisk = Number(req.query.minRisk ?? 0.5);
        const dateKey = req.query.dateKey || new Date().toISOString().slice(0, 10);

        const items = await UserStreakProfile.find({
            dateKey,
            riskScore: { $gte: minRisk }
        })
            .sort({ riskScore: -1 })
            .limit(limit)
            .populate('userId', 'fullName email grade')
            .lean();

        const data = items.map((item) => ({
            userId: item.userId?._id || item.userId,
            name: item.userId?.fullName || 'Unknown',
            email: item.userId?.email || '-',
            grade: item.userId?.grade || '-',
            riskScore: Number((item.riskScore || 0).toFixed(4)),
            bestTimeSlot: item.bestTimeSlot || '18:00',
            recommendedAction: item.recommendation?.actionType || 'send_reminder',
            reason: item.recommendation?.reason || 'default_policy',
            currentStreakDays: item.currentStreakDays || 0,
            fatigueScore: Number((item.fatigueScore || 0).toFixed(3))
        }));

        res.json({
            dateKey,
            count: data.length,
            minRisk,
            users: data
        });
    } catch (error) {
        console.error('Admin streak risk error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

const rebuildStreakProfiles = async (req, res) => {
    try {
        const limit = Math.min(Number(req.body.limit) || 1000, 5000);
        const result = await refreshAllStreakProfiles({ limit });
        res.json({
            message: 'Streak profiles refreshed',
            ...result
        });
    } catch (error) {
        console.error('Admin rebuild streak profiles error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

module.exports = {
    getOverview,
    getAnalytics,
    getStudents,
    uploadMaterial,
    getMaterials,
    assignReward,
    getLeaderboard,
    getStreakRiskUsers,
    rebuildStreakProfiles
};
