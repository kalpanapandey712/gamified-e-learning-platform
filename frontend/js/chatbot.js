/**
 * Ask Teacher — production chat UI + local history (POST /api/chatbot/ask).
 * Requires ../js/api.js first.
 */

const CHAT_STORAGE_KEY = 'learnifiedAskTeacherChat_v1';
const MAX_STORED_MESSAGES = 50;

function shouldShowAskTeacher() {
    try {
        const user = JSON.parse(localStorage.getItem('user') || '{}');
        if (user.role === 'admin') return false;
    } catch (e) {
        /* ignore */
    }
    return true;
}

function loadChatHistory() {
    try {
        const raw = localStorage.getItem(CHAT_STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed.slice(-MAX_STORED_MESSAGES) : [];
    } catch (e) {
        return [];
    }
}

function saveChatHistory(entries) {
    try {
        localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(entries.slice(-MAX_STORED_MESSAGES)));
    } catch (e) {
        /* quota / private mode */
    }
}

let chatHistory = [];

function scrollChatToBottom(container) {
    requestAnimationFrame(() => {
        container.scrollTop = container.scrollHeight;
    });
}

function mountAskTeacher() {
    if (!shouldShowAskTeacher()) return;
    if (document.getElementById('askTeacherFab') || document.getElementById('askTeacherPanel')) return;

    const root = document.createElement('div');
    root.id = 'askTeacherRoot';
    root.innerHTML = `
        <button id="askTeacherFab" class="ask-teacher-fab" type="button" aria-label="Open Ask Teacher">
            <span class="fab-icon"><i class="fas fa-comments"></i></span>
            <span class="fab-label">Ask Teacher</span>
        </button>

        <section id="askTeacherPanel" class="ask-teacher-panel" role="dialog" aria-modal="true" aria-label="Ask Teacher chat">
            <header class="ask-teacher-header">
                <div class="ask-teacher-title">Ask Teacher 👩‍🏫</div>
                <button id="askTeacherClose" class="ask-teacher-close" type="button" aria-label="Close chat">&times;</button>
            </header>

            <div class="ask-teacher-body">
                <div id="askTeacherSuggestions" class="ask-teacher-suggestions" aria-label="Quick suggestions">
                    <button type="button" class="suggest-chip" data-text="Help with Grammar">Help with Grammar</button>
                    <button type="button" class="suggest-chip" data-text="Math Questions">Math Questions</button>
                    <button type="button" class="suggest-chip" data-text="General Knowledge">General Knowledge</button>
                </div>
                <div id="askTeacherMessages" class="ask-teacher-messages"></div>
            </div>

            <form id="askTeacherForm" class="ask-teacher-inputbar" autocomplete="off">
                <input id="askTeacherInput" type="text" maxlength="200" placeholder="Type your message… (Enter to send)" />
                <button id="askTeacherSend" type="submit" class="ask-teacher-send" aria-label="Send message" disabled>
                    <i class="fas fa-paper-plane"></i>
                </button>
            </form>
        </section>
    `;
    document.body.appendChild(root);

    const fab = document.getElementById('askTeacherFab');
    const panel = document.getElementById('askTeacherPanel');
    const close = document.getElementById('askTeacherClose');
    const messages = document.getElementById('askTeacherMessages');
    const form = document.getElementById('askTeacherForm');
    const input = document.getElementById('askTeacherInput');
    const sendBtn = document.getElementById('askTeacherSend');
    const suggestions = document.getElementById('askTeacherSuggestions');

    const updateSendEnabled = () => {
        const ok = input.value.trim().length > 0;
        sendBtn.disabled = !ok;
    };

    function renderBubble(text, who, animate) {
        const bubble = document.createElement('div');
        bubble.className = `ask-msg ask-msg--${who}`;
        bubble.setAttribute('role', 'text');
        bubble.textContent = text;
        if (animate) bubble.classList.add('ask-msg-enter');
        messages.appendChild(bubble);
        scrollChatToBottom(messages);
    }

    function showTypingLoader() {
        const row = document.createElement('div');
        row.id = 'askTeacherLoadingRow';
        row.className = 'ask-msg ask-msg--bot ask-msg--typing';
        row.innerHTML = '<span class="ask-typing-label">Typing</span><span class="ask-typing-dots"><span>.</span><span>.</span><span>.</span></span>';
        messages.appendChild(row);
        scrollChatToBottom(messages);
    }

    function hideTypingLoader() {
        document.getElementById('askTeacherLoadingRow')?.remove();
    }

    function pushHistory(who, text) {
        chatHistory.push({ who, text, t: Date.now() });
        chatHistory = chatHistory.slice(-MAX_STORED_MESSAGES);
        saveChatHistory(chatHistory);
    }

    function addMessage(text, who, { persist = true, animate = true } = {}) {
        if (persist) pushHistory(who, text);
        renderBubble(text, who, animate);
    }

    chatHistory = loadChatHistory();
    messages.innerHTML = '';
    if (chatHistory.length === 0) {
        addMessage('Hi! I’m your teacher assistant 👋 Log in to get answers from the server.', 'bot', { persist: true });
    } else {
        chatHistory.forEach((m) => renderBubble(m.text, m.who, false));
        scrollChatToBottom(messages);
    }

    const setOpen = (open) => {
        panel.classList.toggle('open', open);
        fab.classList.toggle('hidden', open);
        sessionStorage.setItem('askTeacherOpen', open ? '1' : '0');
        if (open) {
            setTimeout(() => {
                input.focus();
                scrollChatToBottom(messages);
            }, 120);
        }
    };

    function classifyChatError(err) {
        const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
        const msg = String(err?.message || '');
        const name = err?.name || '';
        const netFail =
            name === 'TypeError' ||
            /failed to fetch|networkerror|load failed|network request failed/i.test(msg);
        if (offline || netFail) {
            return { kind: 'network' };
        }
        if (/empty|too long|maximum|characters/i.test(msg)) {
            return { kind: 'validation', text: msg };
        }
        return { kind: 'server' };
    }

    let inFlight = false;
    const ask = async (question) => {
        if (!question || !question.trim()) return;

        if (!localStorage.getItem('token')) {
            addMessage('Please log in (student account) to talk to the teacher assistant.', 'bot');
            return;
        }
        if (!window.API?.chatbot?.ask) {
            addMessage('Chatbot API is not loaded. Ensure js/api.js runs before js/chatbot.js.', 'bot');
            return;
        }

        addMessage(question.trim(), 'user');
        input.value = '';
        updateSendEnabled();

        showTypingLoader();
        inFlight = true;
        sendBtn.disabled = true;
        input.disabled = true;

        try {
            const resp = await window.API.chatbot.ask(question.trim());
            hideTypingLoader();

            if (resp && resp.success === false) {
                addMessage(resp.message || '⚠️ Server error. Please try again later.', 'bot');
                return;
            }

            const text = resp?.reply || resp?.answer || '';
            if (!text) {
                addMessage('⚠️ Server error. Please try again later.', 'bot');
                return;
            }
            addMessage(text, 'bot');
        } catch (err) {
            hideTypingLoader();
            const kind = classifyChatError(err);
            if (kind.kind === 'network') {
                addMessage('🌐 Check your internet connection', 'bot');
            } else if (kind.kind === 'validation') {
                addMessage(kind.text, 'bot');
            } else {
                addMessage('⚠️ Server error. Please try again later.', 'bot');
            }
        } finally {
            inFlight = false;
            input.disabled = false;
            updateSendEnabled();
            input.focus();
        }
    };

    const quickReply = (topic) => {
        let text = '';
        if (topic === 'Help with Grammar') {
            text = 'Tell me the sentence. I can fix it and explain grammar in simple words.';
        } else if (topic === 'Math Questions') {
            text = 'Send the exact sum/problem (example: 3/4 + 1/2 or 12×5). I can show steps too.';
        } else if (topic === 'General Knowledge') {
            text = 'Ask any GK question (capital, important days, India/world facts).';
        }
        if (text) addMessage(text, 'bot');
    };

    fab.addEventListener('click', () => setOpen(true));
    close.addEventListener('click', () => setOpen(false));

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && panel.classList.contains('open')) setOpen(false);
    });

    suggestions.addEventListener('click', (e) => {
        const btn = e.target.closest('.suggest-chip');
        if (!btn) return;
        setOpen(true);
        quickReply(btn.dataset.text);
    });

    input.addEventListener('input', updateSendEnabled);

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (inFlight) return;
        const q = input.value.trim();
        if (!q) return;
        await ask(q);
    });

    updateSendEnabled();

    if (sessionStorage.getItem('askTeacherOpen') === '1') setOpen(true);
}

document.addEventListener('DOMContentLoaded', () => mountAskTeacher());

window.addEventListener('pageshow', (event) => {
    if (event.persisted) mountAskTeacher();
});
