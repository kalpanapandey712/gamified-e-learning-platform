// E-Book Controller

const Ebook = require('../models/Ebook');

const SUBJECT_QUERY = {
    math: 'mathematics',
    english: 'english grammar',
    hindi: 'hindi',
    gk: 'general knowledge',
    science: 'science'
};

// Get all e-books
const getAllBooks = async (req, res) => {
    try {
        const { subject = 'all', grade } = req.query;
        
        let query = { isActive: true };
        if (subject !== 'all') {
            query.subject = subject;
        }
        if (grade) {
            const gradeNumber = parseInt(grade, 10);
            if (!Number.isNaN(gradeNumber)) {
                query.grade = gradeNumber;
            }
        }
        
        const books = await Ebook.find(query).sort({ grade: 1, title: 1 });
        
        res.json(books);
    } catch (error) {
        console.error('Get all books error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// Get external books (Google Books API)
const getExternalBooks = async (req, res) => {
    try {
        const { subject = 'all', grade, q } = req.query;

        const gradeNumber = grade ? parseInt(grade, 10) : null;
        const safeGrade = Number.isNaN(gradeNumber) ? null : gradeNumber;

        const subjectText = subject !== 'all' ? (SUBJECT_QUERY[subject] || subject) : 'education';
        const gradeText = safeGrade ? `class ${safeGrade}` : '';
        const queryText = q ? String(q) : '';

        const search = [subjectText, gradeText, queryText].filter(Boolean).join(' ').trim();
        const url = new URL('https://www.googleapis.com/books/v1/volumes');
        url.searchParams.set('q', search || 'education');
        url.searchParams.set('maxResults', '20');
        url.searchParams.set('printType', 'books');
        url.searchParams.set('orderBy', 'relevance');
        // Only return books that have at least partial online preview
        // to avoid blank/unreadable results in frontend.
        url.searchParams.set('filter', 'partial');
        // keep payload smaller
        url.searchParams.set('fields', 'items(id,volumeInfo/title,volumeInfo/authors,volumeInfo/description,volumeInfo/previewLink,volumeInfo/infoLink,volumeInfo/imageLinks,accessInfo/pdf)');

        const resp = await fetch(url.toString());
        if (!resp.ok) {
            return res.status(502).json({ message: 'Books provider error' });
        }
        const payload = await resp.json();
        const items = Array.isArray(payload.items) ? payload.items : [];

        const books = items.map((item) => {
            const info = item.volumeInfo || {};
            const access = item.accessInfo || {};
            const image = info.imageLinks || {};
            const pdf = access.pdf || {};
            const preview = String(info.previewLink || info.infoLink || '').replace(/^http:\/\//i, 'https://');
            const thumb = String(image.thumbnail || image.smallThumbnail || '').replace(/^http:\/\//i, 'https://');
            const pdfLink = String(pdf.downloadLink || pdf.acsTokenLink || '').replace(/^http:\/\//i, 'https://');

            return {
                id: item.id,
                title: info.title || 'Untitled',
                authors: Array.isArray(info.authors) ? info.authors : [],
                description: info.description || '',
                subject,
                grade: safeGrade,
                previewLink: preview || null,
                thumbnail: thumb || null,
                pdfAvailable: Boolean(pdf.isAvailable),
                pdfLink: pdfLink || null
            };
        }).filter((book) => Boolean(book.previewLink));

        res.json(books);
    } catch (error) {
        console.error('Get external books error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// Get book by ID
const getBookById = async (req, res) => {
    try {
        const book = await Ebook.findById(req.params.id);
        
        if (!book) {
            return res.status(404).json({ message: 'Book not found' });
        }
        
        // Increment views
        await book.incrementViews();
        
        res.json(book);
    } catch (error) {
        console.error('Get book error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// Search books
const searchBooks = async (req, res) => {
    try {
        const { q } = req.query;
        
        if (!q) {
            return res.json([]);
        }
        
        const books = await Ebook.find({
            isActive: true,
            $or: [
                { title: { $regex: q, $options: 'i' } },
                { description: { $regex: q, $options: 'i' } },
                { subject: { $regex: q, $options: 'i' } }
            ]
        }).limit(20);
        
        res.json(books);
    } catch (error) {
        console.error('Search books error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// Get book content
const getBookContent = async (req, res) => {
    try {
        const book = await Ebook.findById(req.params.id);
        
        if (!book) {
            return res.status(404).json({ message: 'Book not found' });
        }
        
        res.json({
            title: book.title,
            content: book.content,
            pages: book.pages || 1
        });
    } catch (error) {
        console.error('Get book content error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// Download book
const downloadBook = async (req, res) => {
    try {
        const book = await Ebook.findById(req.params.id);
        
        if (!book) {
            return res.status(404).json({ message: 'Book not found' });
        }
        
        // Increment download count
        await book.incrementDownloads();
        
        // For demo, return a text version of the book
        const content = `
            Title: ${book.title}
            Author: ${book.author}
            Subject: ${book.subject}
            Grade: ${book.grade}
            
            ${book.content}
            
            Thank you for using Learnified!
        `;
        
        res.setHeader('Content-Type', 'text/plain');
        res.setHeader('Content-Disposition', `attachment; filename="${book.title.replace(/[^a-z0-9]/gi, '_')}.txt"`);
        res.send(content);
    } catch (error) {
        console.error('Download book error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// Mark book as read
const markAsRead = async (req, res) => {
    try {
        // This would typically update user progress
        // For now, just return success
        res.json({ message: 'Book marked as read' });
    } catch (error) {
        console.error('Mark as read error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// Get reading progress
const getReadingProgress = async (req, res) => {
    try {
        // This would typically get user's reading progress
        res.json({ progress: [] });
    } catch (error) {
        console.error('Get reading progress error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// Get recommended books
const getRecommendedBooks = async (req, res) => {
    try {
        const user = req.user;
        const grade = user?.grade || 5;
        
        const books = await Ebook.getRecommended(grade);
        res.json(books);
    } catch (error) {
        console.error('Get recommended books error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// Dynamic catalog books (Class 1-12) with filters
const getCatalogBooks = async (req, res) => {
    try {
        const classValue = String(req.query.class || 'all').toLowerCase();
        const subject = String(req.query.subject || 'all').toLowerCase();
        const stream = String(req.query.stream || 'all').toLowerCase();
        const q = String(req.query.q || '').trim();

        const terms = [];
        if (q) terms.push(q);
        if (subject !== 'all') terms.push(subject.replace(/-/g, ' '));
        if (classValue !== 'all') terms.push(`class ${classValue}`);
        if (stream !== 'all') terms.push(stream);
        terms.push('ncert');
        terms.push('education');

        const url = new URL('https://www.googleapis.com/books/v1/volumes');
        url.searchParams.set('q', terms.join(' ').trim());
        url.searchParams.set('maxResults', '20');
        url.searchParams.set('printType', 'books');
        url.searchParams.set('orderBy', 'relevance');
        url.searchParams.set('filter', 'partial');
        url.searchParams.set('fields', 'items(id,volumeInfo/title,volumeInfo/authors,volumeInfo/description,volumeInfo/previewLink,volumeInfo/infoLink,volumeInfo/imageLinks,accessInfo/pdf)');

        const resp = await fetch(url.toString());
        if (!resp.ok) {
            return res.status(502).json({ success: false, message: 'Books provider error' });
        }
        const payload = await resp.json();
        const items = Array.isArray(payload.items) ? payload.items : [];

        const books = items.map((item) => {
            const info = item.volumeInfo || {};
            const access = item.accessInfo || {};
            const image = info.imageLinks || {};
            const pdf = access.pdf || {};
            const preview = String(info.previewLink || info.infoLink || '').replace(/^http:\/\//i, 'https://');
            const thumb = String(image.thumbnail || image.smallThumbnail || '').replace(/^http:\/\//i, 'https://');
            const pdfLink = String(pdf.downloadLink || pdf.acsTokenLink || '').replace(/^http:\/\//i, 'https://');

            return {
                id: item.id,
                title: info.title || 'Untitled',
                class: classValue === 'all' ? '' : classValue,
                subject: subject === 'all' ? 'english' : subject,
                stream: stream === 'all' ? '' : stream,
                thumbnail: thumb || null,
                fileUrl: pdfLink || preview || null,
                description: info.description || '',
                previewLink: preview || null
            };
        }).filter((book) => Boolean(book.fileUrl));

        res.json({
            success: true,
            total: books.length,
            books
        });
    } catch (error) {
        console.error('Get catalog books error:', error);
        res.status(500).json({ success: false, message: 'Unable to load catalog books' });
    }
};

module.exports = {
    getAllBooks,
    getExternalBooks,
    getBookById,
    searchBooks,
    getBookContent,
    downloadBook,
    markAsRead,
    getReadingProgress,
    getRecommendedBooks,
    getCatalogBooks
};