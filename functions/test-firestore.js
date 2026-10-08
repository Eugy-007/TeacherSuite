const admin = require("firebase-admin");
admin.initializeApp({ projectId: "my-school-system-de2e7" });
const db1 = admin.firestore();
const { getFirestore } = require("firebase-admin/firestore");
const db2 = getFirestore("ai-studio-4074cbb8-f53f-40e9-8128-a3ffddae0681");
console.log("DB2 ID:", db2._settings.databaseId);
console.log("DB1 ID:", db1._settings.databaseId);
