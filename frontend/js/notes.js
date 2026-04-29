let notesCache = [];

document.addEventListener('DOMContentLoaded', () => {
    if (!/notes\.html/i.test(window.location.pathname)) return;
    initNotesPage();
});

function escapeHtml(value) {
    return String(value || '')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;');
}

async function initNotesPage() {
    const saveBtn = document.getElementById('saveNoteBtn');
    const searchInput = document.getElementById('notesSearchInput');

    if (saveBtn) {
        saveBtn.addEventListener('click', saveNoteFromForm);
    }
    if (searchInput) {
        searchInput.addEventListener('input', renderNotesFromSearch);
    }

    await loadNotes();
}

async function loadNotes() {
    const notesListEl = document.getElementById('notesList');
    if (!notesListEl) return;
    notesListEl.innerHTML = '<p class="no-notes">Loading notes...</p>';

    try {
        const notes = await API.notes.getNotes();
        notesCache = Array.isArray(notes) ? notes : [];
        updateNoteCount(notesCache.length);
        renderNotes(notesCache);
    } catch (error) {
        console.error('Unable to load notes:', error);
        notesListEl.innerHTML = '<p class="no-notes">Unable to load notes right now.</p>';
    }
}

function updateNoteCount(count) {
    const noteCountEl = document.getElementById('noteCount');
    if (noteCountEl) noteCountEl.textContent = String(count || 0);
}

function renderNotesFromSearch() {
    const term = String(document.getElementById('notesSearchInput')?.value || '').trim().toLowerCase();
    if (!term) {
        renderNotes(notesCache);
        return;
    }

    const filtered = notesCache.filter((note) =>
        String(note.content || '').toLowerCase().includes(term)
    );
    renderNotes(filtered);
}

function renderNotes(notes) {
    const notesListEl = document.getElementById('notesList');
    if (!notesListEl) return;

    if (!Array.isArray(notes) || notes.length === 0) {
        notesListEl.innerHTML = '<p class="no-notes">No notes found.</p>';
        return;
    }

    notesListEl.innerHTML = notes.map((note) => `
        <article class="note-item">
            <p>${escapeHtml(note.content || '')}</p>
            <small>${new Date(note.date).toLocaleString()}</small>
        </article>
    `).join('');
}

async function saveNoteFromForm() {
    const input = document.getElementById('noteInput');
    if (!input) return;
    const content = String(input.value || '').trim();

    if (!content) {
        if (typeof showToast === 'function') showToast('Please write a note first.', 'error');
        return;
    }

    try {
        await API.notes.saveNote(content);
        input.value = '';
        if (typeof showToast === 'function') showToast('Note saved!', 'success');
        await loadNotes();
    } catch (error) {
        console.error('Unable to save note:', error);
        if (typeof showToast === 'function') showToast('Unable to save note right now.', 'error');
    }
}

