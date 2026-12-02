import db, { initDatabase } from './db.js';
import { initFirebase, getFirestore, isFirebaseReady } from './firebase.js';
import { syncRecordToFirestore } from './services/firebaseSync.js';
import { GOVERNMENT_NOTICES } from './data/governmentNotices.js';

async function updateNoticesOnly() {
  initDatabase();
  initFirebase();

  console.log('📢 Updating notices table with curated Government School notices (SQLite + Firestore)...');

  db.prepare(`DELETE FROM notices`).run();
  try {
    db.prepare(`DELETE FROM sqlite_sequence WHERE name = 'notices'`).run();
  } catch (e) {
    // ignore if sequence not created
  }

  const insertNotice = db.prepare(`
    INSERT INTO notices (title, content, title_en, title_mr, title_hi, content_en, content_mr, content_hi, category, attachment_url, section_id, class_number, is_important, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const inserted = [];
  for (const n of GOVERNMENT_NOTICES) {
    const res = insertNotice.run(
      n.title_en,
      n.content_en,
      n.title_en,
      n.title_mr,
      n.title_hi,
      n.content_en,
      n.content_mr,
      n.content_hi,
      n.category,
      n.attachment_url,
      n.section_id,
      n.class_number,
      n.is_important,
      n.created_at
    );
    const row = db.prepare(`SELECT * FROM notices WHERE id = ?`).get(res.lastInsertRowid);
    inserted.push(row);
  }

  console.log(`✅ Inserted ${inserted.length} government school notices into SQLite.`);

  if (isFirebaseReady()) {
    try {
      const firestore = getFirestore();
      if (firestore) {
        // Remove stale docs in Firestore 'notices' collection beyond our fresh IDs
        const existingSnap = await firestore.collection('notices').get();
        const validIds = new Set(inserted.map(r => String(r.id)));
        for (const doc of existingSnap.docs) {
          if (!validIds.has(doc.id)) {
            await doc.ref.delete();
          }
        }
        for (const row of inserted) {
          await syncRecordToFirestore('notices', row.id, { ...row, _syncedAt: new Date().toISOString() });
        }
        console.log(`🔥 Synced all ${inserted.length} notices to Cloud Firestore.`);
      }
    } catch (fbErr) {
      console.warn('⚠️ Could not sync notices to Cloud Firestore (offline or unreachable):', fbErr.message);
    }
  } else {
    console.log('ℹ️ Firebase not initialized; skipped Firestore sync.');
  }
}

updateNoticesOnly()
  .then(() => {
    console.log('🎉 Notices update completed successfully!');
    process.exit(0);
  })
  .catch(err => {
    console.error('❌ Failed to update notices:', err);
    process.exit(1);
  });
