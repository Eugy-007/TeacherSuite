import { initializeApp } from "firebase/app";
import { getFirestore, doc, getDoc, collection, getDocs, limit, query, orderBy } from "firebase/firestore";
import fs from "fs";

const firebaseConfig = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf-8'));
const app = initializeApp(firebaseConfig);
const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';
const db = getFirestore(app, databaseId);

async function inspectDB() {
  const q = query(collection(db, "active_quizzes"), orderBy("createdAt", "desc"), limit(5));
  const snap = await getDocs(q);
  snap.forEach((d) => {
    console.log(d.id, d.data().students);
  });
  process.exit(0);
}
inspectDB();
