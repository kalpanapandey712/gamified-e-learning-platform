// Authentication JavaScript

// DOM Elements
document.addEventListener('DOMContentLoaded', function() {
    // Handle Login Form
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }
    
    // Handle Signup Form
    const signupForm = document.getElementById('signupForm');
    if (signupForm) {
        signupForm.addEventListener('submit', handleSignup);
    }

    const forgotPasswordLink = document.getElementById('forgotPasswordLink');
    if (forgotPasswordLink) {
        forgotPasswordLink.addEventListener('click', async function(event) {
            event.preventDefault();
            await startForgotPasswordFlow();
        });
    }
    
    // Check if user is already logged in
    checkAuthAndRedirect();

    // Signup role switch (student/admin) on signup page
    setupSignupRoleSwitch();
});

// Re-check on BFCache restore so back button can't reopen protected pages
window.addEventListener('pageshow', function (event) {
    if (event.persisted) {
        checkAuthAndRedirect();
    }
});

function setupSignupRoleSwitch() {
    const studentBtn = document.getElementById('roleStudentBtn');
    const adminBtn = document.getElementById('roleAdminBtn');
    const roleHint = document.getElementById('roleHint');
    const gradeSelect = document.getElementById('grade');
    if (!studentBtn || !adminBtn) return;

    const setRole = (role) => {
        localStorage.setItem('signupRole', role);
        studentBtn.classList.toggle('active', role === 'student');
        adminBtn.classList.toggle('active', role === 'admin');
        if (gradeSelect) {
            gradeSelect.disabled = role === 'admin';
        }
        if (roleHint) {
            roleHint.textContent =
                role === 'admin'
                    ? 'Signing up as an admin will take you to the admin login after registration.'
                    : 'Signing up as a student will take you to the student login after registration.';
        }
    };

    // default
    const existing = localStorage.getItem('signupRole');
    setRole(existing === 'admin' ? 'admin' : 'student');

    studentBtn.addEventListener('click', () => setRole('student'));
    adminBtn.addEventListener('click', () => setRole('admin'));
}

// Handle Login
async function handleLogin(event) {
    event.preventDefault();
    
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    const rememberMe = document.getElementById('rememberMe')?.checked || false;
    const currentPage = window.location.pathname;
    
    // Validate inputs
    if (!email || !password) {
        showToast('Please fill in all fields', 'error');
        return;
    }
    
    // Show loading state
    const submitBtn = event.target.querySelector('button[type="submit"]');
    const originalText = submitBtn.innerHTML;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Logging in...';
    submitBtn.disabled = true;
    
    try {
        const data = await API.auth.login({ email, password });

        if (data && data.token) {
            const role = data.user?.role;

            // Enforce separate login routes for clarity
            if (currentPage.includes('login.html') && role === 'admin') {
                showToast('This is the Student login. Please use the Admin login page.', 'error');
                setTimeout(() => {
                    window.location.href = 'admin-login.html';
                }, 900);
                return;
            }

            // Store token and user data
            localStorage.setItem('token', data.token);
            localStorage.setItem('user', JSON.stringify(data.user));
            
            if (rememberMe) {
                localStorage.setItem('rememberMe', 'true');
            }
            
            showToast('Login successful! Redirecting...', 'success');
            
            setTimeout(() => {
                const intended = sessionStorage.getItem('postLoginRedirect');
                sessionStorage.removeItem('postLoginRedirect');
                if (role === 'admin') {
                    window.location.href = 'admin-dashboard.html';
                } else {
                    window.location.href = intended || 'dashboard.html';
                }
            }, 1500);
        } else {
            showToast('Login failed. Please try again.', 'error');
        }
    } catch (error) {
        console.error('Login error:', error);
        showToast(error.message || 'Network error. Please check your connection.', 'error');
    } finally {
        submitBtn.innerHTML = originalText;
        submitBtn.disabled = false;
    }
}

// Handle Signup
async function handleSignup(event) {
    event.preventDefault();
    
    const fullName = document.getElementById('fullName').value;
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    const confirmPassword = document.getElementById('confirmPassword').value;
    const grade = document.getElementById('grade').value;
    const agreeTerms = document.getElementById('agreeTerms')?.checked || false;
    const selectedRole = (localStorage.getItem('signupRole') || 'student') === 'admin' ? 'admin' : 'student';
    
    // Validate inputs
    if (!fullName || !email || !password || !confirmPassword || (selectedRole === 'student' && !grade)) {
        showToast('Please fill in all fields', 'error');
        return;
    }
    
    if (password !== confirmPassword) {
        showToast('Passwords do not match', 'error');
        return;
    }
    
    if (password.length < 6) {
        showToast('Password must be at least 6 characters', 'error');
        return;
    }
    
    if (!agreeTerms) {
        showToast('Please agree to the Terms & Conditions', 'error');
        return;
    }
    
    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        showToast('Please enter a valid email address', 'error');
        return;
    }
    
    // Show loading state
    const submitBtn = event.target.querySelector('button[type="submit"]');
    const originalText = submitBtn.innerHTML;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Creating account...';
    submitBtn.disabled = true;
    
    try {
        await API.auth.register({
            fullName,
            email,
            password,
            grade: selectedRole === 'admin' ? 1 : parseInt(grade, 10),
            role: selectedRole
        });

        showToast('Account created successfully! Please login.', 'success');
        
        setTimeout(() => {
            window.location.href = selectedRole === 'admin' ? 'admin-login.html' : 'login.html';
        }, 1500);
    } catch (error) {
        console.error('Signup error:', error);
        showToast(error.message || 'Network error. Please check your connection.', 'error');
    } finally {
        submitBtn.innerHTML = originalText;
        submitBtn.disabled = false;
    }
}

// Check Auth and Redirect
function checkAuthAndRedirect() {
    const token = localStorage.getItem('token') || localStorage.getItem('firebaseIdToken');
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const phoneUser = JSON.parse(localStorage.getItem('phoneUser') || '{}');
    const currentPage = window.location.pathname;
    
    // If user is logged in and trying to access login/signup pages, redirect to dashboard
    if (token && (currentPage.includes('login.html') || currentPage.includes('signup.html'))) {
        window.location.href = user.role === 'admin' ? 'admin-dashboard.html' : 'dashboard.html';
    }

    // If admin visits student login directly, route to admin login for clarity
    if (!token && currentPage.includes('login.html')) {
        const roleHint = new URLSearchParams(window.location.search).get('role');
        if (roleHint === 'admin') {
            window.location.href = 'admin-login.html';
        }
    }

    // If admin is logged in and trying to access student-only pages, send to admin dashboard
    if (token && user.role === 'admin' && (currentPage.includes('dashboard.html') ||
        currentPage.includes('games.html') ||
        currentPage.includes('ebooks.html') ||
        currentPage.includes('dictionary.html'))) {
        window.location.href = 'admin-dashboard.html';
    }
    
    // If user is not logged in and trying to access protected pages, redirect to login
    if (!token && (currentPage.includes('dashboard.html') || 
                   currentPage.includes('games.html') || 
                   currentPage.includes('ebooks.html') || 
                   currentPage.includes('dictionary.html'))) {
        try {
            const file = currentPage.split('/').pop() || 'dashboard.html';
            sessionStorage.setItem('postLoginRedirect', file);
        } catch {}
        window.location.href = 'role-select.html';
    }

    // If user is logged-in via Firebase phone auth but doesn't have app user profile,
    // keep them on student pages (no hard redirect loops).
    if (token && !user?.role && phoneUser?.uid) {
        // Minimal client-side identity so UI (chatbot gating, welcome name) can render.
        localStorage.setItem(
            'user',
            JSON.stringify({
                fullName: phoneUser.phoneNumber || 'Student',
                role: 'student'
            })
        );
    }
}

// Toggle Password Visibility
function togglePassword() {
    const passwordInput = document.getElementById('password');
    const toggleIcon = document.querySelector('.toggle-password');
    
    if (passwordInput.type === 'password') {
        passwordInput.type = 'text';
        toggleIcon.classList.remove('fa-eye');
        toggleIcon.classList.add('fa-eye-slash');
    } else {
        passwordInput.type = 'password';
        toggleIcon.classList.remove('fa-eye-slash');
        toggleIcon.classList.add('fa-eye');
    }
}

// Forgot Password
async function forgotPassword(email) {
    if (!email) {
        showToast('Please enter your email address', 'error');
        return;
    }
    
    try {
        await API.auth.forgotPassword(email);

        showToast('Password reset link sent to your email!', 'success');
    } catch (error) {
        console.error('Forgot password error:', error);
        showToast(error.message || 'Network error. Please try again.', 'error');
    }
}

async function startForgotPasswordFlow() {
    const email = prompt('Enter your registered email address:');
    if (!email) return;

    try {
        const response = await API.auth.forgotPassword(email.trim());
        showToast(response.message || 'OTP sent to your email', 'success');
    } catch (error) {
        showToast(error.message || 'Unable to send OTP', 'error');
        return;
    }

    const otp = prompt('Enter the 6-digit OTP from your email:');
    if (!otp) return;

    const newPassword = prompt('Enter your new password (min 6 characters):');
    if (!newPassword) return;

    try {
        await API.auth.resetPassword(email.trim(), otp.trim(), newPassword);
        showToast('Password reset successful! Please login.', 'success');
    } catch (error) {
        showToast(error.message || 'Failed to reset password', 'error');
    }
}

// Social Login (Google)
function loginWithGoogle() {
    // Redirect to Google OAuth
    window.location.href = '/api/auth/google';
}

// Social Login (Facebook)
function loginWithFacebook() {
    // Redirect to Facebook OAuth
    window.location.href = '/api/auth/facebook';
}

// Export functions for global use
window.togglePassword = togglePassword;
window.loginWithGoogle = loginWithGoogle;
window.loginWithFacebook = loginWithFacebook;
window.forgotPassword = forgotPassword;