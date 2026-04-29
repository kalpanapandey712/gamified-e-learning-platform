import { auth } from './firebaseConfig.js';
import {
    RecaptchaVerifier,
    signInWithPhoneNumber
} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';

let confirmationResultRef = null;
let recaptchaVerifierRef = null;

function setStatus(message, type = 'info') {
    const statusEl = document.getElementById('otpStatus');
    if (!statusEl) return;
    statusEl.className = `otp-status ${type}`;
    statusEl.textContent = message;
}

function setLoading(button, isLoading, loadingText) {
    if (!button) return;
    const label = button.querySelector('.btn-label');
    const spinner = button.querySelector('.btn-spinner');
    if (isLoading) {
        button.disabled = true;
        if (label) label.textContent = loadingText;
        if (spinner) spinner.style.display = 'inline-block';
    } else {
        button.disabled = false;
        if (spinner) spinner.style.display = 'none';
        if (button.id === 'sendOtpBtn' && label) label.textContent = 'Send OTP';
        if (button.id === 'verifyOtpBtn' && label) label.textContent = 'Verify OTP';
    }
}

function formatFirebaseError(errorCode) {
    const map = {
        'auth/invalid-phone-number': 'Invalid phone number. Use +91XXXXXXXXXX format.',
        'auth/missing-phone-number': 'Please enter your phone number.',
        'auth/too-many-requests': 'Too many requests. Please try again later.',
        'auth/invalid-verification-code': 'Wrong OTP. Please enter the correct code.',
        'auth/code-expired': 'OTP expired. Please request a new OTP.',
        'auth/session-expired': 'OTP session expired. Please request OTP again.'
    };
    return map[errorCode] || 'Something went wrong. Please try again.';
}

function isValidIndianNumber(phone) {
    return /^\+91\d{10}$/.test(phone);
}

function getRedirectTarget() {
    return window.location.pathname.includes('signup.html')
        ? 'dashboard.html'
        : 'dashboard.html';
}

function ensureRecaptcha() {
    if (recaptchaVerifierRef) return recaptchaVerifierRef;
    recaptchaVerifierRef = new RecaptchaVerifier(auth, 'recaptcha-container', {
        size: 'invisible'
    });
    return recaptchaVerifierRef;
}

async function handleSendOtp() {
    const sendBtn = document.getElementById('sendOtpBtn');
    const phoneInput = document.getElementById('phoneNumber');
    const otpInput = document.getElementById('otpCode');
    const verifyBtn = document.getElementById('verifyOtpBtn');

    if (!phoneInput || !otpInput || !verifyBtn) return;

    const phone = phoneInput.value.trim();
    if (!isValidIndianNumber(phone)) {
        setStatus('Enter valid number in +91XXXXXXXXXX format.', 'error');
        return;
    }

    try {
        setLoading(sendBtn, true, 'Sending...');
        setStatus('Sending OTP...', 'info');
        const recaptchaVerifier = ensureRecaptcha();
        confirmationResultRef = await signInWithPhoneNumber(auth, phone, recaptchaVerifier);
        otpInput.disabled = false;
        verifyBtn.disabled = false;
        setStatus('OTP sent successfully. Please check your SMS.', 'success');
    } catch (error) {
        setStatus(formatFirebaseError(error.code), 'error');
    } finally {
        setLoading(sendBtn, false);
    }
}

async function handleVerifyOtp() {
    const verifyBtn = document.getElementById('verifyOtpBtn');
    const otpInput = document.getElementById('otpCode');

    if (!otpInput) return;
    const otp = otpInput.value.trim();

    if (!confirmationResultRef) {
        setStatus('Please send OTP first.', 'error');
        return;
    }
    if (!/^\d{6}$/.test(otp)) {
        setStatus('Enter a valid 6-digit OTP.', 'error');
        return;
    }

    try {
        setLoading(verifyBtn, true, 'Verifying...');
        setStatus('Verifying OTP...', 'info');
        const userCredential = await confirmationResultRef.confirm(otp);
        const idToken = await userCredential.user.getIdToken();

        localStorage.setItem('firebaseIdToken', idToken);
        localStorage.setItem(
            'phoneUser',
            JSON.stringify({
                uid: userCredential.user.uid,
                phoneNumber: userCredential.user.phoneNumber
            })
        );

        // Exchange Firebase token for Learnified JWT session (required for dashboard stats/materials/chatbot APIs)
        try {
            const apiBase = (window.API_BASE_URL || 'http://localhost:5000/api').replace(/\/$/, '');
            const resp = await fetch(`${apiBase}/auth/firebase-login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ idToken })
            });
            const data = await resp.json();
            if (resp.ok && data?.token) {
                localStorage.setItem('token', data.token);
                localStorage.setItem('user', JSON.stringify(data.user || { role: 'student' }));
            }
        } catch (e) {
            // Best-effort: user still stays signed in with Firebase, but backend APIs may be limited without JWT.
        }

        setStatus('OTP verified successfully! Redirecting...', 'success');
        setTimeout(() => {
            window.location.href = getRedirectTarget();
        }, 1000);
    } catch (error) {
        setStatus(formatFirebaseError(error.code), 'error');
    } finally {
        setLoading(verifyBtn, false);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const sendBtn = document.getElementById('sendOtpBtn');
    const verifyBtn = document.getElementById('verifyOtpBtn');
    if (!sendBtn || !verifyBtn) return;

    sendBtn.addEventListener('click', handleSendOtp);
    verifyBtn.addEventListener('click', handleVerifyOtp);
});
