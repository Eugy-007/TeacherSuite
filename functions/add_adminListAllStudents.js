const fs = require('fs');
let code = fs.readFileSync('functions/src/index.ts', 'utf8');

const newFunction = `
// ─────────────────────────────────────────────────────────────────────────────
// adminListAllStudents
// Fetches all students from Firebase Auth. Super Admins only.
// ─────────────────────────────────────────────────────────────────────────────
export const adminListAllStudents = onCall({ region: "us-central1", cors: true, memory: "512MiB" }, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Must be signed in.");
  }
  
  const db = getFirestore("ai-studio-4074cbb8-f53f-40e9-8128-a3ffddae0681");
  const adminDoc = await db.collection("admins").doc(request.auth.uid).get();
  if (!adminDoc.exists || adminDoc.data()?.isDev !== true) {
    throw new HttpsError("permission-denied", "Only Super Admins can list all students.");
  }

  try {
    let students: any[] = [];
    let pageToken: string | undefined;

    // Fetch up to 1000 users. In the future, this can be paginated.
    const listUsersResult = await admin.auth().listUsers(1000, pageToken);
    
    listUsersResult.users.forEach((userRecord) => {
      if (userRecord.email && userRecord.email.endsWith('@student.local')) {
        students.push({
          uid: userRecord.uid,
          email: userRecord.email,
          displayName: userRecord.displayName || null,
          creationTime: userRecord.metadata.creationTime,
          lastSignInTime: userRecord.metadata.lastSignInTime
        });
      }
    });

    return { students };
  } catch (error: any) {
    throw new HttpsError("internal", error.message || "Failed to list students.");
  }
});
`;

if (!code.includes('export const adminListAllStudents')) {
  code += newFunction;
  fs.writeFileSync('functions/src/index.ts', code);
  console.log('Added adminListAllStudents');
} else {
  console.log('adminListAllStudents already exists');
}
