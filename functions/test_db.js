const admin = require('firebase-admin');
admin.initializeApp({
  projectId: "my-school-system-de2e7"
});
const db = admin.firestore();

async function check() {
  const snapshot = await db.collection('student_profiles').orderBy('createdAt', 'desc').limit(5).get();
  snapshot.forEach(doc => {
    console.log(doc.id, '=>', doc.data());
  });
}
check().catch(console.error);
