const StudyMaterial = require('../models/StudyMaterial');

const getMyMaterials = async (req, res) => {
    try {
        const grade = req.user?.grade;
        if (!grade) {
            return res.status(400).json({ message: 'User grade is required' });
        }

        const { subject = 'all' } = req.query;
        const query = { grade: Number(grade) };
        if (subject && subject !== 'all') {
            query.subject = subject;
        }

        const materials = await StudyMaterial.find(query)
            .select('title subject grade description fileUrl fileName createdAt')
            .sort({ createdAt: -1 })
            .lean();

        res.json(materials);
    } catch (error) {
        console.error('Get my materials error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

module.exports = {
    getMyMaterials
};

