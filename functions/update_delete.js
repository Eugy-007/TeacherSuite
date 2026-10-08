const fs = require('fs');
let code = fs.readFileSync('functions/src/index.ts', 'utf8');

const oldCheck = `  // Verify the requesting teacher manages this student
  const profileSnap = await db.doc(\`student_profiles/\${studentId}\`).get();
  if (!profileSnap.exists) {
    throw new HttpsError("not-found", "Student profile not found.");
  }
  
  const adminDoc = await db.collection("admins").doc(teacherId).get();
  const isAdmin = adminDoc.exists && adminDoc.data()?.isDev === true;

  const profileData = profileSnap.data() as any;`;

const newCheck = `  // Verify the requesting teacher manages this student
  const profileSnap = await db.doc(\`student_profiles/\${studentId}\`).get();
  
  const adminDoc = await db.collection("admins").doc(teacherId).get();
  const isAdmin = adminDoc.exists && adminDoc.data()?.isDev === true;

  if (!profileSnap.exists && !isAdmin) {
    throw new HttpsError("not-found", "Student profile not found.");
  }

  const profileData = profileSnap.exists ? (profileSnap.data() as any) : {};`;

if (code.includes(oldCheck)) {
  code = code.replace(oldCheck, newCheck);
  fs.writeFileSync('functions/src/index.ts', code);
  console.log('Updated deleteStudentAccount');
} else {
  console.log('Check not found or already updated');
}
