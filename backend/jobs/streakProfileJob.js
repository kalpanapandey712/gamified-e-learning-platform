const mongoose = require('mongoose');
const User = require('../models/User');
const NotificationLog = require('../models/NotificationLog');
const UserStreakProfile = require('../models/UserStreakProfile');

function getDateKey(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function getHoursSince(value) {
    if (!value) return 9999;
    return (Date.now() - new Date(value).getTime()) / 3600000;
}

function scoreRisk({ lastGapHours, streakDays, notifications7d, ignored7d }) {
    const gapPart = Math.min(0.6, Math.max(0, lastGapHours / 72));
    const streakPart = streakDays <= 1 ? 0.2 : streakDays <= 3 ? 0.12 : 0.04;
    const fatiguePart = Math.min(0.2, notifications7d * 0.02 + ignored7d * 0.03);
    const raw = 0.12 + gapPart + streakPart + fatiguePart;
    return Math.max(0.03, Math.min(0.97, raw));
}

function pickBestTimeSlot(lastPlayedDate) {
    if (!lastPlayedDate) return '18:00';
    const hour = new Date(lastPlayedDate).getHours();
    if (hour < 10) return '08:00';
    if (hour < 15) return '12:00';
    if (hour < 20) return '18:00';
    return '21:00';
}

function pickAction(riskScore, fatigueScore, streakDays) {
    if (fatigueScore > 0.85) {
        return { actionType: 'skip', reason: 'fatigue_guardrail_skip' };
    }
    if (riskScore >= 0.82 && streakDays >= 10) {
        return { actionType: 'streak_shield', reason: 'very_high_risk_streak_protection' };
    }
    if (riskScore >= 0.7 && streakDays >= 4) {
        return { actionType: 'bonus_xp', reason: 'high_risk_reward_nudge' };
    }
    return { actionType: 'send_reminder', reason: 'default_reminder' };
}

async function refreshAllStreakProfiles({ limit = 1000 } = {}) {
    const now = new Date();
    const dateKey = getDateKey(now);
    const users = await User.find({ role: 'student' })
        .select('stats')
        .sort({ 'stats.lastPlayed': -1 })
        .limit(Number(limit) || 1000)
        .lean();

    let processed = 0;
    for (const user of users) {
        const userId = user._id;
        const lastPlayedAt = user?.stats?.lastPlayed || null;
        const streakDays = user?.stats?.streakDays || 0;
        const lastGapHours = Number(getHoursSince(lastPlayedAt).toFixed(2));

        const [notifications7d, ignored7d] = await Promise.all([
            NotificationLog.countDocuments({
                userId,
                decisionAt: { $gte: new Date(now.getTime() - 7 * 24 * 3600000) }
            }),
            NotificationLog.countDocuments({
                userId,
                ignored: true,
                decisionAt: { $gte: new Date(now.getTime() - 7 * 24 * 3600000) }
            })
        ]);

        const fatigueScore = Math.min(1, notifications7d / 7 + ignored7d * 0.08);
        const riskScore = scoreRisk({ lastGapHours, streakDays, notifications7d, ignored7d });
        const bestTimeSlot = pickBestTimeSlot(lastPlayedAt);
        const recommendation = pickAction(riskScore, fatigueScore, streakDays);

        await UserStreakProfile.findOneAndUpdate(
            { userId, dateKey },
            {
                $set: {
                    currentStreakDays: streakDays,
                    longestStreakDays: streakDays,
                    lastActiveAt: lastPlayedAt,
                    riskScore,
                    bestTimeSlot,
                    fatigueScore,
                    recommendation,
                    features: {
                        lastLoginGapHours: lastGapHours,
                        notifications7d,
                        ignored7d
                    }
                }
            },
            { upsert: true, new: true, setDefaultsOnInsert: true }
        );

        processed += 1;
    }

    return { dateKey, processed };
}

module.exports = {
    refreshAllStreakProfiles
};

if (require.main === module) {
    const dotenv = require('dotenv');
    dotenv.config();

    const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/learnified';
    mongoose
        .connect(MONGODB_URI, { useNewUrlParser: true, useUnifiedTopology: true })
        .then(async () => {
            const result = await refreshAllStreakProfiles();
            console.log('Streak profile job completed:', result);
            await mongoose.disconnect();
            process.exit(0);
        })
        .catch(async (err) => {
            console.error('Streak profile job failed:', err);
            try {
                await mongoose.disconnect();
            } catch (e) {
                // no-op
            }
            process.exit(1);
        });
}
