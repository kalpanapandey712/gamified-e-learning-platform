const MAX_QUESTION_LENGTH = 200;

function safeEvalArithmetic(expression) {
    const cleaned = String(expression || '')
        .replace(/\s+/g, '')
        .replace(/×/g, '*')
        .replace(/÷/g, '/');

    if (!/^[0-9+\-*/().]+$/.test(cleaned)) return null;
    if (cleaned.length > 80) return null;

    try {
        // eslint-disable-next-line no-new-func
        const result = Function(`"use strict"; return (${cleaned});`)();
        if (typeof result !== 'number' || !Number.isFinite(result)) return null;
        return result;
    } catch {
        return null;
    }
}

/** Keyword-first hints (user asked for math / english / hindi mentions) */
function keywordHint(qLower) {
    if (/\bmath\b|mathematics|गणित/.test(qLower)) {
        return [
            'Math help:',
            '- Send the exact expression (e.g. 3/4 + 1/2 or 12×5).',
            '- For word problems: write what is given and what you need to find.',
            '- I can also walk through steps if you ask “show steps”.'
        ].join('\n');
    }
    if (/\benglish\b|vocabulary|grammar|noun|verb|adjective/.test(qLower)) {
        return [
            'English / vocabulary help:',
            '- Paste the sentence you want to fix or explain.',
            '- Ask for a word meaning or a short example sentence.',
            '- I can explain parts of speech in simple words with examples.'
        ].join('\n');
    }
    if (/\bhindi\b|हिंदी|व्याकरण|शब्द/.test(qLower)) {
        return [
            'Hindi help:',
            '- अपना वाक्य या शब्द लिखें।',
            '- मैं अर्थ, वाक्य-प्रयोग और सरल व्याकरण समझा सकता हूँ।',
            '- उदाहरण: “संज्ञा क्या होता है?” या एक वाक्य भेजें।'
        ].join('\n');
    }
    return null;
}

function detectSubject(text) {
    const t = String(text || '').toLowerCase();
    if (t.includes('math') || /[0-9]/.test(t) || t.includes('solve')) return 'math';
    if (t.includes('english') || t.includes('grammar') || t.includes('noun') || t.includes('verb')) return 'english';
    if (t.includes('hindi') || t.includes('व्याकरण') || t.includes('शब्द')) return 'hindi';
    if (t.includes('gk') || t.includes('general knowledge')) return 'gk';
    if (t.includes('science') || t.includes('plant') || t.includes('animal')) return 'science';
    return 'general';
}

function buildTutorAnswer(question) {
    const q = String(question || '').trim();
    const qLower = q.toLowerCase();

    const hint = keywordHint(qLower);
    if (hint) return hint;

    // Try arithmetic first
    const mathResult = safeEvalArithmetic(q);
    if (mathResult !== null) {
        return `Answer: ${mathResult}\n\nTip: If you want steps, ask: “Show steps for ${q}”.`;
    }

    const subject = detectSubject(q);
    if (subject === 'math') {
        return [
            'Let’s do this step-by-step.',
            '- Tell me the exact problem (numbers + what to find).',
            '- If it’s fractions: write it like 3/4 + 1/2.',
            '- If it’s a word problem: say what is given and what is asked.'
        ].join('\n');
    }
    if (subject === 'english') {
        return [
            'English help:',
            '- If it’s grammar, send the full sentence.',
            '- I can explain noun, verb, adjective, tense with small examples.',
            '- I can also suggest better words (vocabulary) for what you want to say.'
        ].join('\n');
    }
    if (subject === 'hindi') {
        return [
            'Hindi help:',
            '- अपना सवाल लिखें (एक वाक्य/शब्द).',
            '- मैं अर्थ, वाक्य-प्रयोग, और व्याकरण आसान भाषा में समझा सकता हूँ।'
        ].join('\n');
    }
    if (subject === 'science') {
        return [
            'Science help:',
            '- Which topic? (plants, animals, body, force, energy…)',
            '- Ask in one line; I’ll reply with a simple explanation and one example.'
        ].join('\n');
    }
    if (subject === 'gk') {
        return [
            'GK help:',
            '- Ask about capitals, important days, India/world facts.',
            '- Example: “What is the capital of Rajasthan?”'
        ].join('\n');
    }

    return 'I can help with Math, English, Hindi, Science, and GK. Tell me your class and your exact question in one message.';
}

const ask = async (req, res) => {
    try {
        const raw = req.body?.question;
        const question = typeof raw === 'string' ? raw.trim() : '';

        if (!question) {
            return res.status(400).json({
                success: false,
                message: 'Message cannot be empty.'
            });
        }

        if (question.length > MAX_QUESTION_LENGTH) {
            return res.status(400).json({
                success: false,
                message: `Message is too long. Maximum ${MAX_QUESTION_LENGTH} characters.`
            });
        }

        const answer = buildTutorAnswer(question);
        return res.json({
            success: true,
            answer,
            reply: answer
        });
    } catch (error) {
        console.error('chatbot ask error:', error);
        return res.status(500).json({
            success: false,
            message: 'Server error. Please try again later.'
        });
    }
};

module.exports = {
    ask
};
