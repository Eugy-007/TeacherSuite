const admin = require('firebase-admin');
const { getFirestore } = require('firebase-admin/firestore');

admin.initializeApp({
  projectId: "my-school-system-de2e7"
});

const defaultDb = getFirestore();
const aiDb = getFirestore("ai-studio-4074cbb8-f53f-40e9-8128-a3ffddae0681");

async function migrateStudents() {
  console.log("Starting migration of students from default DB to ai-studio DB...");
  
  let migratedCount = 0;
  
  // 1. Fetch all student profiles from the default database
  const snapshot = await defaultDb.collection('student_profiles').get();
  console.log(`Found ${snapshot.docs.length} student profiles in default database.`);
  
  for (const doc of snapshot.docs) {
    const data = doc.data();
    
    // 2. Check if this profile ALREADY exists in the ai-studio database
    const aiDoc = await aiDb.collection('student_profiles').doc(doc.id).get();
    
    if (!aiDoc.exists) {
      console.log(`Migrating missing student: ${data.name || data.username} (${doc.id})`);
      // 3. If missing, copy it over!
      await aiDb.collection('student_profiles').doc(doc.id).set(data);
      migratedCount++;
      
      // Also, ensure they are in their respective class documents in ai-studio DB!
      if (data.classIds && data.classIds.length > 0) {
        for (const classId of data.classIds) {
          await aiDb.collection('classes').doc(classId).update({
            studentIds: admin.firestore.FieldValue.arrayUnion(doc.id)
          }).catch(e => {
            console.log(`Could not update class ${classId}:`, e.message);
          });
        }
      }
    }
  }
  
  console.log(`Migration complete! Successfully migrated ${migratedCount} missing students.`);
}

migrateStudents().catch(console.error);
