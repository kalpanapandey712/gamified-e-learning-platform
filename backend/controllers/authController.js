// Authentication Controller

const User = require('../models/User');
const jwt = require('jsonwebtoken');
const { validationResult } = require('express-validator');
const nodemailer = require('nodemailer');
const { verifyFirebaseIdToken } = require('../config/firebaseAdmin');
const crypto = require('crypto');

const getEmailTransporter = () => {
    const emailUser = process.env.EMAIL_USER;
    const emailPass = process.env.EMAIL_PASS;

    const isMissingCreds = !emailUser || !emailPass;
    const isPlaceholderCreds =
        emailUser === 'your_email@gmail.com' ||
        emailPass === 'your_app_password';

    if (isMissingCreds || isPlaceholderCreds) {
        return null;
    }

    return nodemailer.createTransport({
        host: process.env.EMAIL_HOST || 'smtp.gmail.com',
        port: Number(process.env.EMAIL_PORT) || 587,
        secure: false,
        auth: {
            user: emailUser,
            pass: emailPass
        }
    });
};

// Generate JWT Token
const generateToken = (userId) => {
    return jwt.sign(
        { userId },
        process.env.JWT_SECRET || 'learnified_secret_key_2024',
        { expiresIn: '7d' }
    );
};

const hasValidationErrors = (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        res.status(400).json({ errors: errors.array() });
        return true;
    }
    return false;
};

// Register User
const register = async (req, res) => {
    try {
        if (hasValidationErrors(req, res)) return;
        
        const { fullName, email, password, grade, role } = req.body;
        
        // Check if user already exists
        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(400).json({ message: 'User already exists with this email' });
        }
        
        // Create new user
        const user = new User({
            fullName,
            email,
            password,
            grade: role === 'admin' ? 1 : grade,
            role: role === 'admin' ? 'admin' : 'student'
        });
        
        await user.save();
        
        // Generate token
        const token = generateToken(user._id);
        
        // Return user data (excluding password)
        const userData = user.toObject();
        delete userData.password;
        
        res.status(201).json({
            message: 'User registered successfully',
            token,
            user: userData
        });
    } catch (error) {
        console.error('Register error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// Login User
const login = async (req, res) => {
    try {
        const { email, password } = req.body;
        
        // Find user
        const user = await User.findOne({ email });
        if (!user) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }
        
        // Check password
        const isMatch = await user.comparePassword(password);
        if (!isMatch) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }
        
        // Generate token
        const token = generateToken(user._id);
        
        // Update last login
        user.stats.lastPlayed = new Date();
        await user.save();
        
        // Return user data
        const userData = user.toObject();
        delete userData.password;
        
        res.json({
            message: 'Login successful',
            token,
            user: userData
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// Get User Profile
const getProfile = async (req, res) => {
    try {
        const user = await User.findById(req.userId).select('-password');
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        
        res.json(user);
    } catch (error) {
        console.error('Get profile error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// Update User Profile
const updateProfile = async (req, res) => {
    try {
        const updates = ['fullName', 'grade', 'settings'];
        const updateData = {};
        
        updates.forEach(field => {
            if (req.body[field] !== undefined) {
                updateData[field] = req.body[field];
            }
        });
        
        const user = await User.findByIdAndUpdate(
            req.userId,
            updateData,
            { new: true, runValidators: true }
        ).select('-password');
        
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        
        res.json({ message: 'Profile updated successfully', user });
    } catch (error) {
        console.error('Update profile error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// Change Password
const changePassword = async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;
        
        const user = await User.findById(req.userId);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        
        // Check current password
        const isMatch = await user.comparePassword(currentPassword);
        if (!isMatch) {
            return res.status(401).json({ message: 'Current password is incorrect' });
        }
        
        // Update password
        user.password = newPassword;
        await user.save();
        
        res.json({ message: 'Password changed successfully' });
    } catch (error) {
        console.error('Change password error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// Forgot Password - Send OTP
const forgotPassword = async (req, res) => {
    try {
        if (hasValidationErrors(req, res)) return;

        const { email } = req.body;

        if (!email) {
            return res.status(400).json({ message: 'Email is required' });
        }

        const user = await User.findOne({ email: email.toLowerCase().trim() });
        if (!user) {
            return res.status(404).json({ message: 'No account found with this email' });
        }

        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        user.passwordResetOtp = otp;
        user.passwordResetOtpExpires = new Date(Date.now() + 10 * 60 * 1000);
        await user.save();

        const transporter = getEmailTransporter();
        const subject = 'Learnified Password Reset OTP';
        const html = `
            <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto;">
                <h2 style="color:#2d3436;">Reset Your Learnified Password</h2>
                <p>Your One-Time Password (OTP) is:</p>
                <div style="font-size: 28px; letter-spacing: 6px; font-weight: 700; color:#ff6b9d; margin: 16px 0;">${otp}</div>
                <p>This OTP is valid for 10 minutes.</p>
                <p>If you did not request this, please ignore this email.</p>
            </div>
        `;

        if (!transporter) {
            return res.status(500).json({
                message: 'Email service is not configured. Please contact support.'
            });
        }

        await transporter.sendMail({
            from: process.env.EMAIL_USER,
            to: user.email,
            subject,
            html
        });

        res.json({ message: 'OTP sent to your registered email address' });
    } catch (error) {
        console.error('Forgot password error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// Reset Password - Verify OTP
const resetPassword = async (req, res) => {
    try {
        if (hasValidationErrors(req, res)) return;

        const { email, otp, newPassword } = req.body;

        if (!email || !otp || !newPassword) {
            return res.status(400).json({ message: 'Email, OTP and new password are required' });
        }

        if (newPassword.length < 6) {
            return res.status(400).json({ message: 'Password must be at least 6 characters' });
        }

        const user = await User.findOne({ email: email.toLowerCase().trim() });
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        const isOtpInvalid = !user.passwordResetOtp || user.passwordResetOtp !== otp;
        const isOtpExpired = !user.passwordResetOtpExpires || user.passwordResetOtpExpires < new Date();
        if (isOtpInvalid || isOtpExpired) {
            return res.status(400).json({ message: 'Invalid or expired OTP' });
        }

        user.password = newPassword;
        user.passwordResetOtp = null;
        user.passwordResetOtpExpires = null;
        await user.save();

        res.json({ message: 'Password reset successful. Please login with your new password.' });
    } catch (error) {
        console.error('Reset password error:', error);
        res.status(500).json({ message: 'Server error', error: error.message });
    }
};

// Optional backend verification for Firebase phone auth
const verifyFirebaseToken = async (req, res) => {
    try {
        const tokenFromBody = req.body?.idToken;
        const authHeader = req.headers.authorization || '';
        const tokenFromHeader = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
        const idToken = tokenFromBody || tokenFromHeader;

        if (!idToken) {
            return res.status(400).json({ message: 'Firebase ID token is required' });
        }

        const decoded = await verifyFirebaseIdToken(idToken);
        return res.json({
            message: 'Firebase token verified',
            user: {
                uid: decoded.uid,
                phoneNumber: decoded.phone_number || null
            }
        });
    } catch (error) {
        return res.status(401).json({ message: error.message || 'Invalid Firebase token' });
    }
};

// Login/Register via Firebase phone auth, then issue Learnified JWT
const firebaseLogin = async (req, res) => {
    try {
        const tokenFromBody = req.body?.idToken;
        const authHeader = req.headers.authorization || '';
        const tokenFromHeader = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
        const idToken = tokenFromBody || tokenFromHeader;

        if (!idToken) {
            return res.status(400).json({ message: 'Firebase ID token is required' });
        }

        const decoded = await verifyFirebaseIdToken(idToken);
        const uid = decoded.uid;
        const phoneNumber = decoded.phone_number || null;

        // User model requires email/password; create a stable synthetic email per UID.
        const syntheticEmail = `${uid}@phone.learnified.local`;

        let user = await User.findOne({ email: syntheticEmail });
        if (!user) {
            user = new User({
                fullName: phoneNumber || 'Student',
                email: syntheticEmail,
                password: crypto.randomBytes(24).toString('hex'),
                grade: Number(req.body?.grade) || 1,
                role: 'student'
            });
            await user.save();
        }

        const token = generateToken(user._id);
        const userData = user.toObject();
        delete userData.password;

        return res.json({
            message: 'Firebase login successful',
            token,
            user: userData
        });
    } catch (error) {
        return res.status(401).json({ message: error.message || 'Invalid Firebase token' });
    }
};

// Get User Progress
const getProgress = async (req, res) => {
    try {
        const user = await User.findById(req.userId).select('progress stats badges recentActivities');
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        
        res.json({
            progress: user.progress,
            stats: user.stats,
            badges: user.badges,
            recentActivities: user.recentActivities
        });
    } catch (error) {
        console.error('Get progress error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// Update Progress
const updateProgress = async (req, res) => {
    try {
        const { subject, progress } = req.body;
        
        if (!['math', 'english', 'hindi', 'gk'].includes(subject)) {
            return res.status(400).json({ message: 'Invalid subject' });
        }
        
        const user = await User.findById(req.userId);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        
        user.progress[subject] = Math.min(progress, 100);
        await user.save();
        
        res.json({ message: 'Progress updated', progress: user.progress[subject] });
    } catch (error) {
        console.error('Update progress error:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

module.exports = {
    register,
    login,
    getProfile,
    updateProfile,
    changePassword,
    forgotPassword,
    resetPassword,
    verifyFirebaseToken,
    firebaseLogin,
    getProgress,
    updateProgress
};