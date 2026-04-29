// Notes Controller

const Note = require('../models/Note');

const saveNote = async (req, res) => {
    try {
        const content = String(req.body.content || '').trim();
        if (!content) {
            return res.status(400).json({ message: 'Note content is required' });
        }

        const note = new Note({
            userId: req.userId,
            content
        });

        await note.save();
        return res.status(201).json({ message: 'Note saved successfully', note });
    } catch (error) {
        console.error('Save note error:', error);
        return res.status(500).json({ message: 'Server error' });
    }
};

const getNotes = async (req, res) => {
    try {
        const notes = await Note.find({ userId: req.userId })
            .sort({ date: -1 })
            .select('content date');

        return res.json(notes);
    } catch (error) {
        console.error('Get notes error:', error);
        return res.status(500).json({ message: 'Server error' });
    }
};

module.exports = {
    saveNote,
    getNotes
};
