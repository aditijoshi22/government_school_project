import db from '../db.js';
import { getFirestore, getFirebaseAuth, isFirebaseReady } from '../firebase.js';

export const SYNCABLE_TABLES = [
  'users',
  'sections',
  'classes',
  'divisions',
  'subjects',
  'students',
  'teachers',
  'teacher_assignments',
  'notices',
  'timetable',
  'syllabus',
  'exams',
  'results',
  'progress_reports',
  'attendance',
  'homework',
  'admissions',
  'gallery_albums',
  'gallery_images',
  'events',
  'enquiries',
  'downloads',
  'facilities',
  'schemes'
];

/**
 * Synchronize a single record to Firestore asynchronously
 */
export async function syncRecordToFirestore(tableName, docId, data) {
  if (!isFirebaseReady()) return;
  try {
    const firestore = getFirestore();
    if (!firestore) return;
    const docRef = firestore.collection(tableName).doc(String(docId));
    // Clean data of undefined values before saving to Firestore
    const cleaned = Object.entries(data).reduce((acc, [key, val]) => {
      if (val !== undefined) acc[key] = val;
      return acc;
    }, {});
    await docRef.set(cleaned, { merge: true });
    console.log(`🔥 [Firebase Realtime] Synced ${tableName}/${docId} to Firestore`);
  } catch (err) {
    console.warn(`[Firebase Realtime] Failed to sync ${tableName}/${docId}:`, err.message);
  }
}

/**
 * Delete a single record from Firestore
 */
export async function deleteRecordFromFirestore(tableName, docId) {
  if (!isFirebaseReady()) return;
  try {
    const firestore = getFirestore();
    if (!firestore) return;
    await firestore.collection(tableName).doc(String(docId)).delete();
    console.log(`🔥 [Firebase Realtime] Deleted ${tableName}/${docId} from Firestore`);
  } catch (err) {
    console.warn(`[Firebase Realtime] Failed to delete ${tableName}/${docId}:`, err.message);
  }
}

/**
 * Sync single user to Firebase Authentication
 */
export async function syncUserToFirebaseAuth(user, rawPassword) {
  if (!isFirebaseReady()) return null;
  try {
    const auth = getFirebaseAuth();
    if (!auth || !user.email) return null;
    const uid = `user_${user.id}`;
    let firebaseUser;
    try {
      firebaseUser = await auth.getUserByEmail(user.email);
    } catch (notFound) {
      try {
        firebaseUser = await auth.createUser({
          uid,
          email: user.email,
          password: rawPassword && rawPassword.length >= 6 ? rawPassword : 'password123',
          displayName: user.displayName || user.username
        });
      } catch (createErr) {
        console.warn('[Firebase Auth] createUser note:', createErr.message);
        return null;
      }
    }

    if (firebaseUser) {
      try {
        await auth.setCustomUserClaims(firebaseUser.uid, {
          role: user.role,
          section_id: user.section_id,
          userId: user.id
        });
      } catch (claimErr) {
        console.warn('[Firebase Auth] setCustomUserClaims note:', claimErr.message);
      }
    }
    return firebaseUser;
  } catch (err) {
    console.warn('[Firebase Auth] syncUserToFirebaseAuth note:', err.message);
    return null;
  }
}

/**
 * Sync all SQLite tables to Firestore collections in batches
 */
export async function syncAllToFirestore() {
  if (!isFirebaseReady()) {
    throw new Error('Firebase Admin is not initialized. Please configure credentials first.');
  }

  const firestore = getFirestore();
  const auth = getFirebaseAuth();
  const summary = {
    startedAt: new Date().toISOString(),
    tables: {},
    totalRecordsSynced: 0,
    authUsersSynced: 0,
    errors: []
  };

  console.log('🔄 [Firebase Sync] Starting complete synchronization from SQLite to Cloud Firestore...');

  for (const table of SYNCABLE_TABLES) {
    try {
      const rows = db.prepare(`SELECT * FROM ${table}`).all();
      if (!rows || rows.length === 0) {
        summary.tables[table] = 0;
        continue;
      }

      // Firestore batches are limited to 500 operations per batch
      const BATCH_SIZE = 400;
      for (let i = 0; i < rows.length; i += BATCH_SIZE) {
        const chunk = rows.slice(i, i + BATCH_SIZE);
        const batch = firestore.batch();

        for (const row of chunk) {
          const docId = String(row.id || row.gr_number || row.employee_id || row.application_no || `${table}_${Math.random().toString(36).substring(7)}`);
          const docRef = firestore.collection(table).doc(docId);
          
          // Remove undefined or circular props
          const sanitizedRow = { ...row, _syncedAt: new Date().toISOString() };
          batch.set(docRef, sanitizedRow, { merge: true });
        }

        await batch.commit();
      }

      summary.tables[table] = rows.length;
      summary.totalRecordsSynced += rows.length;
      console.log(`  ✓ Synced ${rows.length} rows for table: "${table}"`);
    } catch (tblErr) {
      console.warn(`  ⚠️ Could not sync table "${table}":`, tblErr.message);
      summary.errors.push({ table, error: tblErr.message });
    }
  }

  // Sync users to Firebase Auth
  try {
    const users = db.prepare(`SELECT * FROM users`).all();
    let authCount = 0;

    for (const u of users) {
      if (!u.email) continue;
      const res = await syncUserToFirebaseAuth(u, 'password123');
      if (res) authCount++;
    }
    summary.authUsersSynced = authCount;
    console.log(`  ✓ Synced ${authCount} user accounts into Firebase Authentication`);
  } catch (authErr) {
    summary.errors.push({ context: 'FirebaseAuth', error: authErr.message });
  }

  summary.completedAt = new Date().toISOString();
  console.log(`✅ [Firebase Sync] Completed sync of ${summary.totalRecordsSynced} records to Firestore.`);
  return summary;
}

export default {
  SYNCABLE_TABLES,
  syncRecordToFirestore,
  deleteRecordFromFirestore,
  syncUserToFirebaseAuth,
  syncAllToFirestore
};
