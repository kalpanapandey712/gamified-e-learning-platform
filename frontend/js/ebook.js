// E-Book JavaScript

let currentBooks = [];
let currentBook = null;

// DOM Elements
document.addEventListener('DOMContentLoaded', function() {
    initializeEbooks();
    loadBooks();
    loadMaterials();
});

let searchDebounceTimer = null;

// Initialize E-books
function initializeEbooks() {
    // Setup search
    const searchInput = document.getElementById('searchBooks');
    if (searchInput) {
        searchInput.addEventListener('input', () => {
            if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
            searchDebounceTimer = setTimeout(() => {
                loadBooks();
            }, 350);
        });
    }
    
    // Setup subject filter
    const subjectFilter = document.getElementById('subjectFilter');
    if (subjectFilter) {
        subjectFilter.addEventListener('change', loadBooks);
    }

    const classFilter = document.getElementById('classFilter');
    if (classFilter) classFilter.addEventListener('change', loadBooks);
    const streamFilter = document.getElementById('streamFilter');
    if (streamFilter) streamFilter.addEventListener('change', loadBooks);

    // Setup reading modal close
    const modal = document.getElementById('readingModal');
    const closeBtn = document.querySelector('.close-reading');
    
    if (closeBtn) {
        closeBtn.onclick = () => closeReadingModal();
    }
    
    if (modal) {
        window.onclick = (event) => {
            if (event.target === modal) {
                closeReadingModal();
            }
        };
    }

    const tabButtons = document.querySelectorAll('.tab-btn[data-tab]');
    const panels = document.querySelectorAll('.tab-panel');
    tabButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
            tabButtons.forEach((b) => b.classList.remove('active'));
            btn.classList.add('active');
            const target = btn.dataset.tab;
            panels.forEach((p) => p.classList.toggle('active', p.id === target));
        });
    });
}

function updateGradeBadge() {
    const gradeBadge = document.getElementById('gradeBadge');
    if (!gradeBadge) return;
    const classValue = document.getElementById('classFilter')?.value || 'all';
    const streamValue = document.getElementById('streamFilter')?.value || 'all';
    const classText = classValue === 'all' ? 'All Classes' : `Class ${classValue}`;
    const streamText = streamValue === 'all' ? 'All Streams' : streamValue[0].toUpperCase() + streamValue.slice(1);
    gradeBadge.innerHTML = `<i class="fas fa-user-graduate"></i> ${classText} • ${streamText}`;
}

// Load Books
async function loadBooks() {
    const booksGrid = document.getElementById('booksGrid');
    if (!booksGrid) return;
    
    try {
        booksGrid.innerHTML = '<div class="books-loading"><span class="spinner"></span> Loading books...</div>';
        const subject = document.getElementById('subjectFilter')?.value || 'all';
        const classValue = document.getElementById('classFilter')?.value || 'all';
        const stream = document.getElementById('streamFilter')?.value || 'all';
        const q = document.getElementById('searchBooks')?.value?.trim() || '';
        let response = null;
        if (window.API && API.ebooks && typeof API.ebooks.getCatalogBooks === 'function') {
            response = await API.ebooks.getCatalogBooks({
                class: classValue,
                subject,
                stream,
                q
            });
        } else {
            const params = new URLSearchParams();
            params.set('class', classValue);
            params.set('subject', subject);
            params.set('stream', stream);
            if (q) params.set('q', q);
            const direct = await fetch(`http://localhost:5000/api/ebooks/catalog?${params.toString()}`);
            response = await direct.json();
        }
        const books = Array.isArray(response?.books) ? response.books : [];
        currentBooks = Array.isArray(books) ? books : [];
        displayBooks(currentBooks);
        updateGradeBadge();
    } catch (error) {
        console.error('Unable to load books:', error);
        currentBooks = [];
        booksGrid.innerHTML = '<p class="no-books">Unable to load dynamic books right now. Please try again.</p>';
        updateGradeBadge();
    }
}

// Display Books
function displayBooks(books) {
    const booksGrid = document.getElementById('booksGrid');
    if (!booksGrid) return;
    
    if (books.length === 0) {
        booksGrid.innerHTML = '<p class="no-books">No books found right now. Try another subject or search.</p>';
        return;
    }
    
    booksGrid.innerHTML = books.map(book => `
        <article class="book-card" data-book-id="${book.id}">
            <div class="book-cover">
                ${
                    book.thumbnail
                        ? `<img class="book-thumb" src="${book.thumbnail}" alt="${escapeHtml(book.title)} cover">`
                        : `<div class="book-icon">📚</div>`
                }
            </div>
            <div class="book-info">
                <h3>${book.title}</h3>
                <p class="book-description">${escapeHtml((book.description || 'No description available.').substring(0, 90))}${book.description && book.description.length > 90 ? '...' : ''}</p>
                <div class="book-meta">
                    <span class="book-subject ${book.subject}">${getSubjectIcon(book.subject)} ${getSubjectName(book.subject)}</span>
                    <span class="book-grade">${book.class ? `Class ${book.class}` : 'All Classes'}</span>
                </div>
                <div class="book-actions">
                    <button class="btn-read" onclick="readBook('${book.id}')" aria-label="Read ${book.title} online">
                        <i class="fas fa-book-open"></i> Read Online
                    </button>
                    <a class="btn-download-book" href="${book.fileUrl || '#'}" target="_blank" rel="noopener noreferrer" download>
                        <i class="fas fa-download"></i> Download PDF
                    </a>
                </div>
            </div>
        </article>
    `).join('');
}

// Get Subject Name
function getSubjectName(subject) {
    const subjects = {
        'mathematics': 'Mathematics',
        'english': 'English',
        'hindi': 'हिंदी',
        'evs': 'EVS',
        'science': 'Science',
        'social-science': 'Social Science',
        'physics': 'Physics',
        'chemistry': 'Chemistry',
        'biology': 'Biology',
        'accountancy': 'Accountancy',
        'business-studies': 'Business Studies',
        'economics': 'Economics',
        'history': 'History',
        'political-science': 'Political Science',
        'geography': 'Geography',
        'sociology': 'Sociology',
        'psychology': 'Psychology',
        'computer-science': 'Computer Science'
    };
    return subjects[subject] || subject;
}

function getSubjectIcon(subject) {
    const subjectIcons = {
        'mathematics': '<i class="fas fa-calculator subject-icon" aria-hidden="true"></i>',
        'english': '<i class="fas fa-spell-check subject-icon" aria-hidden="true"></i>',
        'hindi': '<i class="fas fa-language subject-icon" aria-hidden="true"></i>',
        'evs': '<i class="fas fa-leaf subject-icon" aria-hidden="true"></i>',
        'science': '<i class="fas fa-flask subject-icon" aria-hidden="true"></i>',
        'social-science': '<i class="fas fa-globe-asia subject-icon" aria-hidden="true"></i>',
        'computer-science': '<i class="fas fa-laptop-code subject-icon" aria-hidden="true"></i>'
    };
    return subjectIcons[subject] || '<i class="fas fa-book subject-icon" aria-hidden="true"></i>';
}

// Filter Books
function filterBooks() {
    const searchTerm = document.getElementById('searchBooks').value.toLowerCase();
    const subjectFilter = document.getElementById('subjectFilter').value;
    
    let filtered = [...currentBooks];
    
    if (searchTerm) {
        filtered = filtered.filter(book => 
            book.title.toLowerCase().includes(searchTerm) ||
            book.description.toLowerCase().includes(searchTerm)
        );
    }
    
    if (subjectFilter !== 'all') {
        filtered = filtered.filter(book => book.subject === subjectFilter);
    }
    
    displayBooks(filtered);
}

// Read Book
async function readBook(bookId) {
    const book = currentBooks.find(b => String(b.id) === String(bookId));
    if (!book) return;

    const externalUrl = getBookReadUrl(book);

    // External providers (Google Books, etc.) often block iframe embedding.
    // Open preview directly in a new tab for a reliable reading experience.
    if (externalUrl) {
        const popup = window.open(externalUrl, '_blank', 'noopener,noreferrer');
        if (popup) {
            return;
        }
        // Popup blocked: fall back to modal with explicit open link.
    }

    currentBook = book;
    
    const modal = document.getElementById('readingModal');
    const bookTitle = document.getElementById('bookTitle');
    const readingContent = document.getElementById('readingContent');
    
    if (bookTitle) bookTitle.textContent = book.title;
    
    if (readingContent) {
        readingContent.innerHTML = `
            <div class="book-content">
                <div class="book-header">
                    <h2>${book.title}</h2>
                    <p class="book-subject-info">${getSubjectName(book.subject)} ${book.grade ? `| Class ${book.grade}` : ''}</p>
                </div>
                <div class="book-body">
                    ${
                        externalUrl
                            ? `
                                <p>Direct preview was blocked by your browser popup settings.</p>
                                <p>
                                    <a class="btn-read" href="${externalUrl}" target="_blank" rel="noopener noreferrer">
                                        <i class="fas fa-external-link-alt"></i> Open Book
                                    </a>
                                </p>
                              `
                            : `<p class="no-books">Content not available</p>`
                    }
                </div>
            </div>
        `;
    }
    
    modal.style.display = 'block';
}

// Close Reading Modal
function closeReadingModal() {
    const modal = document.getElementById('readingModal');
    modal.style.display = 'none';
    currentBook = null;
}

// Export for global use
window.readBook = readBook;
window.closeReadingModal = closeReadingModal;

async function loadMaterials() {
    const grid = document.getElementById('materialsGrid');
    if (!grid) return;

    try {
        const materials = await API.materials.getMyMaterials('all');
        if (!materials || materials.length === 0) {
            grid.innerHTML = '<p class="no-books">No materials uploaded for your class yet.</p>';
            return;
        }

        const apiOrigin = typeof window.getApiServerOrigin === 'function'
            ? window.getApiServerOrigin()
            : 'http://localhost:5000';

        grid.innerHTML = materials.map((m) => {
            const pdfUrl = `${apiOrigin}${m.fileUrl}`;
            return `
                <article class="book-card">
                    <div class="book-cover">
                        <div class="book-icon"><i class="fas fa-file-pdf"></i></div>
                    </div>
                    <div class="book-info">
                        <h3>${escapeHtml(m.title || 'Untitled')}</h3>
                        <p class="book-description">${escapeHtml((m.description || 'Admin uploaded study material.').substring(0, 90))}${m.description && m.description.length > 90 ? '...' : ''}</p>
                        <div class="book-meta">
                            <span class="book-subject">${getSubjectIcon(m.subject)} ${getSubjectName(m.subject)}</span>
                            <span class="book-grade">Class ${m.grade}</span>
                        </div>
                        <div class="book-actions">
                            <a class="btn-read" href="${pdfUrl}" target="_blank" rel="noopener noreferrer">
                                <i class="fas fa-eye"></i> View PDF
                            </a>
                            <a class="btn-download-book" href="${pdfUrl}" download>
                                <i class="fas fa-download"></i> Download
                            </a>
                        </div>
                    </div>
                </article>
            `;
        }).join('');
    } catch (error) {
        console.error('Unable to load materials:', error);
        grid.innerHTML = '<p class="no-books">Unable to load materials right now.</p>';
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

function getBookReadUrl(book) {
    if (!book) return null;
    const direct = String(book.fileUrl || book.previewLink || '').trim();
    if (direct) {
        return direct.replace(/^http:\/\//i, 'https://');
    }
    const id = String(book.id || '').trim();
    if (!id) return null;
    // Fallback Google Books reader URL when previewLink is missing/empty.
    return `https://books.google.com/books?id=${encodeURIComponent(id)}`;
}