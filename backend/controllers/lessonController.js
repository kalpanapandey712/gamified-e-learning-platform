const Lesson = require('../models/Lesson');
const User = require('../models/User');

function getDateKey(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function getYesterdayDateKey() {
    const d = new Date(Date.now() - 86400000);
    return getDateKey(d);
}

function pickStableIconForLesson(title = '') {
    const t = String(title).toLowerCase();
    if (t.includes('tense')) return 'fas fa-clock';
    if (t.includes('article') || t.includes('a an')) return 'fas fa-tags';
    if (t.includes('preposition')) return 'fas fa-map-signs';
    if (t.includes('matching')) return 'fas fa-link';
    return 'fas fa-medal';
}

function awardBadge(user, badge) {
    const name = String(badge?.name || '');
    if (!name) return false;
    const exists = user.badges?.some((b) => b && b.name === name);
    if (exists) return false;
    user.badges = user.badges || [];
    user.badges.push({
        name,
        icon: badge.icon || 'fas fa-medal',
        earnedAt: new Date()
    });
    return true;
}

function awardAchievement(user, achievement) {
    const name = String(achievement?.name || '');
    if (!name) return false;
    const exists = user.achievements?.some((a) => a && a.name === name);
    if (exists) return false;
    user.achievements = user.achievements || [];
    user.achievements.push({
        name,
        description: achievement.description || '',
        earnedAt: new Date()
    });
    return true;
}

async function seedLessonsIfEmpty() {
    const existing = await Lesson.estimatedDocumentCount();
    if (existing > 0) return;

    const seed = [
        // Beginner
        {
            level: 'beginner',
            title: 'Present Tense Starter',
            description: 'Learn basic present tense with simple practice.',
            order: 1,
            questionPool: [
                { type: 'mcq', question: 'She ____ to school every day.', options: ['go', 'goes', 'going', 'gone'], correctIndex: 1 },
                { type: 'mcq', question: 'They ____ watching a movie now.', options: ['is', 'are', 'am', 'be'], correctIndex: 1 },
                { type: 'mcq', question: 'I ____ a student.', options: ['is', 'are', 'am', 'be'], correctIndex: 2 },

                { type: 'matching', question: 'Match the subject with the correct verb.', pairs: [
                    { left: 'I', right: 'am' },
                    { left: 'He', right: 'is' },
                    { left: 'They', right: 'are' }
                ]},
                { type: 'matching', question: 'Match the subject with the correct verb.', pairs: [
                    { left: 'She', right: 'is' },
                    { left: 'We', right: 'are' },
                    { left: 'It', right: 'is' }
                ]},

                { type: 'fill_blank', before: 'He ', after: ' happy.', correctAnswer: 'is' },
                { type: 'fill_blank', before: 'They ', after: ' playing football.', correctAnswer: 'are' },
                { type: 'fill_blank', before: 'I ', after: ' from India.', correctAnswer: 'am' }
            ]
        },
        {
            level: 'beginner',
            title: 'Simple Articles (A/An)',
            description: 'Practice using “a” and “an”.',
            order: 2,
            questionPool: [
                { type: 'mcq', question: 'She is ____ honest girl.', options: ['a', 'an', 'the', 'no article'], correctIndex: 1 },
                { type: 'mcq', question: 'I saw ____ elephant at the zoo.', options: ['a', 'an', 'the', 'no article'], correctIndex: 1 },
                { type: 'mcq', question: 'He bought ____ book.', options: ['a', 'an', 'the', 'no article'], correctIndex: 0 },

                { type: 'matching', question: 'Match the word with the correct article.', pairs: [
                    { left: 'apple', right: 'an' },
                    { left: 'book', right: 'a' },
                    { left: 'owl', right: 'an' }
                ]},
                { type: 'matching', question: 'Match the word with the correct article.', pairs: [
                    { left: 'umbrella', right: 'an' },
                    { left: 'cat', right: 'a' },
                    { left: 'hour', right: 'an' }
                ]},

                { type: 'fill_blank', before: 'It is ', after: ' umbrella.', correctAnswer: 'an' },
                { type: 'fill_blank', before: 'This is ', after: ' orange.', correctAnswer: 'an' },
                { type: 'fill_blank', before: 'She has ', after: ' pen.', correctAnswer: 'a' }
            ]
        },
        {
            level: 'beginner',
            title: 'Basic Pronouns',
            description: 'Practice pronouns in sentences.',
            order: 3,
            questionPool: [
                { type: 'mcq', question: 'Choose the correct pronoun: ____ am ready.', options: ['He', 'I', 'They', 'She'], correctIndex: 1 },
                { type: 'mcq', question: 'Choose the correct pronoun: ____ is my friend.', options: ['She', 'They', 'We', 'I'], correctIndex: 0 },
                { type: 'mcq', question: 'Choose the correct pronoun: ____ are late.', options: ['You', 'He', 'It', 'I'], correctIndex: 0 },

                { type: 'matching', question: 'Match the pronoun with the correct verb “to be”.', pairs: [
                    { left: 'You', right: 'are' },
                    { left: 'He', right: 'is' },
                    { left: 'We', right: 'are' }
                ]},

                { type: 'fill_blank', before: '____ is a teacher.', after: '', correctAnswer: 'She' },
                { type: 'fill_blank', before: '____ are students.', after: '', correctAnswer: 'We' }
            ]
        },

        // Intermediate
        {
            level: 'intermediate',
            title: 'Past Tense Practice',
            description: 'Learn simple past tense with common verbs.',
            order: 1,
            questionPool: [
                { type: 'mcq', question: 'I ____ to school yesterday.', options: ['go', 'went', 'goes', 'gone'], correctIndex: 1 },
                { type: 'mcq', question: 'She ____ a movie last night.', options: ['watch', 'watched', 'watches', 'watching'], correctIndex: 1 },
                { type: 'mcq', question: 'They ____ football after school.', options: ['play', 'played', 'plays', 'playing'], correctIndex: 1 },

                { type: 'matching', question: 'Match the subject with “was/were”.', pairs: [
                    { left: 'He', right: 'was' },
                    { left: 'They', right: 'were' },
                    { left: 'She', right: 'was' }
                ]},
                { type: 'matching', question: 'Match the subject with “was/were”.', pairs: [
                    { left: 'We', right: 'were' },
                    { left: 'It', right: 'was' },
                    { left: 'You', right: 'were' }
                ]},

                { type: 'fill_blank', before: 'I ', after: ' to the park.', correctAnswer: 'went' },
                { type: 'fill_blank', before: 'They ', after: ' at home yesterday.', correctAnswer: 'were' },
                { type: 'fill_blank', before: 'She ', after: ' happy.', correctAnswer: 'was' }
            ]
        },
        {
            level: 'intermediate',
            title: 'Conjunctions (Because/So/But)',
            description: 'Use conjunctions correctly.',
            order: 2,
            questionPool: [
                { type: 'mcq', question: 'I stayed home ____ it was raining.', options: ['because', 'but', 'so', 'and'], correctIndex: 0 },
                { type: 'mcq', question: 'She is smart, ____ she is also kind.', options: ['but', 'because', 'so', 'and'], correctIndex: 3 },
                { type: 'mcq', question: 'I studied hard, ____ I passed the exam.', options: ['because', 'so', 'but', 'or'], correctIndex: 1 },

                { type: 'matching', question: 'Match conjunction with meaning.', pairs: [
                    { left: 'because', right: 'reason' },
                    { left: 'so', right: 'result' },
                    { left: 'but', right: 'contrast' }
                ]},

                { type: 'fill_blank', before: 'I stayed in because ', after: '.', correctAnswer: 'it was cold' },
                { type: 'fill_blank', before: 'He was late, so ', after: '.', correctAnswer: 'he missed the bus' }
            ]
        },
        {
            level: 'intermediate',
            title: 'Subject-Verb Agreement',
            description: 'Match subjects with correct verbs.',
            order: 3,
            questionPool: [
                { type: 'mcq', question: 'Neither the teacher nor the students ____ ready.', options: ['are', 'is', 'am', 'be'], correctIndex: 1 },
                { type: 'mcq', question: 'Each of the players ____ responsible for their kit.', options: ['are', 'is', 'were', 'be'], correctIndex: 1 },
                { type: 'mcq', question: 'The girls ____ happy today.', options: ['am', 'is', 'are', 'be'], correctIndex: 2 },

                { type: 'matching', question: 'Match the sentence with the correct verb form.', pairs: [
                    { left: 'Each student', right: 'is' },
                    { left: 'The boys', right: 'are' },
                    { left: 'Neither option', right: 'is' }
                ]},

                { type: 'fill_blank', before: 'Each boy ', after: ' good at drawing.', correctAnswer: 'is' },
                { type: 'fill_blank', before: 'The students ', after: ' working now.', correctAnswer: 'are' }
            ]
        },

        // Advanced
        {
            level: 'advanced',
            title: 'Passive Voice Essentials',
            description: 'Improve tense control with passive voice.',
            order: 1,
            questionPool: [
                { type: 'mcq', question: 'Choose the correct passive voice:', options: ['The task was completed by her.', 'The task completed by her.', 'The task is complete by her.', 'The task had complete by her.'], correctIndex: 0 },
                { type: 'mcq', question: 'The cake ____ by the baker.', options: ['is made', 'are made', 'made', 'was make'], correctIndex: 0 },
                { type: 'mcq', question: 'The report ____ yesterday.', options: ['was submitted', 'were submitted', 'submitted', 'submit'], correctIndex: 0 },

                { type: 'matching', question: 'Match the tense with passive structure.', pairs: [
                    { left: 'Present', right: 'is/are + past participle' },
                    { left: 'Past', right: 'was/were + past participle' },
                    { left: 'Future', right: 'will be + past participle' }
                ]},

                { type: 'fill_blank', before: 'The door ', after: ' opened yesterday.', correctAnswer: 'was' },
                { type: 'fill_blank', before: 'The letters ', after: ' will be sent tomorrow.', correctAnswer: 'will' }
            ]
        },
        {
            level: 'advanced',
            title: 'Prepositions & Meaning',
            description: 'Practice prepositions in common contexts.',
            order: 2,
            questionPool: [
                { type: 'mcq', question: 'Choose the correct preposition: She is good ____ art.', options: ['at', 'in', 'on', 'to'], correctIndex: 0 },
                { type: 'mcq', question: 'Choose the correct preposition: I arrived ____ the station early.', options: ['at', 'in', 'on', 'to'], correctIndex: 0 },
                { type: 'mcq', question: 'Choose the correct preposition: The book is ____ the table.', options: ['on', 'in', 'under', 'to'], correctIndex: 0 },

                { type: 'matching', question: 'Match preposition with usage.', pairs: [
                    { left: 'at', right: 'specific time/place' },
                    { left: 'in', right: 'inside/period' },
                    { left: 'on', right: 'surface' }
                ]},

                { type: 'fill_blank', before: 'He is good ', after: ' football.', correctAnswer: 'at' },
                { type: 'fill_blank', before: 'We met ', after: ' the park.', correctAnswer: 'in' }
            ]
        },
        {
            level: 'advanced',
            title: 'Advanced Constructions',
            description: 'Practice tricky grammar patterns.',
            order: 3,
            questionPool: [
                { type: 'mcq', question: 'Choose the correct form: No sooner ____ than it started raining.', options: ['did he arrive', 'he arrived', 'arrived he', 'does he arrive'], correctIndex: 0 },
                { type: 'mcq', question: 'Choose the correct form: Hardly ____ I reached when the train left.', options: ['had', 'have', 'did', 'am'], correctIndex: 0 },
                { type: 'mcq', question: 'Choose the correct form: She said that she ____ come next day.', options: ['would', 'will', 'can', 'does'], correctIndex: 0 },

                { type: 'matching', question: 'Match structure with meaning.', pairs: [
                    { left: 'No sooner', right: 'immediately after' },
                    { left: 'Hardly', right: 'barely/just' },
                    { left: 'reported speech', right: 'backshift tense' }
                ]},

                { type: 'fill_blank', before: 'Hardly had I ', after: ' when...', correctAnswer: 'reached' }
            ]
        }
    ];

    await Lesson.insertMany(seed);
}

function mapLessonForClient(lessonDoc) {
    const plain = lessonDoc.toObject ? lessonDoc.toObject() : lessonDoc;
    return {
        id: String(plain._id),
        level: plain.level,
        title: plain.title,
        description: plain.description,
        order: plain.order,
        questionPool: plain.questionPool || []
    };
}

async function getLessons(req, res) {
    try {
        await seedLessonsIfEmpty();
        const lessons = await Lesson.find({}).sort({ level: 1, order: 1 });

        res.json({
            success: true,
            lessons: lessons.map(mapLessonForClient)
        });
    } catch (error) {
        console.error('Get lessons error:', error);
        res.status(500).json({ success: false, message: 'Unable to load lessons' });
    }
}

async function getProgress(req, res) {
    try {
        const user = await User.findById(req.userId);
        if (!user) return res.status(404).json({ success: false, message: 'User not found' });

        res.json({
            success: true,
            progress: {
                learningStreakDays: user.stats.learningStreakDays || 0,
                learningLastActiveDateKey: user.stats.learningLastActiveDateKey || null,
                learningXpTotal: user.stats.learningXpTotal || 0,
                completedLessonIds: user.stats.learningCompletedLessonIds || [],
                completedLevelKeys: user.stats.learningCompletedLevelKeys || []
            }
        });
    } catch (error) {
        console.error('Get progress error:', error);
        res.status(500).json({ success: false, message: 'Unable to get progress' });
    }
}

async function postProgress(req, res) {
    try {
        const { levelKey, lessonId, completed, xpEarned } = req.body || {};

        const user = await User.findById(req.userId);
        if (!user) return res.status(404).json({ success: false, message: 'User not found' });
        if (!lessonId) return res.status(400).json({ success: false, message: 'lessonId is required' });

        const lesson = await Lesson.findById(lessonId);
        if (!lesson) return res.status(404).json({ success: false, message: 'Lesson not found' });

        if (!completed) {
            return res.status(400).json({ success: false, message: 'Only completed lessons can be saved' });
        }

        user.stats = user.stats || {};
        const earnedXp = Number(xpEarned || 0);
        user.stats.learningXpTotal = Number(user.stats.learningXpTotal || 0) + earnedXp;
        user.stats.learningCompletedLessonIds = user.stats.learningCompletedLessonIds || [];
        user.stats.learningCompletedLevelKeys = user.stats.learningCompletedLevelKeys || [];

        // Keep dashboard core stats in sync with lesson activity
        user.stats.totalPoints = Number(user.stats.totalPoints || 0) + Math.max(0, earnedXp);
        user.stats.gamesPlayed = Number(user.stats.gamesPlayed || 0) + 1;
        user.stats.highestScore = Math.max(Number(user.stats.highestScore || 0), Math.max(0, earnedXp));

        const todayKey = getDateKey(new Date());
        const yesterdayKey = getYesterdayDateKey();

        const lastKey = user.stats.learningLastActiveDateKey || null;

        if (lastKey === todayKey) {
            // same day; no streak change
        } else if (lastKey === yesterdayKey) {
            user.stats.learningStreakDays = Number(user.stats.learningStreakDays || 0) + 1;
        } else {
            user.stats.learningStreakDays = 1;
        }

        user.stats.learningLastActiveDateKey = todayKey;
        // Reflect learning streak on main dashboard streak card
        user.stats.streakDays = Math.max(
            Number(user.stats.streakDays || 0),
            Number(user.stats.learningStreakDays || 0)
        );

        const lessonIdStr = String(lesson._id);
        const alreadyCompleted = user.stats.learningCompletedLessonIds.includes(lessonIdStr);

        const earnedBadges = [];
        const earnedRewards = [];

        if (!alreadyCompleted) {
            user.stats.learningCompletedLessonIds.push(lessonIdStr);

            const badgeName = `Lesson Complete: ${lesson.title}`;
            const badge = { name: badgeName, icon: pickStableIconForLesson(lesson.title) };
            const badgeAwarded = awardBadge(user, badge);
            if (badgeAwarded) earnedBadges.push(badge);
        }

        // Check level completion: all lessons in that level completed.
        const levelLessons = await Lesson.find({ level: lesson.level }).select('_id');
        const levelIds = levelLessons.map((d) => String(d._id));
        const completedSet = new Set(user.stats.learningCompletedLessonIds.map(String));
        const levelCompleted = levelIds.every((id) => completedSet.has(id));

        if (levelCompleted && !user.stats.learningCompletedLevelKeys.includes(lesson.level)) {
            user.stats.learningCompletedLevelKeys.push(lesson.level);

            const rewardName = `Level Complete: ${lesson.level}`;
            const reward = { name: rewardName, icon: 'fas fa-trophy', description: `Completed level: ${lesson.level}` };
            const rewarded = awardAchievement(user, reward);
            if (rewarded) earnedRewards.push(reward);
        }

        await user.save();

        const updated = {
            learningStreakDays: user.stats.learningStreakDays || 0,
            learningXpTotal: user.stats.learningXpTotal || 0,
            completedLessonIds: user.stats.learningCompletedLessonIds || [],
            completedLevelKeys: user.stats.learningCompletedLevelKeys || []
        };

        res.json({
            success: true,
            progress: updated,
            earnedBadges,
            earnedRewards
        });
    } catch (error) {
        console.error('Post progress error:', error);
        res.status(500).json({ success: false, message: 'Unable to save progress' });
    }
}

module.exports = {
    getLessons,
    getProgress,
    postProgress
};

