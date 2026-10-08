const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");

initializeApp({ projectId: "my-school-system-de2e7" });
const db = getFirestore("ai-studio-4074cbb8-f53f-40e9-8128-a3ffddae0681");

async function check() {
  const snap = await db.collection("student_profiles").limit(5).get();
  snap.forEach(doc => {
    console.log(doc.id, doc.data().name, doc.data().username);
  });
}
check().catch(console.error);
