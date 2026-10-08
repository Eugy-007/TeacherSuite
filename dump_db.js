import { initializeApp } from "firebase/app";
import { getFirestore, doc, getDoc, collection, getDocs } from "firebase/firestore";
import fs from "fs";

const firebaseConfig = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf-8'));
const app = initializeApp(firebaseConfig);
const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';
const db = getFirestore(app, databaseId);

async function inspectDB() {
  console.log("Fetching users from database:", databaseId);
  try {
    const usersSnapshot = await getDocs(collection(db, "users"));
    console.log(`Found ${usersSnapshot.size} users.`);
    usersSnapshot.forEach((doc) => {
      console.log(`User ID: ${doc.id}`);
      console.log(`Data:`, doc.data());
    });
  } catch (e) {
    console.error("Error reading users collection:", e);
  }
  process.exit(0);
}

inspectDB();
