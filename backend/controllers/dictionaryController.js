// Dictionary Controller

const Dictionary = require('../models/Dictionary');

// Free dictionary API for dynamic English word lookup.
const DICTIONARY_API_BASE = 'https://api.dictionaryapi.dev/api/v2/entries/en';
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 mins
const dictionaryCache = new Map(); // key -> { expiresAt, value }

const sampleWords = [
    { word: 'शिक्षा', meaning: 'व्यवस्थित निर्देश प्राप्त करने या देने की प्रक्रिया', language: 'hindi', example: 'शिक्षा सफलता की कुंजी है।', partOfSpeech: 'noun' },
    { word: 'विद्यार्थी', meaning: 'वह व्यक्ति जो स्कूल या कॉलेज में पढ़ रहा हो', language: 'hindi', example: 'हर विद्यार्थी को गुणवत्तापूर्ण शिक्षा मिलनी चाहिए।', partOfSpeech: 'noun' },
    { word: 'अध्यापक', meaning: 'वह व्यक्ति जो पढ़ाता है, विशेषकर स्कूल में', language: 'hindi', example: 'एक अच्छा अध्यापक छात्रों को प्रेरित करता है।', partOfSpeech: 'noun' },
    { word: 'ज्ञान', meaning: 'अनुभव के माध्यम से प्राप्त तथ्य, सूचना और कौशल', language: 'hindi', example: 'ज्ञान ही शक्ति है।', partOfSpeech: 'noun' }
];

function getCachedWord(cacheKey) {
    const cached = dictionaryCache.get(cacheKey);
    if (!cached) return null;
    if (Date.now() > cached.expiresAt) {
        dictionaryCache.delete(cacheKey);
        return null;
    }
    return cached.value;
}

function setCachedWord(cacheKey, value) {
    dictionaryCache.set(cacheKey, {
        value,
        expiresAt: Date.now() + CACHE_TTL_MS
    });
}

async function fetchFromDictionaryApi(word) {
    const response = await fetch(`${DICTIONARY_API_BASE}/${encodeURIComponent(word)}`);
    if (!response.ok) {
        if (response.status === 404) {
            return null;
        }
        throw new Error(`Dictionary API failed with status ${response.status}`);
    }

    const data = await response.json();
    const entry = Array.isArray(data) && data.length > 0 ? data[0] : null;
    if (!entry) return null;

    const meanings = Array.isArray(entry.meanings) ? entry.meanings : [];
    const firstMeaning = meanings[0] || {};
    const definitions = Array.isArray(firstMeaning.definitions) ? firstMeaning.definitions : [];
    const firstDefinition = definitions[0] || {};

    // Flatten synonyms with dedupe and limit to keep payload small.
    const synonymSet = new Set();
    for (const m of meanings) {
        if (Array.isArray(m.synonyms)) {
            m.synonyms.forEach((s) => {
                if (typeof s === 'string' && s.trim()) synonymSet.add(s.trim());
            });
        }
        if (Array.isArray(m.definitions)) {
            m.definitions.forEach((d) => {
                if (Array.isArray(d.synonyms)) {
                    d.synonyms.forEach((s) => {
                        if (typeof s === 'string' && s.trim()) synonymSet.add(s.trim());
                    });
                }
            });
        }
    }

    return {
        found: true,
        word: String(entry.word || word),
        meaning: firstDefinition.definition || 'Meaning not available.',
        example: firstDefinition.example || '',
        partOfSpeech: firstMeaning.partOfSpeech || '',
        language: 'english',
        synonyms: Array.from(synonymSet).slice(0, 10)
    };
}

// Search word
const searchWord = async (req, res) => {
    try {
        const { word, lang = 'english' } = req.query;
        
        if (!word) {
            return res.status(400).json({ message: 'Word is required' });
        }

        const language = String(lang || 'english').toLowerCase() === 'hindi' ? 'hindi' : 'english';
        const normalizedWord = String(word).trim();

        // English now uses real-time API with in-memory cache.
        if (language === 'english') {
            const cacheKey = `en:${normalizedWord.toLowerCase()}`;
            const cached = getCachedWord(cacheKey);
            if (cached) {
                return res.json(cached);
            }

            const live = await fetchFromDictionaryApi(normalizedWord);
            if (!live) {
                return res.json({
                    found: false,
                    message: `No definition found for "${normalizedWord}" in english`
                });
            }

            setCachedWord(cacheKey, live);
            return res.json(live);
        }

        // Hindi fallback from local sample words.
        let dictionaryEntry = await Dictionary.findOne({
            word: normalizedWord,
            language: 'hindi'
        });

        if (!dictionaryEntry) {
            const count = await Dictionary.countDocuments({ language: 'hindi' });
            if (count === 0) {
                await Dictionary.insertMany(sampleWords);
            }
            dictionaryEntry = await Dictionary.findOne({
                word: normalizedWord,
                language: 'hindi'
            });
        }

        if (!dictionaryEntry) {
            return res.json({
                found: false,
                message: `No definition found for "${normalizedWord}" in hindi`
            });
        }

        await dictionaryEntry.incrementPopularity();
        return res.json({
            found: true,
            word: dictionaryEntry.word,
            meaning: dictionaryEntry.meaning,
            example: dictionaryEntry.example,
            partOfSpeech: dictionaryEntry.partOfSpeech,
            language: dictionaryEntry.language,
            synonyms: Array.isArray(dictionaryEntry.synonyms) ? dictionaryEntry.synonyms : []
        });
    } catch (error) {
        console.error('Search word error:', error);
        res.status(500).json({
            found: false,
            message: 'Unable to fetch meaning right now. Please try again.'
        });
    }
};

// Get word of the day
const getWordOfDay = async (req, res) => {
    try {
        const count = await Dictionary.countDocuments();
        
        if (count === 0) {
            await Dictionary.insertMany(sampleWords);
        }
        
        const word = await Dictionary.getWordOfDay();
        
        res.json({
            word: word.word,
            meaning: word.meaning,
            example: word.example,
            partOfSpeech: word.partOfSpeech,
            synonyms: Array.isArray(word.synonyms) ? word.synonyms : []
        });
    } catch (error) {
        console.error('Get word of day error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// Add to favorites
const addToFavorites = async (req, res) => {
    try {
        const { wordId } = req.params;
        
        // This would typically save to user's favorites
        // For now, just return success
        res.json({ message: 'Word added to favorites' });
    } catch (error) {
        console.error('Add to favorites error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// Get favorites
const getFavorites = async (req, res) => {
    try {
        // This would typically get user's favorites
        res.json({ favorites: [] });
    } catch (error) {
        console.error('Get favorites error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// Get recent searches
const getRecentSearches = async (req, res) => {
    try {
        // This would typically get from localStorage or user data
        res.json({ recent: [] });
    } catch (error) {
        console.error('Get recent searches error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// Get popular words
const getPopularWords = async (req, res) => {
    try {
        const popular = await Dictionary.getPopularWords(10);
        res.json(popular);
    } catch (error) {
        console.error('Get popular words error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// Get pronunciation
const getPronunciation = async (req, res) => {
    try {
        const { word } = req.params;
        // This would typically return an audio URL
        res.json({ 
            url: `https://api.dictionary.com/pronounce/${word}`,
            text: `Pronunciation of ${word}`
        });
    } catch (error) {
        console.error('Get pronunciation error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

module.exports = {
    searchWord,
    getWordOfDay,
    addToFavorites,
    getFavorites,
    getRecentSearches,
    getPopularWords,
    getPronunciation
};