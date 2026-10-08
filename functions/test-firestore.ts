import * as admin from 'firebase-admin';
import { getFirestore } from 'firebase-admin/firestore';
admin.initializeApp({projectId: 'my-school-system-de2e7'});
const db = getFirestore("ai-studio-4074cbb8-f53f-40e9-8128-a3ffddae0681");
console.log(db ? 'ok' : 'fail');
