const admin = require('firebase-admin');
admin.initializeApp({
  projectId: "my-school-system-de2e7"
});
try {
  const db = admin.firestore(admin.app(), 'ai-studio-4074cbb8-f53f-40e9-8128-a3ffddae0681');
  console.log("Success with admin.firestore(app, dbId)", db.databaseId);
} catch (e) {
  console.log("Failed admin.firestore(app, dbId)", e.message);
}
try {
  const db2 = admin.firestore().db('ai-studio-4074cbb8-f53f-40e9-8128-a3ffddae0681');
  console.log("Success with admin.firestore().db(dbId)", db2.databaseId);
} catch (e) {
  console.log("Failed admin.firestore().db(dbId)", e.message);
}
const { getFirestore } = require('firebase-admin/firestore');
try {
  const db3 = getFirestore('ai-studio-4074cbb8-f53f-40e9-8128-a3ffddae0681');
  console.log("Success with getFirestore(dbId)", db3.databaseId);
} catch (e) {
  console.log("Failed getFirestore(dbId)", e.message);
}
try {
  const db4 = getFirestore(admin.app(), 'ai-studio-4074cbb8-f53f-40e9-8128-a3ffddae0681');
  console.log("Success with getFirestore(app, dbId)", db4.databaseId);
} catch (e) {
  console.log("Failed getFirestore(app, dbId)", e.message);
}
