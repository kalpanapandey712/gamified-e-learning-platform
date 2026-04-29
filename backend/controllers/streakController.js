const User = require('../models/User');
const NotificationLog = require('../models/NotificationLog');
const UserStreakProfile = require('../models/UserStreakProfile');
const BanditState = require('../models/BanditState');

function getDateKey(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function getHoursSince(date) {
    if (!date) return 9999;
    return (Date.now() - new Date(date).getTime()) / 3600000;
}

function getSegmentKey(userDoc, fatigueScore) {
    const streak = userDoc?.stats?.streakDays || 0;
    if (streak >= 7 && fatigueScore < 0.5) return 'engaged_low_fatigue';
    if (streak >= 7 && fatigueScore >= 0.5) return 'engaged_high_fatigue';
    if (streak < 3 && fatigueScore < 0.5) return 'new_or_cold_low_fatigue';
    return 'new_or_cold_high_fatigue';
}

function pickArmEpsilonGreedy(arms, epsilon = 0.15) {
    if (!arms || arms.length === 0) return '18:00';

    const shouldExplore = Math.random() < epsilon;
    if (shouldExplore) {
        return arms[Math.floor(Math.random() * arms.length)].timeSlot;
    }

    let best = arms[0];
    let bestMean = best.pulls > 0 ? best.rewardSum / best.pulls : 0;
    for (let i = 1; i < arms.length; i++) {
        const arm = arms[i];
        const mean = arm.pulls > 0 ? arm.rewardSum / arm.pulls : 0;
        if (mean > bestMean) {
            best = arm;
            bestMean = mean;
        }
    }
    return best.timeSlot;
}

function computeReward({ opened, clicked, engagedWithin24h, ignored }) {
    let reward = 0;
    if (opened) reward += 0.3;
    if (clicked) reward += 0.4;
    if (engagedWithin24h) reward += 1.0;
    if (ignored) reward -= 0.4;
    return reward;
}

async function getDecision(req, res) {
    try {
        const userId = req.user?._id || req.userId || req.body.userId;
        if (!userId) {
            return res.status(400).json({ success: false, message: 'User not found for decision' });
        }

        const user = await User.findById(userId);
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        const now = new Date();
        const dateKey = getDateKey(now);
        const lastActiveGapHours = getHoursSince(user?.stats?.lastPlayed);

        const logs7d = await NotificationLog.countDocuments({
            userId,
            decisionAt: { $gte: new Date(now.getTime() - 7 * 24 * 3600000) }
        });

        const ignoredStreakLike = await NotificationLog.countDocuments({
            userId,
            ignored: true,
            decisionAt: { $gte: new Date(now.getTime() - 3 * 24 * 3600000) }
        });

        const fatigueScore = Math.min(1, logs7d / 7 + ignoredStreakLike * 0.1);

        // Starter risk score: replace with ML model score later.
        const streakDays = user?.stats?.streakDays || 0;
        const riskScore = Math.max(
            0.05,
            Math.min(0.95, 0.25 + Math.min(0.5, lastActiveGapHours / 48) + (streakDays < 3 ? 0.15 : 0) + fatigueScore * 0.1)
        );

        const segmentKey = getSegmentKey(user, fatigueScore);
        let bandit = await BanditState.findOne({ segmentKey });
        if (!bandit) {
            bandit = await BanditState.create({ segmentKey });
        }

        const bestTimeSlot = pickArmEpsilonGreedy(bandit.arms);

        let actionType = 'send_reminder';
        let reason = 'medium_risk_default_nudge';
        if (fatigueScore >= 0.9) {
            actionType = 'skip';
            reason = 'fatigue_guardrail_skip';
        } else if (riskScore >= 0.75 && streakDays >= 5) {
            actionType = 'bonus_xp';
            reason = 'high_risk_reward_nudge';
        } else if (riskScore >= 0.85 && streakDays >= 10) {
            actionType = 'streak_shield';
            reason = 'very_high_risk_streak_protection';
        }

        await UserStreakProfile.findOneAndUpdate(
            { userId, dateKey },
            {
                $set: {
                    currentStreakDays: streakDays,
                    longestStreakDays: streakDays,
                    lastActiveAt: user?.stats?.lastPlayed || null,
                    riskScore,
                    bestTimeSlot,
                    fatigueScore,
                    recommendation: { actionType, reason },
                    features: {
                        lastLoginGapHours: Number(lastActiveGapHours.toFixed(2)),
                        notifications7d: logs7d,
                        ignoredRecently: ignoredStreakLike
                    }
                }
            },
            { upsert: true, new: true, setDefaultsOnInsert: true }
        );

        return res.json({
            success: true,
            data: {
                bestNotificationTime: bestTimeSlot,
                streakBreakProbability: Number(riskScore.toFixed(4)),
                recommendedAction: actionType,
                reason
            }
        });
    } catch (error) {
        console.error('Streak decision error:', error);
        return res.status(500).json({ success: false, message: 'Failed to generate streak decision' });
    }
}

async function postFeedback(req, res) {
    try {
        const userId = req.user?._id || req.userId || req.body.userId;
        if (!userId) {
            return res.status(400).json({ success: false, message: 'User not found for feedback' });
        }

        const {
            timeSlot,
            actionType = 'send_reminder',
            channel = 'push',
            messageTemplateId = '',
            opened = false,
            clicked = false,
            engagedWithin24h = false,
            ignored = false
        } = req.body || {};

        if (!timeSlot) {
            return res.status(400).json({ success: false, message: 'timeSlot is required' });
        }

        const rewardValue = computeReward({ opened, clicked, engagedWithin24h, ignored });

        await NotificationLog.create({
            userId,
            decisionAt: new Date(),
            channel,
            timeSlot,
            actionType,
            messageTemplateId,
            opened,
            clicked,
            engagedWithin24h,
            ignored,
            rewardValue
        });

        const user = await User.findById(userId);
        const segmentKey = getSegmentKey(user, 0.2);
        const bandit = await BanditState.findOneAndUpdate(
            { segmentKey },
            {},
            { upsert: true, new: true, setDefaultsOnInsert: true }
        );

        const arm = bandit.arms.find((a) => a.timeSlot === timeSlot);
        if (arm) {
            arm.pulls += 1;
            arm.rewardSum += rewardValue;
        } else {
            bandit.arms.push({ timeSlot, pulls: 1, rewardSum: rewardValue });
        }
        bandit.updatedAt = new Date();
        await bandit.save();

        return res.json({
            success: true,
            message: 'Feedback logged',
            data: { rewardValue: Number(rewardValue.toFixed(4)) }
        });
    } catch (error) {
        console.error('Streak feedback error:', error);
        return res.status(500).json({ success: false, message: 'Failed to log streak feedback' });
    }
}

async function getProfile(req, res) {
    try {
        const userId = req.user?._id || req.userId;
        if (!userId) {
            return res.status(400).json({ success: false, message: 'User not found for profile' });
        }

        const dateKey = getDateKey();
        const profile = await UserStreakProfile.findOne({ userId, dateKey });

        return res.json({
            success: true,
            data: profile || {
                userId,
                dateKey,
                currentStreakDays: 0,
                longestStreakDays: 0,
                riskScore: 0,
                bestTimeSlot: '18:00',
                fatigueScore: 0,
                recommendation: { actionType: 'send_reminder', reason: 'default_policy' },
                features: {}
            }
        });
    } catch (error) {
        console.error('Streak profile error:', error);
        return res.status(500).json({ success: false, message: 'Failed to load streak profile' });
    }
}

module.exports = {
    getDecision,
    postFeedback,
    getProfile
};
