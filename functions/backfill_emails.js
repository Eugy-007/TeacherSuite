const admin = require('firebase-admin');

// Initialize Firebase Admin with default credentials
// Since we are running locally, we need to set GOOGLE_APPLICATION_CREDENTIALS or it will use the default project if we are logged in via gcloud.
// Alternatively, if we just run it via `npx firebase-tools exec`, it will inject the correct credentials.
admin.initializeApp();

const db = admin.firestore();
db.settings({ databaseId: 'ai-studio-4074cbb8-f53f-40e9-8128-a3ffddae0681' });

async function backfillEmails() {
    console.log("Starting backfill...");
    let pageToken = undefined;
    let count = 0;
    try {
        do {
            const listUsersResult = await admin.auth().listUsers(1000, pageToken);
            for (const userRecord of listUsersResult.users) {
                if (userRecord.email) {
                    await db.collection('users').doc(userRecord.uid).set({
                        email: userRecord.email
                    }, { merge: true });
                    console.log(`Updated user ${userRecord.uid} with email ${userRecord.email}`);
                    count++;
                }
            }
            pageToken = listUsersResult.pageToken;
        } while (pageToken);
        console.log(`Backfill complete. Updated ${count} users.`);
    } catch (e) {
        console.error("Error backfilling:", e);
    }
}

backfillEmails();
