import { onCall, HttpsError } from "firebase-functions/v2/https";
import { onRequest } from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { onDocumentCreated, onDocumentUpdated, onDocumentWritten } from "firebase-functions/v2/firestore";
import * as admin from "firebase-admin";
import { getFirestore } from "firebase-admin/firestore";
import { getRemoteConfig } from "firebase-admin/remote-config";
import { SearchServiceClient } from "@google-cloud/discoveryengine";
import { GoogleGenAI, Type } from "@google/genai";
import { defineSecret } from "firebase-functions/params";

const geminiApiKey = defineSecret("GEMINI_API_KEY");

admin.initializeApp();

const PROJECT_ID = "my-school-system-de2e7";
const LOCATION = "eu";
const ENGINE_ID = "fc6c6f08-bbe8-42f4-bfca-c8d7dc818b04"; 

const discoveryEngineClient = new SearchServiceClient({
  apiEndpoint: "eu-discoveryengine.googleapis.com",
});
export const buildLessonPlanWithRAG = onCall({ region: "us-central1", cors: true, secrets: [geminiApiKey], memory: "1GiB" }, async (request) => {
  const apiKey = geminiApiKey.value() || process.env.GEMINI_API_KEY || "";
  const ai = new GoogleGenAI({ apiKey });
  const { topic, gradeLevel, subject, duration, customPrompt, customModel } = request.data;
  const grade = gradeLevel || request.data.grade;

  if (!topic || !grade || !subject) {
    throw new HttpsError("invalid-argument", "Missing topic, grade, or subject");
  }

  let ragContext = "";
  const sourceFiles: string[] = [];
  let isGrounded = false;

  try {
    try {
    const searchOptions = {
      query: `Detailed curriculum standards and learning indicators for ${grade} ${subject} on ${topic}.`,
      pageSize: 3,
      contentSearchSpec: {
        snippetSpec: { returnSnippet: true },
        extractiveContentSpec: { maxExtractiveAnswerCount: 1 }
      }
    };

    const DATA_STORE_ID = "nacca-curriculum-store_1779729954067_gcs_store";
    const APP_ENGINE_ID = "teachersuite-search_1779733364616";
    const possiblePaths = [
      `projects/${PROJECT_ID}/locations/${LOCATION}/collections/default_collection/engines/${APP_ENGINE_ID}/servingConfigs/default_search`,
      `projects/${PROJECT_ID}/locations/${LOCATION}/collections/default_collection/engines/${APP_ENGINE_ID}/servingConfigs/default_config`,
      `projects/${PROJECT_ID}/locations/${LOCATION}/collections/default_collection/engines/${ENGINE_ID}/servingConfigs/default_search`,
      `projects/${PROJECT_ID}/locations/${LOCATION}/collections/default_collection/engines/${ENGINE_ID}/servingConfigs/default_config`,
      `projects/${PROJECT_ID}/locations/${LOCATION}/collections/default_collection/dataStores/${DATA_STORE_ID}/servingConfigs/default_search`,
      `projects/${PROJECT_ID}/locations/${LOCATION}/collections/default_collection/dataStores/${DATA_STORE_ID}/servingConfigs/default_config`,
      `projects/${PROJECT_ID}/locations/global/collections/default_collection/engines/${APP_ENGINE_ID}/servingConfigs/default_search`
    ];

    let searchResponse;
    let successPath = null;

    for (const path of possiblePaths) {
      try {
        const client = path.includes('/global/') ? new SearchServiceClient() : discoveryEngineClient;
        const [response] = await client.search({
          servingConfig: path,
          ...searchOptions
        });
        searchResponse = response;
        successPath = path;
        break; // Success!
      } catch (e: any) {
        // Soft fail to next path
        continue;
      }
    }

    if (searchResponse && searchResponse.length > 0) {
      searchResponse.forEach((result: any) => {
        const doc = result.document;
        if (doc) {
          const uri = doc.derivedStructData?.fields?.link?.stringValue || doc.name || "Unknown PDF";
          if (!sourceFiles.includes(uri)) {
             sourceFiles.push(uri);
          }
          
          if (doc.derivedStructData?.fields?.extractive_answers?.listValue?.values) {
              isGrounded = true;
              const answers = doc.derivedStructData.fields.extractive_answers.listValue.values;
              answers.forEach((ans: any) => {
                  ragContext += (ans.structValue?.fields?.content?.stringValue || "") + "\n";
              });
          } else if (doc.derivedStructData?.fields?.snippets?.listValue?.values) {
              isGrounded = true;
              const snippets = doc.derivedStructData.fields.snippets.listValue.values;
              snippets.forEach((snip: any) => {
                  ragContext += (snip.structValue?.fields?.snippet?.stringValue || "") + "\n";
              });
          }
        }
      });
      if (successPath) {
        console.log(`Successfully queried Discovery Engine at path: ${successPath}`);
      }
    }
  } catch (discoveryErr: any) {
    console.warn("Discovery Engine query failed or unavailable, falling back to direct curriculum synthesis:", discoveryErr?.message);
  }

  if (!ragContext.trim()) {
    ragContext = "STANDARD NACCA GHANA SBC CURRICULUM: Generate strands, sub-strands, content standards, performance indicators, exemplars, and activities aligned with official NaCCA Ghanaian national curriculum standards.";
    isGrounded = false;
  }

  // 2. Synthesize using Gemini
  const prompt = `
    You are the TeacherSuite SBC Lead Developer. Your goal is to generate 100% NACCA-compliant lesson plans in a structured JSON format that maps to a React/Firebase frontend.

    === INPUT PARAMETERS ===
    Topic: ${topic}
    Grade: ${grade}
    Subject: ${subject}
    Duration: ${duration || '60 mins'}
    ${customPrompt ? `Additional Teacher Preferences / Persona: ${customPrompt}` : ''}

    === DATA GROUNDING (RAG) ===
    The following is RAG context retrieved from the NACCA Curriculum:
    ${ragContext}

    === SYSTEM INSTRUCTIONS ===
    1. HIERARCHY RETRIEVAL: 
       - For any indicator, you MUST retrieve and populate the 'Strand', 'Sub-Strand', and 'Exemplars/Activities' from the PDF headers in the RAG context or official NaCCA syllabus.
    2. TABULAR BALANCING:
       - Ensure 'Teacher Activities' and 'Learner Activities' are distinct and mirrored.
       - If the Teacher "Demonstrates," the Learner MUST "Observe/Practice."
       - If the Teacher "Invites," the Learner MUST "Present/Explain".
    3. COMPETENCY INJECTION:
       - Explicitly tag Learner Activities with the relevant competency codes: (CC) for Communication, (CP) for Critical Thinking, (CI) for Creativity.
    4. LOCALIZED TLMs:
       - Prioritize resources available in Ghanaian schools (e.g., pebbles, bottle caps, manila cards).

    Return ONLY a JSON object that strictly matches the schema.
  `;

  const targetModel = customModel || "gemini-2.5-flash";
  const aiResponse = await ai.models.generateContent({
    model: targetModel,
    contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            header: {
              type: Type.OBJECT,
              properties: {
                strand: { type: Type.STRING },
                sub_strand: { type: Type.STRING },
                content_standard: { type: Type.STRING },
                indicator: { type: Type.STRING },
                performance_indicator: { type: Type.STRING },
                exemplars: { type: Type.STRING },
                competencies: { type: Type.ARRAY, items: { type: Type.STRING } },
                tlms: { type: Type.STRING },
                references: { type: Type.STRING },
                cross_cutting_issues: { type: Type.STRING }
              },
              required: ["strand", "sub_strand", "indicator", "exemplars", "competencies"]
            },
            learningObjectives: { type: Type.ARRAY, items: { type: Type.STRING } },
            keyVocabulary: { type: Type.ARRAY, items: { type: Type.STRING } },
            resources: { type: Type.ARRAY, items: { type: Type.STRING } },
            assessment: { type: Type.STRING },
            phases: {
              type: Type.OBJECT,
              properties: {
                phase1_starter: {
                  type: Type.OBJECT,
                  properties: {
                    teacher: { type: Type.STRING },
                    learner: { type: Type.STRING },
                    resources: { type: Type.STRING }
                  },
                  required: ["teacher", "learner", "resources"]
                },
                phase2_main: {
                  type: Type.OBJECT,
                  properties: {
                    teacher: { type: Type.STRING },
                    learner: { type: Type.STRING },
                    resources: { type: Type.STRING }
                  },
                  required: ["teacher", "learner", "resources"]
                },
                phase3_plenary: {
                  type: Type.OBJECT,
                  properties: {
                    teacher: { type: Type.STRING },
                    learner: { type: Type.STRING },
                    resources: { type: Type.STRING }
                  },
                  required: ["teacher", "learner", "resources"]
                }
              },
              required: ["phase1_starter", "phase2_main", "phase3_plenary"]
            },
            differentiation: {
              type: Type.OBJECT,
              properties: {
                low: { type: Type.STRING },
                medium: { type: Type.STRING },
                high: { type: Type.STRING }
              },
              required: ["low", "medium", "high"]
            },
            teacherReflection: {
              type: Type.OBJECT,
              properties: {
                wentWell: { type: Type.STRING },
                challenges: { type: Type.STRING },
                extraSupport: { type: Type.STRING }
              },
              required: ["wentWell", "challenges", "extraSupport"]
            }
          },
          required: ["header", "phases", "differentiation"]
        }
      }
    });

    let rawOutput: any = {};
    if (aiResponse.text) {
      rawOutput = JSON.parse(aiResponse.text);
    }

    // 3. Map back to LessonPlan React State
    let resolvedExemplars = (rawOutput.header?.exemplars || "").trim();
    if (!resolvedExemplars || resolvedExemplars.toLowerCase() === 'not specified') {
      const parts: string[] = [];
      const learner = rawOutput.phases?.phase2_main?.learner;
      const teacher = rawOutput.phases?.phase2_main?.teacher;
      const obj = rawOutput.learningObjectives?.[0];
      if (learner && learner.trim().length > 5) {
        const cleanLearner = learner.replace(/^Phase\s*\d+:?\s*/i, '').trim();
        parts.push(`1. Guide learners with realia/concrete materials to investigate ${topic} (${cleanLearner.split('.')[0] || cleanLearner}).`);
      } else if (obj) {
        parts.push(`1. Introduce and explore ${topic} using concrete learning materials (${obj.split('.')[0] || obj}).`);
      } else {
        parts.push(`1. Guide learners through hands-on demonstration and exploration of ${topic}.`);
      }
      if (teacher && teacher.trim().length > 5) {
        const cleanTeacher = teacher.replace(/^Phase\s*\d+:?\s*/i, '').trim();
        parts.push(`2. In small groups or pairs, learners engage in collaborative guided tasks: ${cleanTeacher.split('.')[0] || cleanTeacher}.`);
      } else {
        parts.push(`2. In small groups, learners collaborate to practice and apply key concepts using localized TLMs.`);
      }
      parts.push(`3. Whole-class plenary demonstration, peer evaluation, and teacher reflection.`);
      resolvedExemplars = parts.join(' ');
    }

    const mappedPlan = {
      subject,
      topic,
      gradeLevel: grade,
      duration: duration || '60 mins',
      strand: rawOutput.header?.strand || "",
      subStrand: rawOutput.header?.sub_strand || "",
      contentStandard: rawOutput.header?.content_standard || rawOutput.header?.indicator || "",
      indicator: rawOutput.header?.indicator || "",
      performanceIndicator: rawOutput.header?.performance_indicator || (rawOutput.learningObjectives || []).join("; "),
      exemplars: resolvedExemplars,
      coreCompetencies: (rawOutput.header?.competencies || []).join(", "),
      tlms: rawOutput.header?.tlms || (rawOutput.resources || []).join(", "),
      references: rawOutput.header?.references || "NaCCA Ghanaian National Curriculum Framework",
      crossCuttingIssues: rawOutput.header?.cross_cutting_issues || "",
      keywords: rawOutput.keyVocabulary || [],
      learningObjectives: rawOutput.learningObjectives || (rawOutput.header?.indicator ? [rawOutput.header.indicator] : [topic]),
      keyVocabulary: rawOutput.keyVocabulary || [],
      resources: rawOutput.resources || [],
      phases: {
        starter: {
          teacherActivities: rawOutput.phases?.phase1_starter?.teacher || "",
          learnerActivities: rawOutput.phases?.phase1_starter?.learner || "",
          resources: rawOutput.phases?.phase1_starter?.resources || ""
        },
        mainActivity: {
          teacherActivities: rawOutput.phases?.phase2_main?.teacher || "",
          learnerActivities: rawOutput.phases?.phase2_main?.learner || "",
          resources: rawOutput.phases?.phase2_main?.resources || ""
        },
        plenary: {
          teacherActivities: rawOutput.phases?.phase3_plenary?.teacher || "",
          learnerActivities: rawOutput.phases?.phase3_plenary?.learner || "",
          resources: rawOutput.phases?.phase3_plenary?.resources || ""
        }
      },
      teacherReflection: {
        wentWell: "",
        challenges: "",
        extraSupport: ""
      },
      differentiation: {
        low: rawOutput.differentiation?.low || "Provide concrete manipulatives and simplified scaffolding.",
        medium: rawOutput.differentiation?.medium || "Standard core tasks and collaborative peer exercises.",
        high: rawOutput.differentiation?.high || "Extension tasks with inquiry and advanced problem-solving."
      },
      introduction: rawOutput.phases?.phase1_starter?.teacher || "",
      mainActivity: rawOutput.phases?.phase2_main?.teacher || "",
      plenary: rawOutput.phases?.phase3_plenary?.teacher || "",
      assessment: rawOutput.assessment || rawOutput.phases?.phase3_plenary?.teacher || "",
      crossCurriculaLinks: rawOutput.header?.cross_cutting_issues || "",
      rubric: []
    };

    return {
      rag_context: ragContext,
      generated_plan: mappedPlan,
      metadata: {
        source_files: sourceFiles,
        grounded: rawOutput.metadata?.grounded ?? isGrounded
      }
    };

  } catch (error: any) {
    console.error("Discovery Engine Error:", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    if (error.code === 7 || error.message?.includes('permission')) {
      throw new HttpsError("permission-denied", "Google Cloud IAM permissions error. Check the bucket and Discovery Engine roles.");
    }
    throw new HttpsError("internal", error.message || "Failed to orchestrate lesson plan");
  }
});

export const migrateAllDataToDefault = onRequest({ region: "us-central1", timeoutSeconds: 540, memory: "1GiB" }, async (req, res) => {
  try {
    const aiDb = getFirestore("ai-studio-4074cbb8-f53f-40e9-8128-a3ffddae0681");
    const defaultDb = getFirestore("(default)");

    const collectionsToMigrate = [
      "active_quizzes",
      "activity_logs",
      "admin_audit_log",
      "admins",
      "broadcasts",
      "classes",
      "flashcard_decks",
      "interactive_modules",
      "module_results",
      "promo_codes",
      "shared_plans",
      "student_profiles",
      "users",
      "vouchers"
    ];

    const results: Record<string, number> = {};

    for (const colName of collectionsToMigrate) {
      const snap = await aiDb.collection(colName).get();
      let count = 0;
      for (const docSnap of snap.docs) {
        const data = docSnap.data();
        await defaultDb.collection(colName).doc(docSnap.id).set(data, { merge: true });
        count++;

        if (colName === "users") {
          const subSnap = await aiDb.collection(colName).doc(docSnap.id).collection("notifications").get();
          for (const subDoc of subSnap.docs) {
            await defaultDb.collection(colName).doc(docSnap.id).collection("notifications").doc(subDoc.id).set(subDoc.data(), { merge: true });
          }
        } else if (colName === "active_quizzes") {
          const subSnap = await aiDb.collection(colName).doc(docSnap.id).collection("students").get();
          for (const subDoc of subSnap.docs) {
            await defaultDb.collection(colName).doc(docSnap.id).collection("students").doc(subDoc.id).set(subDoc.data(), { merge: true });
          }
        } else if (colName === "interactive_modules") {
          const subSnap = await aiDb.collection(colName).doc(docSnap.id).collection("students").get();
          for (const subDoc of subSnap.docs) {
            await defaultDb.collection(colName).doc(docSnap.id).collection("students").doc(subDoc.id).set(subDoc.data(), { merge: true });
          }
        }
      }
      results[colName] = count;
    }

    res.json({ success: true, message: "All data successfully migrated to (default) database!", results });
  } catch (error: any) {
    console.error("Migration error:", error);
    res.status(500).json({ error: error.message });
  }
});

export const diagnosticDump = migrateAllDataToDefault;



export const proxyGeminiCall = onCall({ region: "us-central1", cors: true, timeoutSeconds: 300, secrets: [geminiApiKey], memory: "2GiB" }, async (request) => {
  const apiKey = geminiApiKey.value() || process.env.GEMINI_API_KEY || "";
  const ai = new GoogleGenAI({ apiKey });

  if (!request.auth) {
    throw new HttpsError("unauthenticated", "User must be logged in to use Gemini");
  }

  const { model, contents, config } = request.data;
  if (!contents) {
    throw new HttpsError("invalid-argument", "Missing contents");
  }

  try {
    const response = await ai.models.generateContent({
      model: model || 'gemini-2.5-flash',
      contents,
      config
    });
    
    let output = null;
    const images: string[] = [];
    
    if (response.text) {
      output = response.text;
    }
    
    if (response.candidates) {
      for (const candidate of response.candidates) {
        for (const part of candidate.content?.parts || []) {
          if (part.inlineData) {
            images.push(`data:${part.inlineData.mimeType};base64,${part.inlineData.data}`);
          }
        }
      }
    }
    
    return {
      text: output,
      images: images.length > 0 ? images : undefined
    };
  } catch (error: any) {
    console.error("proxyGeminiCall error:", error);
    throw new HttpsError("internal", error.message || "Failed to generate content");
  }
});

// ─── REDEEM PROMO / VOUCHER CODE ────────────────────────────────────────────
export const redeemPromoCode = onCall({ region: "us-central1", cors: true }, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "You must be logged in to redeem a code.");
  }

  const { code } = request.data;
  if (!code || typeof code !== "string") {
    throw new HttpsError("invalid-argument", "A voucher code is required.");
  }

  const db = getFirestore("(default)");
  const uid = request.auth.uid;
  const upperCode = code.trim().toUpperCase();
  const voucherRef = db.collection("vouchers").doc(upperCode);
  const userRef = db.collection("users").doc(uid);

  // Fetch the user's email BEFORE entering the transaction.
  // Calling admin.auth() inside runTransaction() is not allowed and causes silent failures.
  let userEmail: string | null = null;
  try {
    const userRecord = await admin.auth().getUser(uid);
    userEmail = userRecord.email || null;
  } catch (e) {
    console.warn("Could not fetch user email:", e);
  }

  try {
    const newExpiry = await db.runTransaction(async (transaction) => {
      const voucherSnap = await transaction.get(voucherRef);

      if (!voucherSnap.exists) {
        throw new HttpsError("not-found", "This code is invalid. Please double-check and try again.");
      }

      const voucherData = voucherSnap.data()!;

      if (voucherData.status === "Redeemed") {
        throw new HttpsError("already-exists", "This code has already been redeemed.");
      }

      // Determine expiry based on duration stored on the voucher document
      const now = new Date();
      let daysToAdd = 30; // Default: 1 Month
      const duration: string = voucherData.duration || "1 Month";
      if (duration.includes("Term")) {
        daysToAdd = 90;     // ~1 school term
      } else if (duration.includes("Year")) {
        daysToAdd = 365;    // 1 Academic Year
      }

      const expiryDate = new Date(now.getTime() + daysToAdd * 24 * 60 * 60 * 1000);

      // Mark voucher as redeemed
      transaction.update(voucherRef, {
        status: "Redeemed",
        redeemedBy: userEmail || uid,
        redeemedAt: admin.firestore.FieldValue.serverTimestamp(),
        redeemedByUid: uid,
      });

      // Activate the user's subscription
      transaction.set(userRef, {
        subscription_status: true,
        last_payment_date: now.toISOString(),
        expiry_date: expiryDate.toISOString(),
        paystack_reference: `VOUCHER:${upperCode}`,
        lastActive: now.toISOString(),
      }, { merge: true });

      return expiryDate.toISOString();
    });

    return {
      success: true,
      newExpiry,
      message: `🎉 Code accepted! Your access is now active until ${new Date(newExpiry).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}.`,
    };
  } catch (error: any) {
    // Re-throw HttpsErrors as-is
    if (error instanceof HttpsError) throw error;
    console.error("redeemPromoCode error:", error);
    throw new HttpsError("internal", "An unexpected error occurred. Please try again.");
  }
});


// ─── BROADCAST GLOBAL NOTIFICATIONS ─────────────────────────────────────────
async function executeBroadcast(docId: string, data: any) {
  const db = getFirestore("(default)");
  const { title, body, targetAudience, targetUrl, imageUrl } = data;
  
  const usersSnap = await db.collection("users").get();
  
  const tokens: string[] = [];
  const uids: string[] = [];
  usersSnap.forEach(doc => {
    const userData = doc.data();
    if (targetAudience === "pro" && !userData.isPro) return;
    if (targetAudience === "free" && userData.isPro) return;
    
    uids.push(doc.id);

    if (userData.fcmToken) {
      tokens.push(userData.fcmToken);
    }
  });

  const BATCH_SIZE = 500;
  
  // 1. Write to persistent Notification Center in Firestore
  for (let i = 0; i < uids.length; i += BATCH_SIZE) {
    const batchUids = uids.slice(i, i + BATCH_SIZE);
    const batch = db.batch();
    batchUids.forEach(uid => {
      const notifRef = db.collection("users").doc(uid).collection("notifications").doc();
      batch.set(notifRef, {
        title,
        message: body,
        link: targetUrl || null,
        imageUrl: imageUrl || null,
        read: false,
        createdAt: new Date().toISOString()
      });
    });
    try {
      await batch.commit();
    } catch (e) {
      console.error(`Error writing notifications batch ${i / BATCH_SIZE}:`, e);
    }
  }

  // 2. Send Push Notifications
  if (tokens.length === 0) {
    await db.collection("broadcasts").doc(docId).update({
      status: "sent",
      results: { successCount: 0, failureCount: 0, message: "No valid FCM tokens found." }
    });
    return;
  }

  let successCount = 0;
  let failureCount = 0;

  for (let i = 0; i < tokens.length; i += BATCH_SIZE) {
    const batchTokens = tokens.slice(i, i + BATCH_SIZE);
    try {
      const payload: any = {
        tokens: batchTokens,
        notification: {
          title,
          body,
        },
        data: {
          preventClientSave: "true",
          ...(targetUrl ? { link: targetUrl } : {})
        }
      };
      if (imageUrl) {
        payload.notification.imageUrl = imageUrl;
      }
      if (targetUrl) {
        payload.webpush = {
          fcmOptions: {
            link: targetUrl
          }
        };
      }
      const response = await admin.messaging().sendEachForMulticast(payload);
      successCount += response.successCount;
      failureCount += response.failureCount;
    } catch (e) {
      console.error(`Error sending batch ${i / BATCH_SIZE}:`, e);
    }
  }

  await db.collection("broadcasts").doc(docId).update({
    status: "sent",
    results: { successCount, failureCount }
  });
}

export const createBroadcast = onCall({ region: "us-central1", cors: true, memory: "1GiB" }, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "User must be logged in.");
  }
  const db = getFirestore("(default)");
  const adminDoc = await db.collection("admins").doc(request.auth.uid).get();
  if (!adminDoc.exists || adminDoc.data()?.isDev !== true) {
    throw new HttpsError("permission-denied", "Only administrators can create broadcasts.");
  }

  const { title, body, targetAudience = "all", targetUrl = null, imageUrl = null, scheduledTime = null } = request.data;
  if (!title || !body) {
    throw new HttpsError("invalid-argument", "Title and body are required.");
  }

  const broadcastData = {
    title,
    body,
    targetAudience,
    targetUrl,
    imageUrl,
    scheduledTime: scheduledTime ? admin.firestore.Timestamp.fromMillis(scheduledTime) : null,
    status: "pending",
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    createdBy: request.auth.uid
  };

  const docRef = await db.collection("broadcasts").add(broadcastData);

  if (!scheduledTime || scheduledTime <= Date.now()) {
    await executeBroadcast(docRef.id, broadcastData);
    return { success: true, message: "Broadcast sent immediately." };
  }

  return { success: true, message: "Broadcast scheduled." };
});

export const processScheduledBroadcasts = onSchedule({
  schedule: "every 5 minutes",
  region: "us-central1",
  memory: "1GiB"
}, async (event) => {
  const db = getFirestore("(default)");
  const now = admin.firestore.Timestamp.now();
  
  const pendingSnap = await db.collection("broadcasts")
    .where("status", "==", "pending")
    .where("scheduledTime", "<=", now)
    .get();

  for (const doc of pendingSnap.docs) {
    await executeBroadcast(doc.id, doc.data());
  }
});

export const debugNotifs = onRequest({ region: "us-central1", cors: true }, async (req, res) => {
  try {
    const db = getFirestore("(default)");
    const uid = "H5ng6Dv9dVef1ghzPsNhL3qBSPi2"; // using a hardcoded valid UID
    
    const notifRef = db.collection("users").doc(uid).collection("notifications").doc();
    
    const batch = db.batch();
    batch.set(notifRef, {
      title: "Test Batch",
      message: "Test Message",
      link: null,
      read: false,
      createdAt: new Date().toISOString()
    });
    
    await batch.commit();
    
    // verify it wrote
    const notifs = await db.collection("users").doc(uid).collection("notifications").get();
    const docs = notifs.docs.map(d => ({ id: d.id, ...d.data() }));
    
    res.json({ success: true, count: docs.length, docs });
  } catch (err: any) {
    res.status(500).json({ error: err.message, stack: err.stack });
  }
});

export const adminUpdateRemoteConfig = onCall({ region: "us-central1", cors: true }, async (request) => {
  const email = request.auth?.token.email;
  const isAdmin = email && (email.endsWith('@teachersuite.online') || email.endsWith('@teachersuite.app') || email === 'eugesilver3@gmail.com');
  
  if (!request.auth || !isAdmin) {
    throw new HttpsError('permission-denied', 'Only admins can update remote config.');
  }

  const { key, value } = request.data;
  
  if (!key) {
    throw new HttpsError('invalid-argument', 'Key is required');
  }

  const rc = getRemoteConfig();
  
  let retries = 3;
  while (retries > 0) {
    try {
      const template = await rc.getTemplate();
      
      let stringValue = '';
      if (typeof value === 'boolean') {
        stringValue = value ? 'true' : 'false';
      } else if (typeof value === 'string') {
        stringValue = value;
      } else if (typeof value === 'number') {
        stringValue = value.toString();
      } else {
        stringValue = JSON.stringify(value);
      }

      let valueType: 'BOOLEAN' | 'NUMBER' | 'STRING' | 'JSON' = 'STRING';
      if (typeof value === 'boolean') valueType = 'BOOLEAN';
      else if (typeof value === 'number') valueType = 'NUMBER';
      else if (typeof value === 'object') valueType = 'JSON';

      template.parameters[key] = {
        defaultValue: {
          value: stringValue
        },
        valueType
      };

      await rc.publishTemplate(template);
      return { success: true };
    } catch (error: any) {
      if (error?.errorInfo?.code === 'remote-config/failed-precondition' || error?.message?.includes('VERSION_MISMATCH')) {
        retries--;
        if (retries === 0) {
          console.error("Max retries reached for VERSION_MISMATCH:", error);
          throw new HttpsError('internal', 'Failed to update remote config due to concurrent updates.');
        }
        // Wait briefly before retrying
        await new Promise(r => setTimeout(r, 500));
      } else {
        console.error("Error updating remote config:", error);
        throw new HttpsError('internal', 'Failed to update remote config.');
      }
    }
  }
  
  throw new HttpsError('internal', 'Failed to update remote config after all retries.');
});

export const onNotificationCreated = onDocumentCreated({
  document: "users/{userId}/notifications/{notificationId}",
  database: "(default)"
}, async (event) => {
  const snapshot = event.data;
  if (!snapshot) return;
  const notif = snapshot.data();
  
  const userId = event.params.userId;
  const db = getFirestore("(default)");
  
  try {
    const userDoc = await db.collection("users").doc(userId).get();
    if (!userDoc.exists) return;
    const userData = userDoc.data();
    if (!userData || !userData.fcmToken) return;

    const payload: any = {
      token: userData.fcmToken,
      notification: {
        title: notif.title || "New Notification",
        body: notif.message || "",
      },
      data: {
        preventClientSave: "true",
        ...(notif.actionType ? { actionType: notif.actionType } : {}),
        ...(notif.link ? { link: notif.link } : {})
      }
    };
    if (notif.imageUrl) {
      payload.notification.imageUrl = notif.imageUrl;
    }
    if (notif.link) {
      payload.webpush = {
        fcmOptions: {
          link: notif.link
        }
      };
    }

    await admin.messaging().send(payload);
    console.log(`Push notification sent to ${userId}`);
  } catch (error) {
    console.error("Error sending push notification:", error);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// createStudentAccount
// Callable by a signed-in teacher to provision a Firebase Auth account for
// a new student and create their Firestore student_profile document.
// ─────────────────────────────────────────────────────────────────────────────
export const createStudentAccount = onCall({ region: "us-central1", cors: true, memory: "512MiB" }, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Must be signed in.");
  }
  const teacherId = request.auth.uid;
  const { username, password, displayName, classId } = request.data as {
    username: string;
    password: string;
    displayName: string;
    classId?: string;
  };

  if (!username || !password || !displayName) {
    throw new HttpsError("invalid-argument", "username, password, and displayName are required.");
  }
  if (password.length < 6) {
    throw new HttpsError("invalid-argument", "Password must be at least 6 characters.");
  }

  const sanitizedUsername = username.toLowerCase().replace(/[^a-z0-9._-]/g, '');
  if (!sanitizedUsername) {
    throw new HttpsError("invalid-argument", "Username contains no valid characters.");
  }

  const email = `${sanitizedUsername}@student.local`;

  try {
    let userRecord;
    try {
      userRecord = await admin.auth().createUser({
        email,
        password,
        displayName,
      });
    } catch (e: any) {
      if (e.code === 'auth/email-already-exists') {
        throw new HttpsError("already-exists", `The username "${sanitizedUsername}" is already taken.`);
      }
      throw e;
    }

    const uid = userRecord.uid;
    const db = getFirestore("(default)");
    const batch = db.batch();

    // Create the student_profiles document
    const profileRef = db.doc(`student_profiles/${uid}`);
    batch.set(profileRef, {
      id: uid,
      name: displayName,
      username: sanitizedUsername,
      avatar: '🎓',
      totalPoints: 0,
      quizzesCompleted: 0,
      history: [],
      badges: [],
      homework: [],
      teacherIds: [teacherId],
      classIds: classId ? [classId] : [],
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // If a classId was provided, add student to that class
    if (classId) {
      const classRef = db.doc(`classes/${classId}`);
      batch.update(classRef, {
        studentIds: admin.firestore.FieldValue.arrayUnion(uid),
      });
    }

    await batch.commit();

    return { uid, email, displayName };
  } catch (e: any) {
    if (e instanceof HttpsError) throw e;
    console.error("createStudentAccount error:", e);
    throw new HttpsError("internal", e.message || "Failed to create student account.");
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// updateStudentAccount
// Callable by a signed-in teacher to update a student's Display Name and/or Password.
// ─────────────────────────────────────────────────────────────────────────────
export const updateStudentAccount = onCall({ region: "us-central1", cors: true, memory: "512MiB" }, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Must be signed in.");
  }
  const teacherId = request.auth.uid;
  const { studentId, displayName, password } = request.data as {
    studentId: string;
    displayName?: string;
    password?: string;
  };

  if (!studentId) {
    throw new HttpsError("invalid-argument", "studentId is required.");
  }

  const db = getFirestore("(default)");

  // Verify the requesting teacher manages this student
  const profileSnap = await db.doc(`student_profiles/${studentId}`).get();
  
  const adminDoc = await db.collection("admins").doc(teacherId).get();
  const isAdmin = adminDoc.exists && adminDoc.data()?.isDev === true;

  if (!profileSnap.exists && !isAdmin) {
    throw new HttpsError("not-found", "Student profile not found.");
  }

  const profileData = profileSnap.data() as any;
  const teacherIds: string[] = profileData?.teacherIds || [];
  if (!isAdmin && !teacherIds.includes(teacherId)) {
    throw new HttpsError("permission-denied", "You do not manage this student.");
  }

  try {
    const updateData: any = {};
    if (displayName) updateData.displayName = displayName;
    if (password) {
      if (password.length < 6) {
        throw new HttpsError("invalid-argument", "Password must be at least 6 characters.");
      }
      updateData.password = password;
    }

    if (Object.keys(updateData).length > 0) {
      await admin.auth().updateUser(studentId, updateData);
    }

    if (displayName) {
      await db.doc(`student_profiles/${studentId}`).update({
        name: displayName
      });
    }

    return { success: true };
  } catch (e: any) {
    if (e instanceof HttpsError) throw e;
    console.error("updateStudentAccount error:", e);
    throw new HttpsError("internal", e.message || "Failed to update student account.");
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// deleteStudentAccount
// Callable by a signed-in teacher to permanently delete a student's Auth
// user, their student_profile document, and all sub-collection data.
// ─────────────────────────────────────────────────────────────────────────────
export const deleteStudentAccount = onCall({ region: "us-central1", cors: true, memory: "512MiB" }, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Must be signed in.");
  }
  const teacherId = request.auth.uid;
  const { studentId } = request.data as { studentId: string };

  if (!studentId) {
    throw new HttpsError("invalid-argument", "studentId is required.");
  }

  const db = getFirestore("(default)");

  // Verify the requesting teacher manages this student
  const profileSnap = await db.doc(`student_profiles/${studentId}`).get();
  
  const adminDoc = await db.collection("admins").doc(teacherId).get();
  const isAdmin = adminDoc.exists && adminDoc.data()?.isDev === true;

  if (!profileSnap.exists && !isAdmin) {
    throw new HttpsError("not-found", "Student profile not found.");
  }

  const profileData = profileSnap.exists ? (profileSnap.data() as any) : {};
  const teacherIds: string[] = profileData?.teacherIds || [];
  if (!isAdmin && !teacherIds.includes(teacherId)) {
    throw new HttpsError("permission-denied", "You do not manage this student.");
  }

  try {
    // 1. Delete all sub-collections under student_profiles/{studentId}
    const subCollections = ['messages', 'notifications'];
    for (const sub of subCollections) {
      const subRef = db.collection(`student_profiles/${studentId}/${sub}`);
      const docs = await subRef.listDocuments();
      if (docs.length > 0) {
        const batch = db.batch();
        docs.forEach(d => batch.delete(d));
        await batch.commit();
      }
    }

    // 2. Delete the student_profiles document itself
    await db.doc(`student_profiles/${studentId}`).delete();

    // 3. Remove student from all classes they belong to
    const classIds: string[] = profileData?.classIds || [];
    if (classIds.length > 0) {
      const classBatch = db.batch();
      for (const classId of classIds) {
        const classRef = db.doc(`classes/${classId}`);
        classBatch.update(classRef, {
          studentIds: admin.firestore.FieldValue.arrayRemove(studentId),
        });
      }
      await classBatch.commit();
    }

    // 4. Delete the Firebase Auth user
    try {
      await admin.auth().deleteUser(studentId);
    } catch (e: any) {
      // If auth user doesn't exist, continue (profile already deleted)
      if (e.code !== 'auth/user-not-found') throw e;
    }

    return { success: true };
  } catch (e: any) {
    if (e instanceof HttpsError) throw e;
    console.error("deleteStudentAccount error:", e);
    throw new HttpsError("internal", e.message || "Failed to delete student account.");
  }
});

export const resetStudentPassword = onCall({ region: "us-central1", cors: true, memory: "512MiB" }, async (request) => {
  try {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Must be logged in to reset passwords.");
    }
    const { studentId } = request.data;
    if (!studentId) {
      throw new HttpsError("invalid-argument", "Missing studentId");
    }

    const db = getFirestore("(default)");
    
    // Verify ownership
    const profileSnap = await db.collection("student_profiles").doc(studentId).get();
    if (!profileSnap.exists) {
      throw new HttpsError("not-found", "Student not found");
    }
    const profile = profileSnap.data();
    if (!profile?.teacherIds?.includes(request.auth.uid)) {
      throw new HttpsError("permission-denied", "You don't have permission to modify this student.");
    }

    // Generate random secure password (e.g., 6 chars)
    const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let tempPassword = "";
    for (let i = 0; i < 6; i++) {
      tempPassword += chars.charAt(Math.floor(Math.random() * chars.length));
    }

    await admin.auth().updateUser(studentId, {
      password: tempPassword,
    });

    return { tempPassword };
  } catch (e: any) {
    if (e instanceof HttpsError) throw e;
    console.error("resetStudentPassword error:", e);
    throw new HttpsError("internal", e.message || "Failed to reset password.");
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// adminGenerateCustomToken
// Returns a custom auth token to allow a Super Admin to impersonate a user.
// ─────────────────────────────────────────────────────────────────────────────
export const adminGenerateCustomToken = onCall({ region: "us-central1", cors: true, memory: "256MiB" }, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Must be signed in.");
  }

  const db = getFirestore("(default)");
  const adminDoc = await db.collection("admins").doc(request.auth.uid).get();
  if (!adminDoc.exists || adminDoc.data()?.isDev !== true) {
    throw new HttpsError("permission-denied", "Only Super Admins can generate custom tokens.");
  }

  const { targetUid } = request.data;
  if (!targetUid) {
    throw new HttpsError("invalid-argument", "Missing targetUid.");
  }

  try {
    const customToken = await admin.auth().createCustomToken(targetUid);
    return { token: customToken };
  } catch (e: any) {
    console.error("Error generating custom token:", e);
    throw new HttpsError("internal", e.message || "Failed to generate token.");
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// adminUpdateStudentAssignments
// Allows a Super Admin to override a student's classIds and teacherIds directly.
// ─────────────────────────────────────────────────────────────────────────────
export const adminUpdateStudentAssignments = onCall({ region: "us-central1", cors: true, memory: "512MiB" }, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Must be signed in.");
  }

  const db = getFirestore("(default)");
  const adminDoc = await db.collection("admins").doc(request.auth.uid).get();
  if (!adminDoc.exists || adminDoc.data()?.isDev !== true) {
    throw new HttpsError("permission-denied", "Only Super Admins can update assignments.");
  }

  const { studentId, teacherIds, classIds } = request.data as {
    studentId: string;
    teacherIds?: string[];
    classIds?: string[];
  };

  if (!studentId || (!teacherIds && !classIds)) {
    throw new HttpsError("invalid-argument", "Missing parameters.");
  }

  try {
    const profileRef = db.doc(`student_profiles/${studentId}`);
    
    // Check old classIds to update classes collections if needed
    const oldProfile = await profileRef.get();
    if (!oldProfile.exists) {
      throw new HttpsError("not-found", "Student not found.");
    }
    const oldClassIds = oldProfile.data()?.classIds || [];
    
    const batch = db.batch();
    const updateData: any = {};
    if (teacherIds !== undefined) updateData.teacherIds = teacherIds;
    if (classIds !== undefined) updateData.classIds = classIds;

    if (Object.keys(updateData).length > 0) {
      batch.update(profileRef, updateData);
    }

    if (classIds !== undefined) {
      // Remove student from removed classes
      for (const cid of oldClassIds) {
        if (!classIds.includes(cid)) {
          batch.update(db.doc(`classes/${cid}`), {
            studentIds: admin.firestore.FieldValue.arrayRemove(studentId)
          });
        }
      }
      // Add student to new classes
      for (const cid of classIds) {
        if (!oldClassIds.includes(cid)) {
          batch.update(db.doc(`classes/${cid}`), {
            studentIds: admin.firestore.FieldValue.arrayUnion(studentId)
          });
        }
      }
    }

    await batch.commit();

    return { success: true };
  } catch (e: any) {
    console.error("Error updating assignments:", e);
    throw new HttpsError("internal", e.message || "Failed to update assignments.");
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// adminListAllStudents
// Fetches all students from Firebase Auth. Super Admins only.
// ─────────────────────────────────────────────────────────────────────────────
export const adminListAllStudents = onCall({ region: "us-central1", cors: true, memory: "512MiB" }, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Must be signed in.");
  }
  
  const db = getFirestore("(default)");
  const adminDoc = await db.collection("admins").doc(request.auth.uid).get();
  if (!adminDoc.exists || adminDoc.data()?.isDev !== true) {
    throw new HttpsError("permission-denied", "Only Super Admins can list all students.");
  }

  try {
    let students: any[] = [];
    let pageToken: string | undefined;

    // Fetch up to 1000 users. In the future, this can be paginated.
    const listUsersResult = await admin.auth().listUsers(1000, pageToken);
    
    // Fetch all student profiles for fast mapping
    const profilesSnap = await db.collection("student_profiles").get();
    const profilesMap = new Map();
    profilesSnap.docs.forEach((doc) => {
      profilesMap.set(doc.id, doc.data());
    });

    listUsersResult.users.forEach((userRecord) => {
      if (userRecord.email && userRecord.email.endsWith('@student.local')) {
        const profile = profilesMap.get(userRecord.uid) || {};
        students.push({
          uid: userRecord.uid,
          email: userRecord.email,
          displayName: userRecord.displayName || null,
          username: profile.username || null,
          name: profile.name || null,
          realName: profile.realName || null,
          teacherIds: profile.teacherIds || [],
          classIds: profile.classIds || [],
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

// ─────────────────────────────────────────────────────────────────────────────
// onStudentJoinedQuiz
// Triggers when a new student document is created in active_quizzes/{quizId}/students subcollection,
// tracks student count milestones, and sends in-app & push notifications to the teacher.
// ─────────────────────────────────────────────────────────────────────────────
export const onStudentJoinedQuiz = onDocumentCreated({
  document: "active_quizzes/{quizId}/students/{studentId}",
  database: "(default)"
}, async (event) => {
  const snapshot = event.data;
  if (!snapshot) return;

  const studentData = snapshot.data() || {};
  if (studentData.retakeGranted) {
    console.log("Retake granted document creation — skipping student joined notification.");
    return;
  }
  const quizId = event.params.quizId;
  const db = getFirestore("(default)");

  const quizRef = db.collection("active_quizzes").doc(quizId);
  const quizSnap = await quizRef.get();
  if (!quizSnap.exists) return;

  const quizData = quizSnap.data() || {};
  const teacherId = quizData.teacherId;
  if (!teacherId) return;

  const studentName = studentData.name || studentData.realName || "A student";
  const subjectPart = quizData.subject ? ` (${quizData.subject})` : '';
  const assignmentName = `${quizData.topic || 'Untitled'}${subjectPart}`;
  const isLiveQuiz = quizData.mode !== 'student-paced';

  // Count total students in subcollection
  const studentsSnap = await db.collection("active_quizzes").doc(quizId).collection("students").get();
  const currentCount = studentsSnap.docs.length;
  const expected = quizData.expectedStudentCount || 0;

  const milestones = [1, 5, 10, 15, 20, 25, 30, 40, 50, 75, 100];
  const isAllJoined = expected > 0 && currentCount >= expected;
  const crossedMilestone = milestones.includes(currentCount);

  let message = "";
  let title = isLiveQuiz ? "Live Quiz Alert" : "Homework Update";

  if (currentCount === 1) {
    message = isLiveQuiz 
      ? `${studentName} joined your live quiz: ${assignmentName}!`
      : `${studentName} started your homework assignment: ${assignmentName}${expected > 0 ? ` (1 out of ${expected} students)` : ''}.`;
  } else if (isAllJoined) {
    message = isLiveQuiz
      ? `All ${expected} students have joined your live quiz: ${assignmentName}!`
      : `All ${expected} students have started your homework assignment: ${assignmentName}!`;
  } else if (crossedMilestone) {
    message = isLiveQuiz
      ? `${currentCount}${expected > 0 ? ` out of ${expected}` : ''} students have joined your live quiz: ${assignmentName}!`
      : `${currentCount}${expected > 0 ? ` out of ${expected}` : ''} students have started your homework assignment: ${assignmentName}!`;
  }

  if (message) {
    const notifRef = db.collection("users").doc(teacherId).collection("notifications").doc();
    await notifRef.set({
      title,
      message,
      link: isLiveQuiz ? `/?tab=resources&pin=${quizId}` : `/?tab=active_assignments`,
      actionType: isLiveQuiz ? "live_quiz_joined" : "student_joined",
      read: false,
      createdAt: new Date().toISOString()
    });
    
    console.log(`Notification created for teacher ${teacherId}. Message: ${message}`);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// onStudentCompletedQuiz
// Triggers when a student progress document is updated in subcollection and completed === true
// ─────────────────────────────────────────────────────────────────────────────
export const onStudentCompletedQuiz = onDocumentUpdated({
  document: "active_quizzes/{quizId}/students/{studentId}",
  database: "(default)"
}, async (event) => {
  const snapshot = event.data;
  if (!snapshot) return;

  const beforeStudent = snapshot.before.data() || {};
  const afterStudent = snapshot.after.data() || {};

  // Only trigger if completed flipped to true
  if (afterStudent.completed !== true || beforeStudent.completed === true) {
    return;
  }

  const quizId = event.params.quizId;
  const db = getFirestore("(default)");

  const quizRef = db.collection("active_quizzes").doc(quizId);
  const quizSnap = await quizRef.get();
  if (!quizSnap.exists) return;

  const quizData = quizSnap.data() || {};
  const teacherId = quizData.teacherId;
  if (!teacherId) return;

  const studentName = afterStudent.name || afterStudent.realName || "A student";
  const score = afterStudent.score || 0;
  const totalQuestions = quizData.quiz?.length || quizData.questions?.length || 0;
  
  let subjectPart = quizData.subject ? ` (${quizData.subject})` : '';
  let assignmentName = `${quizData.topic || 'Untitled'}${subjectPart}`;

  const notifRef = db.collection("users").doc(teacherId).collection("notifications").doc();
  await notifRef.set({
    title: "Assignment Completed",
    message: `${studentName} completed ${assignmentName} with a score of ${score}/${totalQuestions}.`,
    actionType: "quiz_completed",
    link: `/?tab=active_assignments`,
    read: false,
    createdAt: new Date().toISOString()
  });

  console.log(`Created completion notification for teacher ${teacherId}: ${studentName}`);
});

// ─────────────────────────────────────────────────────────────────────────────
// onLessonPlanSubmitted
// Triggers when a teacher submits or resubmits a lesson plan to schools/{schoolId}/submitted_plans/{planId}.
// Automatically resolves all Headteachers / School Admins and sends high-priority FCM push
// and in-app notifications with deep-links to the NaCCA Vetting Queue.
// ─────────────────────────────────────────────────────────────────────────────
export const onLessonPlanSubmitted = onDocumentWritten({
  document: "schools/{schoolId}/submitted_plans/{planId}",
  database: "(default)"
}, async (event) => {
  const snapshot = event.data;
  if (!snapshot) return;

  const afterData = snapshot.after.data();
  if (!afterData) return; // Deleted document

  const beforeData = snapshot.before?.data();
  
  // Only trigger if status is 'submitted' or 'pending' (either new doc or newly submitted/resubmitted)
  const isSubmittedNow = afterData.status === 'submitted' || afterData.status === 'pending';
  const wasAlreadySubmitted = beforeData?.status === 'submitted' && beforeData?.submittedAt === afterData.submittedAt;
  if (!isSubmittedNow || wasAlreadySubmitted) {
    return;
  }

  const { schoolId, planId } = event.params;
  const db = getFirestore("(default)");

  const teacherName = afterData.teacherName || afterData.teacherEmail || "A teacher";
  const teacherId = afterData.teacherId;
  const topic = afterData.topic || "Untitled Lesson Plan";
  const gradeLevel = afterData.gradeLevel || "Lesson Plan";
  const subject = afterData.subject || "";
  const isRevised = !!afterData.isRevised;

  const title = isRevised ? "🔁 Revised Lesson Plan Submitted" : "📄 New Lesson Plan Submitted";
  const message = isRevised
    ? `${teacherName} resubmitted a revised lesson plan on "${topic}" (${gradeLevel}) for NaCCA vetting.`
    : `${teacherName} submitted a new lesson plan on "${topic}" (${gradeLevel}) for NaCCA vetting & approval.`;
  const link = `/?portal=admin&tab=vetting&planId=${planId}`;

  // Find all headteachers/admins for this school
  const headteacherUids = new Set<string>();

  try {
    const schoolSnap = await db.collection("schools").doc(schoolId).get();
    if (schoolSnap.exists) {
      const sd = schoolSnap.data() || {};
      if (sd.ownerId) headteacherUids.add(sd.ownerId);
      if (sd.adminUid) headteacherUids.add(sd.adminUid);
      if (sd.headteacherId) headteacherUids.add(sd.headteacherId);
      if (sd.headteacherUid) headteacherUids.add(sd.headteacherUid);

      if (sd.adminEmail) {
        const adminEmailQuery = await db.collection("users").where("email", "==", sd.adminEmail.toLowerCase().trim()).get();
        adminEmailQuery.forEach(doc => headteacherUids.add(doc.id));
      }
    }

    // Query users in this school marked as headteachers or admins
    const [htSnap1, htSnap2] = await Promise.all([
      db.collection("users").where("school_id", "==", schoolId).get(),
      db.collection("users").where("schoolId", "==", schoolId).get()
    ]);

    const checkAndAddHeadteacher = (docSnap: any) => {
      const ud = docSnap.data();
      if (ud.isHeadteacher === true || ud.role === "headteacher" || ud.role === "admin" || ud.isAdmin === true) {
        headteacherUids.add(docSnap.id);
      }
    };

    htSnap1.forEach(checkAndAddHeadteacher);
    htSnap2.forEach(checkAndAddHeadteacher);
  } catch (err) {
    console.error("Error resolving headteachers for school:", schoolId, err);
  }

  // Filter out the teacher who submitted it
  if (teacherId) {
    headteacherUids.delete(teacherId);
  }

  console.log(`Found ${headteacherUids.size} headteachers to notify for plan ${planId} in school ${schoolId}`);

  // Create notifications and send FCM push for each headteacher
  for (const htUid of headteacherUids) {
    try {
      // 1. Create in-app notification in users/{htUid}/notifications
      const notifRef = db.collection("users").doc(htUid).collection("notifications").doc();
      await notifRef.set({
        title,
        message,
        link,
        actionType: "plan_submitted",
        planId,
        schoolId,
        teacherId: teacherId || null,
        topic,
        gradeLevel,
        subject,
        read: false,
        createdAt: new Date().toISOString()
      });

      // 2. Look up FCM token for push notification
      const userDoc = await db.collection("users").doc(htUid).get();
      const userData = userDoc.data();
      if (userData && userData.fcmToken) {
        const payload: any = {
          token: userData.fcmToken,
          notification: {
            title,
            body: message
          },
          data: {
            preventClientSave: "true",
            actionType: "plan_submitted",
            link,
            planId,
            schoolId
          },
          webpush: {
            fcmOptions: {
              link
            },
            notification: {
              title,
              body: message,
              icon: "/icon-192.png",
              badge: "/icon-192.png",
              tag: `vetting-${planId}`,
              actions: [
                {
                  action: "vet",
                  title: "Inspect & Vet Plan"
                }
              ]
            }
          }
        };

        await admin.messaging().send(payload);
        console.log(`Push notification sent successfully to headteacher ${htUid}`);
      }
    } catch (notifErr) {
      console.error(`Error notifying headteacher ${htUid}:`, notifErr);
    }
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// onLessonPlanVetted
// Triggers when a headteacher approves or rejects a submitted lesson plan,
// sending an in-app and push notification back to the teacher.
// ─────────────────────────────────────────────────────────────────────────────
export const onLessonPlanVetted = onDocumentUpdated({
  document: "schools/{schoolId}/submitted_plans/{planId}",
  database: "(default)"
}, async (event) => {
  const snapshot = event.data;
  if (!snapshot) return;

  const before = snapshot.before.data() || {};
  const after = snapshot.after.data() || {};

  // Only trigger on status transition to approved or rejected
  if (before.status === after.status) return;
  if (after.status !== "approved" && after.status !== "rejected") return;

  const teacherId = after.teacherId;
  if (!teacherId) return;

  const isApproved = after.status === "approved";
  const topic = after.topic || "Lesson Plan";
  const title = isApproved ? "✅ Lesson Plan Approved & Stamped" : "⚠️ Lesson Plan Revision Requested";
  const message = isApproved
    ? `Your lesson plan on "${topic}" has been vetted and officially approved by your Headteacher.`
    : `Your lesson plan on "${topic}" requires revisions before approval. Please review the feedback.`;
  const link = `/?mode=planner&submittedPlanId=${event.params.planId}`;

  const db = getFirestore("(default)");
  try {
    const notifRef = db.collection("users").doc(teacherId).collection("notifications").doc();
    await notifRef.set({
      title,
      message,
      link,
      actionType: isApproved ? "plan_approved" : "plan_rejected",
      planId: event.params.planId,
      read: false,
      createdAt: new Date().toISOString()
    });

    const userDoc = await db.collection("users").doc(teacherId).get();
    const userData = userDoc.data();
    if (userData && userData.fcmToken) {
      await admin.messaging().send({
        token: userData.fcmToken,
        notification: {
          title,
          body: message
        },
        data: {
          preventClientSave: "true",
          actionType: isApproved ? "plan_approved" : "plan_rejected",
          link
        },
        webpush: {
          fcmOptions: {
            link
          },
          notification: {
            title,
            body: message,
            icon: "/icon-192.png",
            badge: "/icon-192.png",
            tag: `vetting-result-${event.params.planId}`
          }
        }
      });
      console.log(`Push notification sent to teacher ${teacherId} for vetted plan.`);
    }
  } catch (err) {
    console.error("Error notifying teacher of vetting outcome:", err);
  }
});
