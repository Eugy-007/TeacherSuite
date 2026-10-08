import { initializeApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword } from "firebase/auth";
import { getFirestore, doc, getDoc } from "firebase/firestore";
import fs from "fs";

const firebaseConfig = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf-8'));
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';
const db = getFirestore(app, databaseId);

async function testLogin(email, password) {
  try {
    const userCred = await signInWithEmailAndPassword(auth, email, password);
    const user = userCred.user;
    console.log("Logged in as:", user.uid);
    const docRef = doc(db, "users", user.uid);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const data = snap.data();
      console.log("DB Data:", data);
      if (data.expiry_date) {
        const expiry = new Date(data.expiry_date);
        console.log("Is expiry > now?", expiry > new Date());
      } else {
        console.log("No expiry_date found!");
      }
    } else {
      console.log("User doc does not exist!");
    }
  } catch (e) {
    console.error("Test failed:", e);
  }
  process.exit(0);
}

// We don't have the user's test password, so we can't run this fully.
console.log("Test script created.");
