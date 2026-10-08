const admin = require('firebase-admin');
const { getFirestore } = require('firebase-admin/firestore');

admin.initializeApp({
  projectId: "my-school-system-de2e7"
});

const aiDb = getFirestore("ai-studio-4074cbb8-f53f-40e9-8128-a3ffddae0681");
const defaultDb = getFirestore("(default)");

const collectionsToMigrate = [
  "active_quizzes",
  "activity_logs",
  "admin_audit_log",
  "admins",
  "broadcasts",
  "classes",
  "flashcard_decks",
  "interactive_modules",
  "module_results",
  "promo_codes",
  "shared_plans",
  "student_profiles",
  "users",
  "vouchers"
];

async function copyCollection(colName) {
  console.log(`\n--- Migrating collection: ${colName} ---`);
  try {
    const snap = await aiDb.collection(colName).get();
    console.log(`Found ${snap.size} documents in ${colName}`);
    let count = 0;

    for (const docSnap of snap.docs) {
      const data = docSnap.data();
      const docId = docSnap.id;
      
      // Copy document to default DB
      await defaultDb.collection(colName).doc(docId).set(data, { merge: true });
      count++;

      // Check for known subcollections (e.g. users/{uid}/notifications)
      if (colName === "users") {
        const subSnap = await aiDb.collection(colName).doc(docId).collection("notifications").get();
        if (subSnap.size > 0) {
          for (const subDoc of subSnap.docs) {
            await defaultDb.collection(colName).doc(docId).collection("notifications").doc(subDoc.id).set(subDoc.data(), { merge: true });
          }
        }
      }
    }
    console.log(`Successfully migrated ${count} documents for ${colName}`);
  } catch (err) {
    console.error(`Error migrating ${colName}:`, err.message);
  }
}

async function runMigration() {
  console.log("Starting full database migration from ai-studio DB to (default) DB...");
  for (const col of collectionsToMigrate) {
    await copyCollection(col);
  }
  console.log("\n✅ FULL MIGRATION FINISHED!");
  process.exit(0);
}

runMigration().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
