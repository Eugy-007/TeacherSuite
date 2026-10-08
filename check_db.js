import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const app = initializeApp();
const db = getFirestore();

async function check() {
  const snap = await db.collection('student_profiles').where('username', '==', 'daniella').get();
  console.log('Found Daniella profiles:', snap.size);
  if (snap.size > 0) {
    console.log(snap.docs[0].data());
  }
}
check().catch(console.error);
