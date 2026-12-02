import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { initializeApp, cert, getApps, applicationDefault } from 'firebase-admin/app';
import { getFirestore as getAdminFirestore } from 'firebase-admin/firestore';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import { getStorage as getAdminStorage } from 'firebase-admin/storage';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let firebaseApp = null;
let firestore = null;
let firebaseAuth = null;
let firebaseStorage = null;
let firebaseStatus = {
  initialized: false,
  projectId: null,
  error: null
};

export function initFirebase() {
  if (firebaseApp) {
    return { app: firebaseApp, db: firestore, auth: firebaseAuth, storage: firebaseStorage, status: firebaseStatus };
  }

  try {
    let credential = null;
    let projectId = null;

    // 1. Check for serviceAccountKey.json in the server directory
    const keyCandidates = [
      path.join(__dirname, 'serviceAccountKey.json'),
      path.join(__dirname, 'serviceAccountKey.json.json')
    ];
    for (const keyPath of keyCandidates) {
      if (!credential && fs.existsSync(keyPath)) {
        try {
          const fileContent = fs.readFileSync(keyPath, 'utf8');
          const parsedKey = JSON.parse(fileContent);
          credential = cert(parsedKey);
          projectId = parsedKey.project_id;
          break;
        } catch (keyErr) {
          console.warn('⚠️ Error reading serviceAccountKey file:', keyErr.message);
        }
      }
    }

    // 2. Check for environment variable path or JSON string
    if (!credential && process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
      try {
        const envKey = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
        const parsed = envKey.trim().startsWith('{') ? JSON.parse(envKey) : JSON.parse(fs.readFileSync(envKey, 'utf8'));
        credential = cert(parsed);
        projectId = parsed.project_id;
      } catch (envErr) {
        console.warn('⚠️ Error parsing FIREBASE_SERVICE_ACCOUNT_KEY:', envErr.message);
      }
    }

    // 3. Check individual FIREBASE_* env variables
    if (!credential && process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY) {
      try {
        credential = cert({
          projectId: process.env.FIREBASE_PROJECT_ID,
          clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
          privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n')
        });
        projectId = process.env.FIREBASE_PROJECT_ID;
      } catch (fieldErr) {
        console.warn('⚠️ Error constructing Firebase credential from env variables:', fieldErr.message);
      }
    }

    // 4. Check for standard Google Application Credentials
    if (!credential && process.env.GOOGLE_APPLICATION_CREDENTIALS) {
      try {
        credential = applicationDefault();
        projectId = process.env.FIREBASE_PROJECT_ID || 'default-gcp-project';
      } catch (appDefErr) {
        console.warn('⚠️ Error loading applicationDefault credentials:', appDefErr.message);
      }
    }

    if (credential) {
      const existingApps = getApps();
      firebaseApp = existingApps.length > 0
        ? existingApps[0]
        : initializeApp({
            credential,
            storageBucket: process.env.FIREBASE_STORAGE_BUCKET || `${projectId}.appspot.com`
          });

      firestore = getAdminFirestore(firebaseApp);
      firebaseAuth = getAdminAuth(firebaseApp);
      firebaseStorage = getAdminStorage(firebaseApp);

      firebaseStatus = {
        initialized: true,
        projectId: projectId || 'connected',
        error: null
      };

      console.log(`🔥 [Firebase] Admin SDK initialized successfully for project: "${firebaseStatus.projectId}"`);
    } else {
      firebaseStatus = {
        initialized: false,
        projectId: null,
        error: 'No valid Firebase credentials found'
      };
      console.log('ℹ️ [Firebase] No credentials found. Running in hybrid SQLite mode.');
      console.log('   👉 To connect live Firebase: place "serviceAccountKey.json" in "server/" directory.');
    }
  } catch (error) {
    firebaseStatus = {
      initialized: false,
      projectId: null,
      error: error.message
    };
    console.error('❌ [Firebase] Initialization error:', error.message);
  }

  return {
    app: firebaseApp,
    db: firestore,
    auth: firebaseAuth,
    storage: firebaseStorage,
    status: firebaseStatus
  };
}

// Initial attempt on import
initFirebase();

export const isFirebaseReady = () => firebaseStatus.initialized;
export const getFirestore = () => firestore;
export const getFirebaseAuth = () => firebaseAuth;
export const getFirebaseStorage = () => firebaseStorage;
export const getFirebaseStatus = () => ({ ...firebaseStatus });
export default {
  initFirebase,
  isFirebaseReady,
  getFirestore,
  getFirebaseAuth,
  getFirebaseStorage,
  getFirebaseStatus
};
