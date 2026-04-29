document.addEventListener('DOMContentLoaded', () => {
    const adminLoginForm = document.getElementById('adminLoginForm');
    const adminSignupForm = document.getElementById('adminSignupForm');

    if (adminLoginForm) {
        adminLoginForm.addEventListener('submit', handleAdminLogin);
    }
    if (adminSignupForm) {
        adminSignupForm.addEventListener('submit', handleAdminSignup);
    }

    checkAdminAuthPages();
});

function checkAdminAuthPages() {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const page = window.location.pathname;

    if (token && user.role === 'admin' && (page.includes('admin-login') || page.includes('admin-signup'))) {
        window.location.href = 'admin-dashboard.html';
    }
}

async function handleAdminLogin(event) {
    event.preventDefault();
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value.trim();

    try {
        const data = await API.auth.login({ email, password });
        if (!data?.token || data?.user?.role !== 'admin') {
            showToast('Only admin accounts can login here.', 'error');
            return;
        }
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
        showToast('Admin login successful', 'success');
        setTimeout(() => {
            window.location.href = 'admin-dashboard.html';
        }, 600);
    } catch (error) {
        showToast(error.message || 'Login failed', 'error');
    }
}

async function handleAdminSignup(event) {
    event.preventDefault();
    const fullName = document.getElementById('fullName').value.trim();
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value.trim();
    const confirmPassword = document.getElementById('confirmPassword').value.trim();

    if (password !== confirmPassword) {
        showToast('Passwords do not match', 'error');
        return;
    }

    try {
        await API.auth.register({
            fullName,
            email,
            password,
            grade: 1,
            role: 'admin'
        });
        showToast('Admin account created. Please login.', 'success');
        setTimeout(() => {
            window.location.href = 'admin-login.html';
        }, 700);
    } catch (error) {
        showToast(error.message || 'Signup failed', 'error');
    }
}
