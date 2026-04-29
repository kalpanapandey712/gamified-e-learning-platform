const admin = require('firebase-admin');

let firebaseApp = null;

const getFirebaseApp = () => {
    if (firebaseApp) return firebaseApp;

    const rawConfig = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    if (!rawConfig) return null;

    try {
        const serviceAccount = JSON.parse(rawConfig);
        firebaseApp = admin.initializeApp({
            credential: admin.credential.cert(serviceAccount)
        });
        return firebaseApp;
    } catch (error) {
        console.error('Firebase Admin init error:', error.message);
        return null;
    }
};

const verifyFirebaseIdToken = async (idToken) => {
    const app = getFirebaseApp();
    if (!app) {
        throw new Error('Firebase Admin is not configured');
    }
    return admin.auth(app).verifyIdToken(idToken);
};

module.exports = {
    verifyFirebaseIdToken
};
