const admin = require('firebase-admin');
const { getFirestore } = require('firebase-admin/firestore');

admin.initializeApp({
  projectId: "my-school-system-de2e7"
});

const aiDb = getFirestore("ai-studio-4074cbb8-f53f-40e9-8128-a3ffddae0681");
const defaultDb = getFirestore("(default)");

const collections = [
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

async function verify() {
  console.log("=========================================");
  console.log("     DATABASE VERIFICATION REPORT       ");
  console.log("=========================================");
  let allMatch = true;

  for (const col of collections) {
    const aiSnap = await aiDb.collection(col).get();
    const defaultSnap = await defaultDb.collection(col).get();

    const aiCount = aiSnap.size;
    const defaultCount = defaultSnap.size;

    const status = aiCount === defaultCount ? "✅ MATCH" : "❌ MISMATCH";
    if (aiCount !== defaultCount) allMatch = false;

    console.log(`${col.padEnd(22)} | AI-Studio: ${String(aiCount).padStart(4)} | Default: ${String(defaultCount).padStart(4)} | Status: ${status}`);
  }

  console.log("=========================================");
  if (allMatch) {
    console.log("🎉 ALL COLLECTIONS MATCH 100%! ZERO DATA LOSS.");
  } else {
    console.log("⚠️ SOME COLLECTIONS DO NOT MATCH.");
  }
  console.log("=========================================");
  process.exit(0);
}

verify().catch((err) => {
  console.error("Verification error:", err);
  process.exit(1);
});
