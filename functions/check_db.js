const admin = require('firebase-admin');
const { getFirestore } = require('firebase-admin/firestore');

const projectId = 'my-school-system-de2e7';
admin.initializeApp({ projectId });

async function check() {
  const db = getFirestore('ai-studio-4074cbb8-f53f-40e9-8128-a3ffddae0681');
  const users = await db.collection('users').limit(1).get();
  if (users.empty) {
    console.log("No users found");
    return;
  }
  const uid = users.docs[0].id;
  console.log("Checking user:", uid);
  const notifs = await db.collection('users').doc(uid).collection('notifications').get();
  console.log("Found notifs count:", notifs.size);
  notifs.forEach(doc => {
    console.log(doc.id, "=>", doc.data());
  });
}

check().catch(console.error);
