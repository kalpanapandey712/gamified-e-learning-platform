// Voice-Based Learning UI + logic
// Uses Web Speech API for speech-to-text and backend for accuracy comparison.

document.addEventListener('DOMContentLoaded', () => {
    if (!/voice-practice\.html/i.test(window.location.pathname)) return;
    initVoicePractice();
});

let recognition = null;
let currentPrompt = null; // { id, topic, expectedText, instruction }

function getSpeechRecognitionClass() {
    return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function getRecognitionLang(topic) {
    // Most SpeechRecognition implementations support these basic locales.
    return topic === 'hindi' ? 'hi-IN' : 'en-US';
}

function speakText(text, topic) {
    if (!('speechSynthesis' in window)) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = getRecognitionLang(topic);
    utterance.rate = 0.9;
    utterance.pitch = 1.0;
    window.speechSynthesis.speak(utterance);
}

function setStatus(msg) {
    const el = document.getElementById('voiceStatus');
    if (el) el.textContent = msg;
}

async function loadPrompt(topic) {
    const expectedTextEl = document.getElementById('expectedText');
    const instructionEl = document.getElementById('expectedInstruction');
    if (expectedTextEl) expectedTextEl.textContent = 'Loading…';
    if (instructionEl) instructionEl.textContent = '';

    const resp = await API.voice.getPrompt(topic);
    if (resp && resp.success === false) {
        throw new Error(resp.message || 'Unable to load prompt');
    }
    currentPrompt = resp.prompt;

    if (expectedTextEl) expectedTextEl.textContent = currentPrompt.expectedText;
    if (instructionEl) instructionEl.textContent = currentPrompt.instruction || '';

    // Reset previous result
    const transcriptEl = document.getElementById('transcriptText');
    const accEl = document.getElementById('accuracyValue');
    const feedbackEl = document.getElementById('feedbackText');
    if (transcriptEl) transcriptEl.textContent = '—';
    if (accEl) accEl.textContent = '0%';
    if (feedbackEl) feedbackEl.textContent = '—';
}

function buildRecognition(topic) {
    const SR = getSpeechRecognitionClass();
    if (!SR) return null;
    const rec = new SR();

    rec.lang = getRecognitionLang(topic);
    rec.continuous = false;
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    return rec;
}

function wireRecognitionHandlers(topic) {
    if (!recognition) return;

    recognition.onstart = () => {
        setStatus('Listening… speak now');
    };

    recognition.onresult = async (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        const transcriptEl = document.getElementById('transcriptText');
        if (transcriptEl) transcriptEl.textContent = transcript;

        setStatus('Comparing…');

        try {
            const resp = await API.voice.compare({
                promptId: currentPrompt?.id,
                topic,
                transcript
            });

            if (resp && resp.success === false) {
                throw new Error(resp.message || 'Server error');
            }

            const accEl = document.getElementById('accuracyValue');
            const feedbackEl = document.getElementById('feedbackText');
            if (accEl) accEl.textContent = `${resp.accuracy}%`;
            if (feedbackEl) feedbackEl.textContent = resp.feedback || 'Nice try!';

            setStatus('Done.');
        } catch (err) {
            console.error('Voice compare error:', err);
            const feedbackEl = document.getElementById('feedbackText');
            if (feedbackEl) {
                feedbackEl.textContent = '⚠️ Server error. Please try again later.';
            }
            setStatus('Error.');
        } finally {
            // enable controls again after recognition ends
            document.getElementById('startRecognitionBtn').disabled = false;
        }
    };

    recognition.onerror = (event) => {
        const msg = event?.error ? String(event.error) : 'Unknown speech error';
        setStatus(`Speech error: ${msg}`);
        document.getElementById('startRecognitionBtn').disabled = false;
    };

    recognition.onend = () => {
        // If onresult didn't fire (e.g., silent), we still re-enable.
        document.getElementById('startRecognitionBtn').disabled = false;
        setStatus('Ready.');
    };
}

async function initVoicePractice() {
    const topicSelect = document.getElementById('topicSelect');
    const listenBtn = document.getElementById('listenExpectedBtn');
    const startBtn = document.getElementById('startRecognitionBtn');
    const noticeEl = document.getElementById('supportNotice');

    if (!topicSelect || !listenBtn || !startBtn) return;

    // Offline notice (speech recognition will still depend on browser)
    if (navigator.onLine === false && noticeEl) {
        noticeEl.style.display = 'block';
        noticeEl.textContent = '🌐 Check your internet connection. Prompts/compare need the backend.';
    }

    const SR = getSpeechRecognitionClass();
    if (!SR) {
        noticeEl.style.display = 'block';
        noticeEl.textContent = 'Voice recognition is not supported in this browser. Try using Google Chrome.';
        // Still show prompt via backend + use Listen (TTS).
    }

    let topic = topicSelect.value || 'english';
    try {
        await loadPrompt(topic);
    } catch (e) {
        setStatus('Please log in (student account) to start voice practice.');
        if (noticeEl) {
            noticeEl.style.display = 'block';
            noticeEl.textContent = e?.message || 'Unable to load voice prompt. Please log in.';
        }
        listenBtn.disabled = true;
        startBtn.disabled = true;
        return;
    }

    topicSelect.addEventListener('change', async () => {
        topic = topicSelect.value || 'english';
        try {
            await loadPrompt(topic);
            setStatus('Ready.');

            // Rebuild recognition with new topic language.
            if (SR) {
                recognition = buildRecognition(topic);
                wireRecognitionHandlers(topic);
            }
        } catch (err) {
            setStatus('Please log in (student account) to start voice practice.');
            if (noticeEl) {
                noticeEl.style.display = 'block';
                noticeEl.textContent = err?.message || 'Unable to load voice prompt.';
            }
            listenBtn.disabled = true;
            startBtn.disabled = true;
        }
    });

    // Wire history controls (requires login).
    try {
        await loadHistory(10);
    } catch (e) {
        // History is non-blocking.
        console.warn('Voice history load failed:', e?.message || e);
    }

    const clearBtn = document.getElementById('clearVoiceHistoryBtn');
    if (clearBtn) {
        clearBtn.addEventListener('click', async () => {
            const ok = confirm('Are you sure you want to delete all your voice attempts?');
            if (!ok) return;
            if (!localStorage.getItem('token')) return;
            try {
                clearBtn.disabled = true;
                await API.voice.clearHistory();
                await loadHistory(10);
            } catch (err) {
                console.error('Clear voice history error:', err);
                alert('Unable to clear history. Please try again later.');
            } finally {
                clearBtn.disabled = false;
            }
        });
    }

    listenBtn.addEventListener('click', () => {
        if (!currentPrompt) return;
        speakText(currentPrompt.expectedText, currentPrompt.topic);
    });

    startBtn.addEventListener('click', async () => {
        if (navigator.onLine === false) {
            setStatus('🌐 Check your internet connection');
            return;
        }
        if (!currentPrompt) return;

        if (!SR) {
            setStatus('Voice recognition not supported in this browser.');
            return;
        }

        // Build recognition once (or rebuild if topic changed)
        if (!recognition) {
            recognition = buildRecognition(topic);
            wireRecognitionHandlers(topic);
        }

        document.getElementById('startRecognitionBtn').disabled = true;
        setStatus('Starting recognition…');
        try {
            recognition.start();
        } catch (e) {
            // Some browsers throw if start called twice quickly
            document.getElementById('startRecognitionBtn').disabled = false;
            setStatus('Unable to start recognition. Try again.');
        }
    });
}

async function loadHistory(limit = 10) {
    const listEl = document.getElementById('voiceHistoryList');
    if (!listEl) return;

    // If not logged in, keep the history section empty.
    if (!localStorage.getItem('token')) {
        listEl.innerHTML = '<div class="voice-history-item">Please log in to see your voice history.</div>';
        return;
    }

    listEl.innerHTML = '<div class="voice-history-item">Loading history…</div>';

    const resp = await API.voice.getHistory(limit);
    if (!resp || resp.success === false) {
        listEl.innerHTML = '<div class="voice-history-item">Unable to load history right now.</div>';
        return;
    }

    const attempts = Array.isArray(resp.attempts) ? resp.attempts : [];
    if (attempts.length === 0) {
        listEl.innerHTML = '<div class="voice-history-item">No voice attempts yet. Start practicing!</div>';
        return;
    }

    listEl.innerHTML = attempts.map((a) => `
        <div class="voice-history-item">
            <div class="voice-history-item-top">
                <div class="voice-history-accuracy">${Number(a.accuracy || 0)}% accuracy</div>
                <div class="muted" style="color: var(--text-light); font-weight: 700;">
                    ${new Date(a.createdAt).toLocaleString()}
                </div>
                <button type="button" class="btn-delete-attempt" data-attemptid="${a._id || ''}" title="Delete this attempt">
                    <i class="fas fa-trash"></i> Delete
                </button>
            </div>
            <div class="voice-history-expected">Expected: ${escapeHtml(a.expectedText || '')}</div>
            <div class="voice-history-transcript">You said: ${escapeHtml(a.transcript || '')}</div>
            <div style="margin-top: 0.45rem; color: var(--text-dark); font-weight: 700;">
                Feedback: <span style="font-weight: 600; color: var(--text-light);">${escapeHtml(a.feedback || '')}</span>
            </div>
            <div style="margin-top: 0.35rem; font-size: 0.85rem; color: var(--text-light); font-weight: 700;">
                Topic: ${escapeHtml(a.topic || '')}
            </div>
        </div>
    `).join('');

    // One-time delegated handler
    if (!listEl.dataset.boundDeleteHandler) {
        listEl.dataset.boundDeleteHandler = '1';
        listEl.addEventListener('click', async (e) => {
            const btn = e.target.closest('.btn-delete-attempt');
            if (!btn) return;
            const attemptId = btn.dataset.attemptid;
            if (!attemptId) return;

            const ok = confirm('Delete this voice attempt?');
            if (!ok) return;
            if (!localStorage.getItem('token')) return;

            try {
                btn.disabled = true;
                await API.voice.deleteAttempt(attemptId);
                await loadHistory(limit);
            } catch (err) {
                console.error('Delete attempt error:', err);
                alert('Unable to delete attempt. Please try again later.');
            } finally {
                btn.disabled = false;
            }
        });
    }
}

function escapeHtml(value) {
    return String(value)
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;');
}

