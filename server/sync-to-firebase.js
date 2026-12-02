import { initFirebase, isFirebaseReady } from './firebase.js';
import { syncAllToFirestore } from './services/firebaseSync.js';

async function main() {
  console.log('🚀 Starting Firebase Data Migration & Sync Tool...');
  initFirebase();

  if (!isFirebaseReady()) {
    console.error('\n❌ Firebase is not connected.');
    console.error('To connect your database to Firebase:');
    console.error('1. Download your service account private key JSON from:');
    console.error('   Firebase Console -> Project Settings -> Service Accounts -> "Generate new private key"');
    console.error('2. Rename the downloaded file to "serviceAccountKey.json" and place it in the "server" directory:');
    console.error('   d:\\FIFTH SEM\\WT\\Course Project\\government_school_project\\server\\serviceAccountKey.json');
    console.error('3. Run "npm run firebase:sync" again.\n');
    process.exit(1);
  }

  try {
    const summary = await syncAllToFirestore();
    console.log('\n========================================');
    console.log('🎉 Firebase Sync Summary:');
    console.log(`- Total Records Synced: ${summary.totalRecordsSynced}`);
    console.log(`- Auth Accounts Synced: ${summary.authUsersSynced}`);
    console.log(`- Tables Synced: ${Object.keys(summary.tables).length}`);
    if (summary.errors.length > 0) {
      console.log(`- Warnings / Skipped: ${summary.errors.length}`);
    }
    console.log('========================================\n');
    process.exit(0);
  } catch (err) {
    console.error('\n❌ Sync failed with error:', err.message);
    process.exit(1);
  }
}

main();
