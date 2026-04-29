// Voice Controller

const VoicePrompt = require('../models/VoicePrompt');
const VoicePractice = require('../models/VoicePractice');

const MAX_TEXT_LENGTH = 200;

function normalizeText(text) {
    // Keep English letters/numbers and Hindi (Devanagari) letters; convert other punctuation to spaces.
    return String(text || '')
        .toLowerCase()
        .replace(/[\u0900-\u097F]/g, (m) => m) // keep Devanagari
        .replace(/[^a-zA-Z0-9\u0900-\u097F\s]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function tokenize(text) {
    const norm = normalizeText(text);
    if (!norm) return [];
    return norm.split(' ').filter(Boolean);
}

function levenshteinTokens(aTokens, bTokens) {
    const aLen = aTokens.length;
    const bLen = bTokens.length;
    if (aLen === 0 && bLen === 0) return 0;

    // dp[i][j] = distance for first i tokens of a and first j tokens of b
    const dp = Array.from({ length: aLen + 1 }, () => Array(bLen + 1).fill(0));
    for (let i = 0; i <= aLen; i++) dp[i][0] = i;
    for (let j = 0; j <= bLen; j++) dp[0][j] = j;

    for (let i = 1; i <= aLen; i++) {
        for (let j = 1; j <= bLen; j++) {
            const cost = aTokens[i - 1] === bTokens[j - 1] ? 0 : 1;
            dp[i][j] = Math.min(
                dp[i - 1][j] + 1, // delete
                dp[i][j - 1] + 1, // insert
                dp[i - 1][j - 1] + cost // replace
            );
        }
    }
    return dp[aLen][bLen];
}

function computeAccuracyPercent(expectedText, transcript) {
    const expectedTokens = tokenize(expectedText);
    const transcriptTokens = tokenize(transcript);
    const maxLen = Math.max(expectedTokens.length, transcriptTokens.length);
    if (maxLen === 0) return 0;
    const dist = levenshteinTokens(expectedTokens, transcriptTokens);
    const similarity = 1 - dist / maxLen; // 0..1
    const accuracy = Math.max(0, Math.min(1, similarity)) * 100;
    return Math.round(accuracy);
}

function buildFeedback(expectedText, transcript, accuracy) {
    if (!transcript || !String(transcript).trim()) {
        return 'Please speak something first. Then try again.';
    }

    if (accuracy >= 85) {
        return 'Correct! Great pronunciation.';
    }

    const expectedTokens = tokenize(expectedText);
    const transcriptTokens = tokenize(transcript);
    const transcriptSet = new Set(transcriptTokens);

    const missing = expectedTokens.filter((t) => !transcriptSet.has(t));
    const tips = missing.slice(0, 3).join(', ');

    if (accuracy >= 60) {
        return tips
            ? `Good try! Focus on these words: ${tips}. Try again slowly.`
            : 'Good try! Try again slowly and clearly.';
    }

    return `Let’s improve. Listen again and repeat: "${expectedText}".`;
}

async function seedPromptsIfEmpty() {
    const count = await VoicePrompt.countDocuments();
    if (count > 0) return;

    await VoicePrompt.insertMany([
        {
            topic: 'english',
            expectedText: 'I am learning every day.',
            instruction: 'Speak this sentence clearly.'
        },
        {
            topic: 'english',
            expectedText: 'Math is fun when you practice.',
            instruction: 'Try to say each word carefully.'
        },
        {
            topic: 'hindi',
            expectedText: 'मैं हर दिन सीख रहा हूँ।',
            instruction: 'धीरे-धीरे और साफ बोलें।'
        },
        {
            topic: 'hindi',
            expectedText: 'अभ्यास से सफलता मिलती है।',
            instruction: 'स्पष्ट उच्चारण करें।'
        }
    ]);
}

const getPrompt = async (req, res) => {
    try {
        const topic = String(req.query?.topic || 'english').toLowerCase();
        if (!['english', 'hindi'].includes(topic)) {
            return res.status(400).json({ success: false, message: 'Invalid topic' });
        }

        await seedPromptsIfEmpty();

        const prompt = await VoicePrompt.findOne({ topic, isActive: true }).sort({ createdAt: -1 });
        if (!prompt) {
            return res.status(404).json({ success: false, message: 'No prompts available' });
        }

        return res.json({
            success: true,
            prompt: {
                id: prompt._id,
                topic: prompt.topic,
                expectedText: prompt.expectedText,
                instruction: prompt.instruction
            }
        });
    } catch (error) {
        console.error('getPrompt error:', error);
        return res.status(500).json({ success: false, message: 'Server error. Please try again later.' });
    }
};

const compare = async (req, res) => {
    try {
        const promptId = String(req.body?.promptId || '');
        const topic = String(req.body?.topic || 'english').toLowerCase();
        const transcriptRaw = String(req.body?.transcript || '');
        const transcript = transcriptRaw.slice(0, MAX_TEXT_LENGTH);

        if (!promptId) {
            return res.status(400).json({ success: false, message: 'promptId is required' });
        }
        if (!transcript || !transcript.trim()) {
            return res.status(400).json({ success: false, message: 'Transcript cannot be empty' });
        }
        if (!['english', 'hindi'].includes(topic)) {
            return res.status(400).json({ success: false, message: 'Invalid topic' });
        }

        const prompt = await VoicePrompt.findById(promptId);
        if (!prompt) {
            return res.status(404).json({ success: false, message: 'Prompt not found' });
        }
        if (String(prompt.topic) !== topic) {
            return res.status(400).json({ success: false, message: 'Topic does not match the prompt' });
        }

        const accuracy = computeAccuracyPercent(prompt.expectedText, transcript);
        const feedback = buildFeedback(prompt.expectedText, transcript, accuracy);

        await VoicePractice.create({
            userId: req.userId,
            topic,
            promptId: prompt._id,
            expectedText: prompt.expectedText,
            transcript,
            accuracy,
            feedback
        });

        return res.json({
            success: true,
            accuracy,
            feedback,
            expectedText: prompt.expectedText
        });
    } catch (error) {
        console.error('compare error:', error);
        return res.status(500).json({ success: false, message: 'Server error. Please try again later.' });
    }
};

const getHistory = async (req, res) => {
    try {
        const limit = Math.max(1, Math.min(50, Number(req.query?.limit || 10)));

        const attempts = await VoicePractice.find({ userId: req.userId })
            .sort({ createdAt: -1 })
            .limit(limit)
            .select('topic transcript expectedText accuracy feedback createdAt');

        return res.json({
            success: true,
            attempts
        });
    } catch (error) {
        console.error('getHistory error:', error);
        return res.status(500).json({ success: false, message: 'Server error. Please try again later.' });
    }
};

const deleteAttempt = async (req, res) => {
    try {
        const attemptId = String(req.params?.attemptId || '');
        if (!attemptId) {
            return res.status(400).json({ success: false, message: 'attemptId is required' });
        }

        const deleted = await VoicePractice.findOneAndDelete({
            _id: attemptId,
            userId: req.userId
        });

        if (!deleted) {
            return res.status(404).json({ success: false, message: 'Attempt not found' });
        }

        return res.json({ success: true, message: 'Attempt deleted successfully' });
    } catch (error) {
        console.error('deleteAttempt error:', error);
        return res.status(500).json({ success: false, message: 'Server error. Please try again later.' });
    }
};

const clearHistory = async (req, res) => {
    try {
        await VoicePractice.deleteMany({ userId: req.userId });
        return res.json({ success: true, message: 'Voice history cleared successfully' });
    } catch (error) {
        console.error('clearHistory error:', error);
        return res.status(500).json({ success: false, message: 'Server error. Please try again later.' });
    }
};

module.exports = {
    getPrompt,
    compare,
    getHistory,
    deleteAttempt,
    clearHistory
};

