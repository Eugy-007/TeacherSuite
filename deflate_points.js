import { initializeApp } from "firebase/app";
import { getFirestore, doc, collection, getDocs, updateDoc } from "firebase/firestore";
import fs from "fs";

const firebaseConfig = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf-8'));
const app = initializeApp(firebaseConfig);
const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';
const db = getFirestore(app, databaseId);

async function performGreatDeflation() {
  console.log("Starting The Great Deflation on database:", databaseId);
  try {
    const profilesSnapshot = await getDocs(collection(db, "student_profiles"));
    console.log(`Found ${profilesSnapshot.size} student profiles.`);
    
    let updatedCount = 0;
    
    for (const profileDoc of profilesSnapshot.docs) {
      const data = profileDoc.data();
      const currentTotal = data.totalPoints || 0;
      const currentPoints = data.points || 0;
      
      // If they have meaningful points, deflate by 20x
      if (currentTotal > 0 || currentPoints > 0) {
        const newTotal = Math.max(0, Math.round(currentTotal / 20));
        const newPoints = Math.max(0, Math.round(currentPoints / 20));
        
        console.log(`Deflating ${data.name || profileDoc.id}: Total ${currentTotal} -> ${newTotal}, Points ${currentPoints} -> ${newPoints}`);
        
        await updateDoc(doc(db, "student_profiles", profileDoc.id), {
          totalPoints: newTotal,
          points: newPoints
        });
        
        updatedCount++;
      }
    }
    
    console.log(`\nThe Great Deflation is complete! Successfully deflated points for ${updatedCount} students.`);
  } catch (e) {
    console.error("Error during The Great Deflation:", e);
  }
  process.exit(0);
}

performGreatDeflation();
