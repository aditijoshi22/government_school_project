import { initializeApp } from 'firebase/app';
import { getAuth, signInWithCustomToken, signOut } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyB01PHtKdn97se2Rwe6OuEsF40ACosQSPU",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "shiksha-sahayak-15.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "shiksha-sahayak-15",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "shiksha-sahayak-15.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "145624832774",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:145624832774:web:ce955d26e48ec42f2a9c87",
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "G-2JLNNRJXJW"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

// Sign in with Firebase custom token helper
export async function authenticateWithFirebaseToken(customToken) {
  if (!customToken) return null;
  try {
    const userCredential = await signInWithCustomToken(auth, customToken);
    return userCredential.user;
  } catch (err) {
    console.warn('[Firebase Client Auth] signInWithCustomToken error:', err.message);
    return null;
  }
}

// Sign out helper
export async function firebaseSignOut() {
  try {
    await signOut(auth);
  } catch (err) {
    console.warn('[Firebase Client Auth] signOut error:', err.message);
  }
}

// Expose on window for backward-compatible checks in components
if (typeof window !== 'undefined') {
  window.firebase = {
    app,
    auth: () => auth,
    firestore: () => db,
    storage: () => storage
  };
}

export default app;

