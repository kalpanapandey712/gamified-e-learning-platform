// Daily Quiz Controller

const QuizQuestion = require('../models/QuizQuestion');
const DailyQuizAttempt = require('../models/DailyQuizAttempt');
const User = require('../models/User');

function getDateKey(date = new Date()) {
    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
}

function getYesterdayDateKey(todayKey) {
    const [y, m, d] = todayKey.split('-').map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    dt.setDate(dt.getDate() - 1);
    return getDateKey(dt);
}

function getWeekKey(date = new Date()) {
    // Simple Monday-based week key: YYYY-WW
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
    return `${d.getUTCFullYear()}-${String(weekNo).padStart(2, '0')}`;
}

async function seedQuestionsIfEmpty() {
    const count = await QuizQuestion.countDocuments();
    if (count > 0) return;

    await QuizQuestion.insertMany([
        // Math
        { topic: 'math', grade: 1, questionText: 'What is 5 + 3?', options: ['6', '7', '8', '9'], correctIndex: 2 },
        { topic: 'math', grade: 1, questionText: 'What is 10 - 4?', options: ['5', '6', '7', '8'], correctIndex: 1 },
        { topic: 'math', grade: 2, questionText: 'What is 6 × 2?', options: ['10', '11', '12', '14'], correctIndex: 2 },
        // English
        { topic: 'english', grade: 1, questionText: 'Choose the correct word: I ___ a book.', options: ['reads', 'read', 'reading'], correctIndex: 1 },
        { topic: 'english', grade: 2, questionText: 'Which is a noun?', options: ['Run', 'Happy', 'School', 'Quickly'], correctIndex: 2 },
        // Hindi
        { topic: 'hindi', grade: 1, questionText: '“पुस्तक” का अर्थ क्या है?', options: ['Book', 'Pen', 'Table', 'Bag'], correctIndex: 0 },
        { topic: 'hindi', grade: 2, questionText: '“सुंदर” कौन सा शब्द है?', options: ['संज्ञा', 'विशेषण', 'क्रिया', 'सर्वनाम'], correctIndex: 1 },
        // GK
        { topic: 'gk', grade: 1, questionText: 'How many days are there in a week?', options: ['5', '6', '7', '8'], correctIndex: 2 },
        { topic: 'gk', grade: 2, questionText: 'Which one is a fruit?', options: ['Carrot', 'Apple', 'Potato', 'Onion'], correctIndex: 1 }
    ]);
}

const getTodayQuiz = async (req, res) => {
    try {
        const dateKey = getDateKey();
        await seedQuestionsIfEmpty();

        const user = await User.findById(req.userId).select('grade stats.quizLastAttemptDateKey');
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        const alreadyAttempted = user?.stats?.quizLastAttemptDateKey === dateKey;

        // Pick 5 questions (mix topics) close to the user's grade.
        const grade = Number(user.grade || 1);
        const questions = await QuizQuestion.find({
            isActive: true,
            grade: { $in: [grade, Math.max(1, grade - 1)] }
        })
            .sort({ createdAt: -1 })
            .limit(20);

        const selected = questions
            .sort(() => Math.random() - 0.5)
            .slice(0, 5)
            .map((q) => ({
                id: q._id,
                topic: q.topic,
                questionText: q.questionText,
                options: q.options
            }));

        return res.json({
            success: true,
            dateKey,
            alreadyAttempted,
            questions: selected
        });
    } catch (error) {
        console.error('getTodayQuiz error:', error);
        return res.status(500).json({ success: false, message: 'Server error. Please try again later.' });
    }
};

const submitAttempt = async (req, res) => {
    try {
        const dateKey = getDateKey();
        const durationSeconds = Number(req.body?.durationSeconds || 0);
        const answers = Array.isArray(req.body?.answers) ? req.body.answers : [];

        if (answers.length === 0) {
            return res.status(400).json({ success: false, message: 'Please answer at least 1 question.' });
        }

        // Prevent multiple attempts per day (unique index + check).
        const existing = await DailyQuizAttempt.findOne({ userId: req.userId, dateKey });
        if (existing) {
            return res.status(400).json({ success: false, message: 'You already attempted today’s quiz.' });
        }

        const questionIds = answers.map((a) => a.questionId || a.id).filter(Boolean);
        const dbQuestions = await QuizQuestion.find({ _id: { $in: questionIds } }).select('correctIndex');
        const correctMap = new Map(dbQuestions.map((q) => [String(q._id), Number(q.correctIndex)]));

        let score = 0;
        const normalizedAnswers = answers.map((a) => {
            const qid = String(a.questionId || a.id || '');
            const selectedIndex = Number(a.selectedIndex);
            const correctIndex = correctMap.get(qid);
            const isCorrect = Number.isFinite(correctIndex) && selectedIndex === correctIndex;
            if (isCorrect) score += 1;
            return {
                questionId: qid,
                selectedIndex,
                isCorrect
            };
        });

        const attempt = new DailyQuizAttempt({
            userId: req.userId,
            dateKey,
            answers: normalizedAnswers,
            score,
            totalQuestions: normalizedAnswers.length,
            durationSeconds
        });
        await attempt.save();

        // Update user quiz streak.
        const user = await User.findById(req.userId);
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        const yesterdayKey = getYesterdayDateKey(dateKey);
        const lastKey = user.stats.quizLastAttemptDateKey;

        if (lastKey === yesterdayKey) {
            user.stats.quizStreakDays = Number(user.stats.quizStreakDays || 0) + 1;
        } else if (lastKey === dateKey) {
            // no-op (should not happen due to unique attempt rule)
        } else {
            user.stats.quizStreakDays = 1;
        }
        user.stats.quizLastAttemptDateKey = dateKey;

        user.recentActivities.unshift({
            kind: 'quiz',
            title: 'Daily Quiz Attempt',
            description: `Scored ${score}/${normalizedAnswers.length}`,
            timestamp: new Date()
        });
        if (user.recentActivities.length > 10) {
            user.recentActivities = user.recentActivities.slice(0, 10);
        }

        await user.save();

        return res.json({
            success: true,
            dateKey,
            score,
            totalQuestions: normalizedAnswers.length,
            quizStreakDays: user.stats.quizStreakDays || 0
        });
    } catch (error) {
        console.error('submitAttempt error:', error);
        return res.status(500).json({ success: false, message: 'Server error. Please try again later.' });
    }
};

const getProgress = async (req, res) => {
    try {
        const user = await User.findById(req.userId).select('stats.quizStreakDays stats.quizLastAttemptDateKey stats.quizWeeklyGoalTarget');
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        const now = new Date();
        const weekKey = getWeekKey(now);

        // Count attempts in current week
        const weekStart = new Date(now);
        const day = weekStart.getDay(); // 0 Sun..6 Sat
        const diffToMonday = (day === 0 ? -6 : 1) - day;
        weekStart.setDate(weekStart.getDate() + diffToMonday);
        weekStart.setHours(0, 0, 0, 0);

        const attemptsThisWeek = await DailyQuizAttempt.countDocuments({
            userId: req.userId,
            createdAt: { $gte: weekStart }
        });

        return res.json({
            success: true,
            weekKey,
            quizStreakDays: user.stats.quizStreakDays || 0,
            lastAttemptDateKey: user.stats.quizLastAttemptDateKey || null,
            weeklyGoalTarget: user.stats.quizWeeklyGoalTarget || 5,
            weeklyGoalCompleted: attemptsThisWeek
        });
    } catch (error) {
        console.error('getProgress error:', error);
        return res.status(500).json({ success: false, message: 'Server error. Please try again later.' });
    }
};

module.exports = {
    getTodayQuiz,
    submitAttempt,
    getProgress
};
