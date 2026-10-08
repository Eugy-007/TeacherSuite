"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.onLessonPlanVetted = exports.onLessonPlanSubmitted = exports.onStudentCompletedQuiz = exports.onStudentJoinedQuiz = exports.adminListAllStudents = exports.adminUpdateStudentAssignments = exports.adminGenerateCustomToken = exports.resetStudentPassword = exports.deleteStudentAccount = exports.updateStudentAccount = exports.createStudentAccount = exports.onNotificationCreated = exports.adminUpdateRemoteConfig = exports.debugNotifs = exports.processScheduledBroadcasts = exports.createBroadcast = exports.redeemPromoCode = exports.proxyGeminiCall = exports.diagnosticDump = exports.migrateAllDataToDefault = exports.buildLessonPlanWithRAG = void 0;
const https_1 = require("firebase-functions/v2/https");
const https_2 = require("firebase-functions/v2/https");
const scheduler_1 = require("firebase-functions/v2/scheduler");
const firestore_1 = require("firebase-functions/v2/firestore");
const admin = require("firebase-admin");
const firestore_2 = require("firebase-admin/firestore");
const remote_config_1 = require("firebase-admin/remote-config");
const discoveryengine_1 = require("@google-cloud/discoveryengine");
const genai_1 = require("@google/genai");
const params_1 = require("firebase-functions/params");
const geminiApiKey = (0, params_1.defineSecret)("GEMINI_API_KEY");
admin.initializeApp();
const PROJECT_ID = "my-school-system-de2e7";
const LOCATION = "eu";
const ENGINE_ID = "fc6c6f08-bbe8-42f4-bfca-c8d7dc818b04";
const discoveryEngineClient = new discoveryengine_1.SearchServiceClient({
    apiEndpoint: "eu-discoveryengine.googleapis.com",
});
exports.buildLessonPlanWithRAG = (0, https_1.onCall)({ region: "us-central1", cors: true, secrets: [geminiApiKey], memory: "1GiB" }, async (request) => {
    var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p, _q, _r, _s, _t, _u, _v, _w, _x, _y, _z, _0, _1, _2, _3, _4, _5, _6, _7, _8, _9, _10, _11, _12, _13, _14, _15, _16, _17, _18, _19, _20, _21, _22, _23, _24, _25;
    const apiKey = geminiApiKey.value() || process.env.GEMINI_API_KEY || "";
    const ai = new genai_1.GoogleGenAI({ apiKey });
    const { topic, gradeLevel, subject, duration, customPrompt, customModel } = request.data;
    const grade = gradeLevel || request.data.grade;
    if (!topic || !grade || !subject) {
        throw new https_1.HttpsError("invalid-argument", "Missing topic, grade, or subject");
    }
    let ragContext = "";
    const sourceFiles = [];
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
                    const client = path.includes('/global/') ? new discoveryengine_1.SearchServiceClient() : discoveryEngineClient;
                    const [response] = await client.search(Object.assign({ servingConfig: path }, searchOptions));
                    searchResponse = response;
                    successPath = path;
                    break; // Success!
                }
                catch (e) {
                    // Soft fail to next path
                    continue;
                }
            }
            if (searchResponse && searchResponse.length > 0) {
                searchResponse.forEach((result) => {
                    var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l;
                    const doc = result.document;
                    if (doc) {
                        const uri = ((_c = (_b = (_a = doc.derivedStructData) === null || _a === void 0 ? void 0 : _a.fields) === null || _b === void 0 ? void 0 : _b.link) === null || _c === void 0 ? void 0 : _c.stringValue) || doc.name || "Unknown PDF";
                        if (!sourceFiles.includes(uri)) {
                            sourceFiles.push(uri);
                        }
                        if ((_g = (_f = (_e = (_d = doc.derivedStructData) === null || _d === void 0 ? void 0 : _d.fields) === null || _e === void 0 ? void 0 : _e.extractive_answers) === null || _f === void 0 ? void 0 : _f.listValue) === null || _g === void 0 ? void 0 : _g.values) {
                            isGrounded = true;
                            const answers = doc.derivedStructData.fields.extractive_answers.listValue.values;
                            answers.forEach((ans) => {
                                var _a, _b, _c;
                                ragContext += (((_c = (_b = (_a = ans.structValue) === null || _a === void 0 ? void 0 : _a.fields) === null || _b === void 0 ? void 0 : _b.content) === null || _c === void 0 ? void 0 : _c.stringValue) || "") + "\n";
                            });
                        }
                        else if ((_l = (_k = (_j = (_h = doc.derivedStructData) === null || _h === void 0 ? void 0 : _h.fields) === null || _j === void 0 ? void 0 : _j.snippets) === null || _k === void 0 ? void 0 : _k.listValue) === null || _l === void 0 ? void 0 : _l.values) {
                            isGrounded = true;
                            const snippets = doc.derivedStructData.fields.snippets.listValue.values;
                            snippets.forEach((snip) => {
                                var _a, _b, _c;
                                ragContext += (((_c = (_b = (_a = snip.structValue) === null || _a === void 0 ? void 0 : _a.fields) === null || _b === void 0 ? void 0 : _b.snippet) === null || _c === void 0 ? void 0 : _c.stringValue) || "") + "\n";
                            });
                        }
                    }
                });
                if (successPath) {
                    console.log(`Successfully queried Discovery Engine at path: ${successPath}`);
                }
            }
        }
        catch (discoveryErr) {
            console.warn("Discovery Engine query failed or unavailable, falling back to direct curriculum synthesis:", discoveryErr === null || discoveryErr === void 0 ? void 0 : discoveryErr.message);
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
                    type: genai_1.Type.OBJECT,
                    properties: {
                        header: {
                            type: genai_1.Type.OBJECT,
                            properties: {
                                strand: { type: genai_1.Type.STRING },
                                sub_strand: { type: genai_1.Type.STRING },
                                content_standard: { type: genai_1.Type.STRING },
                                indicator: { type: genai_1.Type.STRING },
                                performance_indicator: { type: genai_1.Type.STRING },
                                exemplars: { type: genai_1.Type.STRING },
                                competencies: { type: genai_1.Type.ARRAY, items: { type: genai_1.Type.STRING } },
                                tlms: { type: genai_1.Type.STRING },
                                references: { type: genai_1.Type.STRING },
                                cross_cutting_issues: { type: genai_1.Type.STRING }
                            },
                            required: ["strand", "sub_strand", "indicator", "exemplars", "competencies"]
                        },
                        learningObjectives: { type: genai_1.Type.ARRAY, items: { type: genai_1.Type.STRING } },
                        keyVocabulary: { type: genai_1.Type.ARRAY, items: { type: genai_1.Type.STRING } },
                        resources: { type: genai_1.Type.ARRAY, items: { type: genai_1.Type.STRING } },
                        assessment: { type: genai_1.Type.STRING },
                        phases: {
                            type: genai_1.Type.OBJECT,
                            properties: {
                                phase1_starter: {
                                    type: genai_1.Type.OBJECT,
                                    properties: {
                                        teacher: { type: genai_1.Type.STRING },
                                        learner: { type: genai_1.Type.STRING },
                                        resources: { type: genai_1.Type.STRING }
                                    },
                                    required: ["teacher", "learner", "resources"]
                                },
                                phase2_main: {
                                    type: genai_1.Type.OBJECT,
                                    properties: {
                                        teacher: { type: genai_1.Type.STRING },
                                        learner: { type: genai_1.Type.STRING },
                                        resources: { type: genai_1.Type.STRING }
                                    },
                                    required: ["teacher", "learner", "resources"]
                                },
                                phase3_plenary: {
                                    type: genai_1.Type.OBJECT,
                                    properties: {
                                        teacher: { type: genai_1.Type.STRING },
                                        learner: { type: genai_1.Type.STRING },
                                        resources: { type: genai_1.Type.STRING }
                                    },
                                    required: ["teacher", "learner", "resources"]
                                }
                            },
                            required: ["phase1_starter", "phase2_main", "phase3_plenary"]
                        },
                        differentiation: {
                            type: genai_1.Type.OBJECT,
                            properties: {
                                low: { type: genai_1.Type.STRING },
                                medium: { type: genai_1.Type.STRING },
                                high: { type: genai_1.Type.STRING }
                            },
                            required: ["low", "medium", "high"]
                        },
                        teacherReflection: {
                            type: genai_1.Type.OBJECT,
                            properties: {
                                wentWell: { type: genai_1.Type.STRING },
                                challenges: { type: genai_1.Type.STRING },
                                extraSupport: { type: genai_1.Type.STRING }
                            },
                            required: ["wentWell", "challenges", "extraSupport"]
                        }
                    },
                    required: ["header", "phases", "differentiation"]
                }
            }
        });
        let rawOutput = {};
        if (aiResponse.text) {
            rawOutput = JSON.parse(aiResponse.text);
        }
        // 3. Map back to LessonPlan React State
        let resolvedExemplars = (((_a = rawOutput.header) === null || _a === void 0 ? void 0 : _a.exemplars) || "").trim();
        if (!resolvedExemplars || resolvedExemplars.toLowerCase() === 'not specified') {
            const parts = [];
            const learner = (_c = (_b = rawOutput.phases) === null || _b === void 0 ? void 0 : _b.phase2_main) === null || _c === void 0 ? void 0 : _c.learner;
            const teacher = (_e = (_d = rawOutput.phases) === null || _d === void 0 ? void 0 : _d.phase2_main) === null || _e === void 0 ? void 0 : _e.teacher;
            const obj = (_f = rawOutput.learningObjectives) === null || _f === void 0 ? void 0 : _f[0];
            if (learner && learner.trim().length > 5) {
                const cleanLearner = learner.replace(/^Phase\s*\d+:?\s*/i, '').trim();
                parts.push(`1. Guide learners with realia/concrete materials to investigate ${topic} (${cleanLearner.split('.')[0] || cleanLearner}).`);
            }
            else if (obj) {
                parts.push(`1. Introduce and explore ${topic} using concrete learning materials (${obj.split('.')[0] || obj}).`);
            }
            else {
                parts.push(`1. Guide learners through hands-on demonstration and exploration of ${topic}.`);
            }
            if (teacher && teacher.trim().length > 5) {
                const cleanTeacher = teacher.replace(/^Phase\s*\d+:?\s*/i, '').trim();
                parts.push(`2. In small groups or pairs, learners engage in collaborative guided tasks: ${cleanTeacher.split('.')[0] || cleanTeacher}.`);
            }
            else {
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
            strand: ((_g = rawOutput.header) === null || _g === void 0 ? void 0 : _g.strand) || "",
            subStrand: ((_h = rawOutput.header) === null || _h === void 0 ? void 0 : _h.sub_strand) || "",
            contentStandard: ((_j = rawOutput.header) === null || _j === void 0 ? void 0 : _j.content_standard) || ((_k = rawOutput.header) === null || _k === void 0 ? void 0 : _k.indicator) || "",
            indicator: ((_l = rawOutput.header) === null || _l === void 0 ? void 0 : _l.indicator) || "",
            performanceIndicator: ((_m = rawOutput.header) === null || _m === void 0 ? void 0 : _m.performance_indicator) || (rawOutput.learningObjectives || []).join("; "),
            exemplars: resolvedExemplars,
            coreCompetencies: (((_o = rawOutput.header) === null || _o === void 0 ? void 0 : _o.competencies) || []).join(", "),
            tlms: ((_p = rawOutput.header) === null || _p === void 0 ? void 0 : _p.tlms) || (rawOutput.resources || []).join(", "),
            references: ((_q = rawOutput.header) === null || _q === void 0 ? void 0 : _q.references) || "NaCCA Ghanaian National Curriculum Framework",
            crossCuttingIssues: ((_r = rawOutput.header) === null || _r === void 0 ? void 0 : _r.cross_cutting_issues) || "",
            keywords: rawOutput.keyVocabulary || [],
            learningObjectives: rawOutput.learningObjectives || (((_s = rawOutput.header) === null || _s === void 0 ? void 0 : _s.indicator) ? [rawOutput.header.indicator] : [topic]),
            keyVocabulary: rawOutput.keyVocabulary || [],
            resources: rawOutput.resources || [],
            phases: {
                starter: {
                    teacherActivities: ((_u = (_t = rawOutput.phases) === null || _t === void 0 ? void 0 : _t.phase1_starter) === null || _u === void 0 ? void 0 : _u.teacher) || "",
                    learnerActivities: ((_w = (_v = rawOutput.phases) === null || _v === void 0 ? void 0 : _v.phase1_starter) === null || _w === void 0 ? void 0 : _w.learner) || "",
                    resources: ((_y = (_x = rawOutput.phases) === null || _x === void 0 ? void 0 : _x.phase1_starter) === null || _y === void 0 ? void 0 : _y.resources) || ""
                },
                mainActivity: {
                    teacherActivities: ((_0 = (_z = rawOutput.phases) === null || _z === void 0 ? void 0 : _z.phase2_main) === null || _0 === void 0 ? void 0 : _0.teacher) || "",
                    learnerActivities: ((_2 = (_1 = rawOutput.phases) === null || _1 === void 0 ? void 0 : _1.phase2_main) === null || _2 === void 0 ? void 0 : _2.learner) || "",
                    resources: ((_4 = (_3 = rawOutput.phases) === null || _3 === void 0 ? void 0 : _3.phase2_main) === null || _4 === void 0 ? void 0 : _4.resources) || ""
                },
                plenary: {
                    teacherActivities: ((_6 = (_5 = rawOutput.phases) === null || _5 === void 0 ? void 0 : _5.phase3_plenary) === null || _6 === void 0 ? void 0 : _6.teacher) || "",
                    learnerActivities: ((_8 = (_7 = rawOutput.phases) === null || _7 === void 0 ? void 0 : _7.phase3_plenary) === null || _8 === void 0 ? void 0 : _8.learner) || "",
                    resources: ((_10 = (_9 = rawOutput.phases) === null || _9 === void 0 ? void 0 : _9.phase3_plenary) === null || _10 === void 0 ? void 0 : _10.resources) || ""
                }
            },
            teacherReflection: {
                wentWell: "",
                challenges: "",
                extraSupport: ""
            },
            differentiation: {
                low: ((_11 = rawOutput.differentiation) === null || _11 === void 0 ? void 0 : _11.low) || "Provide concrete manipulatives and simplified scaffolding.",
                medium: ((_12 = rawOutput.differentiation) === null || _12 === void 0 ? void 0 : _12.medium) || "Standard core tasks and collaborative peer exercises.",
                high: ((_13 = rawOutput.differentiation) === null || _13 === void 0 ? void 0 : _13.high) || "Extension tasks with inquiry and advanced problem-solving."
            },
            introduction: ((_15 = (_14 = rawOutput.phases) === null || _14 === void 0 ? void 0 : _14.phase1_starter) === null || _15 === void 0 ? void 0 : _15.teacher) || "",
            mainActivity: ((_17 = (_16 = rawOutput.phases) === null || _16 === void 0 ? void 0 : _16.phase2_main) === null || _17 === void 0 ? void 0 : _17.teacher) || "",
            plenary: ((_19 = (_18 = rawOutput.phases) === null || _18 === void 0 ? void 0 : _18.phase3_plenary) === null || _19 === void 0 ? void 0 : _19.teacher) || "",
            assessment: rawOutput.assessment || ((_21 = (_20 = rawOutput.phases) === null || _20 === void 0 ? void 0 : _20.phase3_plenary) === null || _21 === void 0 ? void 0 : _21.teacher) || "",
            crossCurriculaLinks: ((_22 = rawOutput.header) === null || _22 === void 0 ? void 0 : _22.cross_cutting_issues) || "",
            rubric: []
        };
        return {
            rag_context: ragContext,
            generated_plan: mappedPlan,
            metadata: {
                source_files: sourceFiles,
                grounded: (_24 = (_23 = rawOutput.metadata) === null || _23 === void 0 ? void 0 : _23.grounded) !== null && _24 !== void 0 ? _24 : isGrounded
            }
        };
    }
    catch (error) {
        console.error("Discovery Engine Error:", error);
        if (error instanceof https_1.HttpsError) {
            throw error;
        }
        if (error.code === 7 || ((_25 = error.message) === null || _25 === void 0 ? void 0 : _25.includes('permission'))) {
            throw new https_1.HttpsError("permission-denied", "Google Cloud IAM permissions error. Check the bucket and Discovery Engine roles.");
        }
        throw new https_1.HttpsError("internal", error.message || "Failed to orchestrate lesson plan");
    }
});
exports.migrateAllDataToDefault = (0, https_2.onRequest)({ region: "us-central1", timeoutSeconds: 540, memory: "1GiB" }, async (req, res) => {
    try {
        const aiDb = (0, firestore_2.getFirestore)("ai-studio-4074cbb8-f53f-40e9-8128-a3ffddae0681");
        const defaultDb = (0, firestore_2.getFirestore)("(default)");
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
        const results = {};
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
                }
                else if (colName === "active_quizzes") {
                    const subSnap = await aiDb.collection(colName).doc(docSnap.id).collection("students").get();
                    for (const subDoc of subSnap.docs) {
                        await defaultDb.collection(colName).doc(docSnap.id).collection("students").doc(subDoc.id).set(subDoc.data(), { merge: true });
                    }
                }
                else if (colName === "interactive_modules") {
                    const subSnap = await aiDb.collection(colName).doc(docSnap.id).collection("students").get();
                    for (const subDoc of subSnap.docs) {
                        await defaultDb.collection(colName).doc(docSnap.id).collection("students").doc(subDoc.id).set(subDoc.data(), { merge: true });
                    }
                }
            }
            results[colName] = count;
        }
        res.json({ success: true, message: "All data successfully migrated to (default) database!", results });
    }
    catch (error) {
        console.error("Migration error:", error);
        res.status(500).json({ error: error.message });
    }
});
exports.diagnosticDump = exports.migrateAllDataToDefault;
exports.proxyGeminiCall = (0, https_1.onCall)({ region: "us-central1", cors: true, timeoutSeconds: 300, secrets: [geminiApiKey], memory: "2GiB" }, async (request) => {
    var _a;
    const apiKey = geminiApiKey.value() || process.env.GEMINI_API_KEY || "";
    const ai = new genai_1.GoogleGenAI({ apiKey });
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "User must be logged in to use Gemini");
    }
    const { model, contents, config } = request.data;
    if (!contents) {
        throw new https_1.HttpsError("invalid-argument", "Missing contents");
    }
    try {
        const response = await ai.models.generateContent({
            model: model || 'gemini-2.5-flash',
            contents,
            config
        });
        let output = null;
        const images = [];
        if (response.text) {
            output = response.text;
        }
        if (response.candidates) {
            for (const candidate of response.candidates) {
                for (const part of ((_a = candidate.content) === null || _a === void 0 ? void 0 : _a.parts) || []) {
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
    }
    catch (error) {
        console.error("proxyGeminiCall error:", error);
        throw new https_1.HttpsError("internal", error.message || "Failed to generate content");
    }
});
// ─── REDEEM PROMO / VOUCHER CODE ────────────────────────────────────────────
exports.redeemPromoCode = (0, https_1.onCall)({ region: "us-central1", cors: true }, async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "You must be logged in to redeem a code.");
    }
    const { code } = request.data;
    if (!code || typeof code !== "string") {
        throw new https_1.HttpsError("invalid-argument", "A voucher code is required.");
    }
    const db = (0, firestore_2.getFirestore)("(default)");
    const uid = request.auth.uid;
    const upperCode = code.trim().toUpperCase();
    const voucherRef = db.collection("vouchers").doc(upperCode);
    const userRef = db.collection("users").doc(uid);
    // Fetch the user's email BEFORE entering the transaction.
    // Calling admin.auth() inside runTransaction() is not allowed and causes silent failures.
    let userEmail = null;
    try {
        const userRecord = await admin.auth().getUser(uid);
        userEmail = userRecord.email || null;
    }
    catch (e) {
        console.warn("Could not fetch user email:", e);
    }
    try {
        const newExpiry = await db.runTransaction(async (transaction) => {
            const voucherSnap = await transaction.get(voucherRef);
            if (!voucherSnap.exists) {
                throw new https_1.HttpsError("not-found", "This code is invalid. Please double-check and try again.");
            }
            const voucherData = voucherSnap.data();
            if (voucherData.status === "Redeemed") {
                throw new https_1.HttpsError("already-exists", "This code has already been redeemed.");
            }
            // Determine expiry based on duration stored on the voucher document
            const now = new Date();
            let daysToAdd = 30; // Default: 1 Month
            const duration = voucherData.duration || "1 Month";
            if (duration.includes("Term")) {
                daysToAdd = 90; // ~1 school term
            }
            else if (duration.includes("Year")) {
                daysToAdd = 365; // 1 Academic Year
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
    }
    catch (error) {
        // Re-throw HttpsErrors as-is
        if (error instanceof https_1.HttpsError)
            throw error;
        console.error("redeemPromoCode error:", error);
        throw new https_1.HttpsError("internal", "An unexpected error occurred. Please try again.");
    }
});
// ─── BROADCAST GLOBAL NOTIFICATIONS ─────────────────────────────────────────
async function executeBroadcast(docId, data) {
    const db = (0, firestore_2.getFirestore)("(default)");
    const { title, body, targetAudience, targetUrl, imageUrl } = data;
    const usersSnap = await db.collection("users").get();
    const tokens = [];
    const uids = [];
    usersSnap.forEach(doc => {
        const userData = doc.data();
        if (targetAudience === "pro" && !userData.isPro)
            return;
        if (targetAudience === "free" && userData.isPro)
            return;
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
        }
        catch (e) {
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
            const payload = {
                tokens: batchTokens,
                notification: {
                    title,
                    body,
                },
                data: Object.assign({ preventClientSave: "true" }, (targetUrl ? { link: targetUrl } : {}))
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
        }
        catch (e) {
            console.error(`Error sending batch ${i / BATCH_SIZE}:`, e);
        }
    }
    await db.collection("broadcasts").doc(docId).update({
        status: "sent",
        results: { successCount, failureCount }
    });
}
exports.createBroadcast = (0, https_1.onCall)({ region: "us-central1", cors: true, memory: "1GiB" }, async (request) => {
    var _a;
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "User must be logged in.");
    }
    const db = (0, firestore_2.getFirestore)("(default)");
    const adminDoc = await db.collection("admins").doc(request.auth.uid).get();
    if (!adminDoc.exists || ((_a = adminDoc.data()) === null || _a === void 0 ? void 0 : _a.isDev) !== true) {
        throw new https_1.HttpsError("permission-denied", "Only administrators can create broadcasts.");
    }
    const { title, body, targetAudience = "all", targetUrl = null, imageUrl = null, scheduledTime = null } = request.data;
    if (!title || !body) {
        throw new https_1.HttpsError("invalid-argument", "Title and body are required.");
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
exports.processScheduledBroadcasts = (0, scheduler_1.onSchedule)({
    schedule: "every 5 minutes",
    region: "us-central1",
    memory: "1GiB"
}, async (event) => {
    const db = (0, firestore_2.getFirestore)("(default)");
    const now = admin.firestore.Timestamp.now();
    const pendingSnap = await db.collection("broadcasts")
        .where("status", "==", "pending")
        .where("scheduledTime", "<=", now)
        .get();
    for (const doc of pendingSnap.docs) {
        await executeBroadcast(doc.id, doc.data());
    }
});
exports.debugNotifs = (0, https_2.onRequest)({ region: "us-central1", cors: true }, async (req, res) => {
    try {
        const db = (0, firestore_2.getFirestore)("(default)");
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
        const docs = notifs.docs.map(d => (Object.assign({ id: d.id }, d.data())));
        res.json({ success: true, count: docs.length, docs });
    }
    catch (err) {
        res.status(500).json({ error: err.message, stack: err.stack });
    }
});
exports.adminUpdateRemoteConfig = (0, https_1.onCall)({ region: "us-central1", cors: true }, async (request) => {
    var _a, _b, _c;
    const email = (_a = request.auth) === null || _a === void 0 ? void 0 : _a.token.email;
    const isAdmin = email && (email.endsWith('@teachersuite.online') || email.endsWith('@teachersuite.app') || email === 'eugesilver3@gmail.com');
    if (!request.auth || !isAdmin) {
        throw new https_1.HttpsError('permission-denied', 'Only admins can update remote config.');
    }
    const { key, value } = request.data;
    if (!key) {
        throw new https_1.HttpsError('invalid-argument', 'Key is required');
    }
    const rc = (0, remote_config_1.getRemoteConfig)();
    let retries = 3;
    while (retries > 0) {
        try {
            const template = await rc.getTemplate();
            let stringValue = '';
            if (typeof value === 'boolean') {
                stringValue = value ? 'true' : 'false';
            }
            else if (typeof value === 'string') {
                stringValue = value;
            }
            else if (typeof value === 'number') {
                stringValue = value.toString();
            }
            else {
                stringValue = JSON.stringify(value);
            }
            let valueType = 'STRING';
            if (typeof value === 'boolean')
                valueType = 'BOOLEAN';
            else if (typeof value === 'number')
                valueType = 'NUMBER';
            else if (typeof value === 'object')
                valueType = 'JSON';
            template.parameters[key] = {
                defaultValue: {
                    value: stringValue
                },
                valueType
            };
            await rc.publishTemplate(template);
            return { success: true };
        }
        catch (error) {
            if (((_b = error === null || error === void 0 ? void 0 : error.errorInfo) === null || _b === void 0 ? void 0 : _b.code) === 'remote-config/failed-precondition' || ((_c = error === null || error === void 0 ? void 0 : error.message) === null || _c === void 0 ? void 0 : _c.includes('VERSION_MISMATCH'))) {
                retries--;
                if (retries === 0) {
                    console.error("Max retries reached for VERSION_MISMATCH:", error);
                    throw new https_1.HttpsError('internal', 'Failed to update remote config due to concurrent updates.');
                }
                // Wait briefly before retrying
                await new Promise(r => setTimeout(r, 500));
            }
            else {
                console.error("Error updating remote config:", error);
                throw new https_1.HttpsError('internal', 'Failed to update remote config.');
            }
        }
    }
    throw new https_1.HttpsError('internal', 'Failed to update remote config after all retries.');
});
exports.onNotificationCreated = (0, firestore_1.onDocumentCreated)({
    document: "users/{userId}/notifications/{notificationId}",
    database: "(default)"
}, async (event) => {
    const snapshot = event.data;
    if (!snapshot)
        return;
    const notif = snapshot.data();
    const userId = event.params.userId;
    const db = (0, firestore_2.getFirestore)("(default)");
    try {
        const userDoc = await db.collection("users").doc(userId).get();
        if (!userDoc.exists)
            return;
        const userData = userDoc.data();
        if (!userData || !userData.fcmToken)
            return;
        const payload = {
            token: userData.fcmToken,
            notification: {
                title: notif.title || "New Notification",
                body: notif.message || "",
            },
            data: Object.assign(Object.assign({ preventClientSave: "true" }, (notif.actionType ? { actionType: notif.actionType } : {})), (notif.link ? { link: notif.link } : {}))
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
    }
    catch (error) {
        console.error("Error sending push notification:", error);
    }
});
// ─────────────────────────────────────────────────────────────────────────────
// createStudentAccount
// Callable by a signed-in teacher to provision a Firebase Auth account for
// a new student and create their Firestore student_profile document.
// ─────────────────────────────────────────────────────────────────────────────
exports.createStudentAccount = (0, https_1.onCall)({ region: "us-central1", cors: true, memory: "512MiB" }, async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "Must be signed in.");
    }
    const teacherId = request.auth.uid;
    const { username, password, displayName, classId } = request.data;
    if (!username || !password || !displayName) {
        throw new https_1.HttpsError("invalid-argument", "username, password, and displayName are required.");
    }
    if (password.length < 6) {
        throw new https_1.HttpsError("invalid-argument", "Password must be at least 6 characters.");
    }
    const sanitizedUsername = username.toLowerCase().replace(/[^a-z0-9._-]/g, '');
    if (!sanitizedUsername) {
        throw new https_1.HttpsError("invalid-argument", "Username contains no valid characters.");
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
        }
        catch (e) {
            if (e.code === 'auth/email-already-exists') {
                throw new https_1.HttpsError("already-exists", `The username "${sanitizedUsername}" is already taken.`);
            }
            throw e;
        }
        const uid = userRecord.uid;
        const db = (0, firestore_2.getFirestore)("(default)");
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
    }
    catch (e) {
        if (e instanceof https_1.HttpsError)
            throw e;
        console.error("createStudentAccount error:", e);
        throw new https_1.HttpsError("internal", e.message || "Failed to create student account.");
    }
});
// ─────────────────────────────────────────────────────────────────────────────
// updateStudentAccount
// Callable by a signed-in teacher to update a student's Display Name and/or Password.
// ─────────────────────────────────────────────────────────────────────────────
exports.updateStudentAccount = (0, https_1.onCall)({ region: "us-central1", cors: true, memory: "512MiB" }, async (request) => {
    var _a;
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "Must be signed in.");
    }
    const teacherId = request.auth.uid;
    const { studentId, displayName, password } = request.data;
    if (!studentId) {
        throw new https_1.HttpsError("invalid-argument", "studentId is required.");
    }
    const db = (0, firestore_2.getFirestore)("(default)");
    // Verify the requesting teacher manages this student
    const profileSnap = await db.doc(`student_profiles/${studentId}`).get();
    const adminDoc = await db.collection("admins").doc(teacherId).get();
    const isAdmin = adminDoc.exists && ((_a = adminDoc.data()) === null || _a === void 0 ? void 0 : _a.isDev) === true;
    if (!profileSnap.exists && !isAdmin) {
        throw new https_1.HttpsError("not-found", "Student profile not found.");
    }
    const profileData = profileSnap.data();
    const teacherIds = (profileData === null || profileData === void 0 ? void 0 : profileData.teacherIds) || [];
    if (!isAdmin && !teacherIds.includes(teacherId)) {
        throw new https_1.HttpsError("permission-denied", "You do not manage this student.");
    }
    try {
        const updateData = {};
        if (displayName)
            updateData.displayName = displayName;
        if (password) {
            if (password.length < 6) {
                throw new https_1.HttpsError("invalid-argument", "Password must be at least 6 characters.");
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
    }
    catch (e) {
        if (e instanceof https_1.HttpsError)
            throw e;
        console.error("updateStudentAccount error:", e);
        throw new https_1.HttpsError("internal", e.message || "Failed to update student account.");
    }
});
// ─────────────────────────────────────────────────────────────────────────────
// deleteStudentAccount
// Callable by a signed-in teacher to permanently delete a student's Auth
// user, their student_profile document, and all sub-collection data.
// ─────────────────────────────────────────────────────────────────────────────
exports.deleteStudentAccount = (0, https_1.onCall)({ region: "us-central1", cors: true, memory: "512MiB" }, async (request) => {
    var _a;
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "Must be signed in.");
    }
    const teacherId = request.auth.uid;
    const { studentId } = request.data;
    if (!studentId) {
        throw new https_1.HttpsError("invalid-argument", "studentId is required.");
    }
    const db = (0, firestore_2.getFirestore)("(default)");
    // Verify the requesting teacher manages this student
    const profileSnap = await db.doc(`student_profiles/${studentId}`).get();
    const adminDoc = await db.collection("admins").doc(teacherId).get();
    const isAdmin = adminDoc.exists && ((_a = adminDoc.data()) === null || _a === void 0 ? void 0 : _a.isDev) === true;
    if (!profileSnap.exists && !isAdmin) {
        throw new https_1.HttpsError("not-found", "Student profile not found.");
    }
    const profileData = profileSnap.exists ? profileSnap.data() : {};
    const teacherIds = (profileData === null || profileData === void 0 ? void 0 : profileData.teacherIds) || [];
    if (!isAdmin && !teacherIds.includes(teacherId)) {
        throw new https_1.HttpsError("permission-denied", "You do not manage this student.");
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
        const classIds = (profileData === null || profileData === void 0 ? void 0 : profileData.classIds) || [];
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
        }
        catch (e) {
            // If auth user doesn't exist, continue (profile already deleted)
            if (e.code !== 'auth/user-not-found')
                throw e;
        }
        return { success: true };
    }
    catch (e) {
        if (e instanceof https_1.HttpsError)
            throw e;
        console.error("deleteStudentAccount error:", e);
        throw new https_1.HttpsError("internal", e.message || "Failed to delete student account.");
    }
});
exports.resetStudentPassword = (0, https_1.onCall)({ region: "us-central1", cors: true, memory: "512MiB" }, async (request) => {
    var _a;
    try {
        if (!request.auth) {
            throw new https_1.HttpsError("unauthenticated", "Must be logged in to reset passwords.");
        }
        const { studentId } = request.data;
        if (!studentId) {
            throw new https_1.HttpsError("invalid-argument", "Missing studentId");
        }
        const db = (0, firestore_2.getFirestore)("(default)");
        // Verify ownership
        const profileSnap = await db.collection("student_profiles").doc(studentId).get();
        if (!profileSnap.exists) {
            throw new https_1.HttpsError("not-found", "Student not found");
        }
        const profile = profileSnap.data();
        if (!((_a = profile === null || profile === void 0 ? void 0 : profile.teacherIds) === null || _a === void 0 ? void 0 : _a.includes(request.auth.uid))) {
            throw new https_1.HttpsError("permission-denied", "You don't have permission to modify this student.");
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
    }
    catch (e) {
        if (e instanceof https_1.HttpsError)
            throw e;
        console.error("resetStudentPassword error:", e);
        throw new https_1.HttpsError("internal", e.message || "Failed to reset password.");
    }
});
// ─────────────────────────────────────────────────────────────────────────────
// adminGenerateCustomToken
// Returns a custom auth token to allow a Super Admin to impersonate a user.
// ─────────────────────────────────────────────────────────────────────────────
exports.adminGenerateCustomToken = (0, https_1.onCall)({ region: "us-central1", cors: true, memory: "256MiB" }, async (request) => {
    var _a;
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "Must be signed in.");
    }
    const db = (0, firestore_2.getFirestore)("(default)");
    const adminDoc = await db.collection("admins").doc(request.auth.uid).get();
    if (!adminDoc.exists || ((_a = adminDoc.data()) === null || _a === void 0 ? void 0 : _a.isDev) !== true) {
        throw new https_1.HttpsError("permission-denied", "Only Super Admins can generate custom tokens.");
    }
    const { targetUid } = request.data;
    if (!targetUid) {
        throw new https_1.HttpsError("invalid-argument", "Missing targetUid.");
    }
    try {
        const customToken = await admin.auth().createCustomToken(targetUid);
        return { token: customToken };
    }
    catch (e) {
        console.error("Error generating custom token:", e);
        throw new https_1.HttpsError("internal", e.message || "Failed to generate token.");
    }
});
// ─────────────────────────────────────────────────────────────────────────────
// adminUpdateStudentAssignments
// Allows a Super Admin to override a student's classIds and teacherIds directly.
// ─────────────────────────────────────────────────────────────────────────────
exports.adminUpdateStudentAssignments = (0, https_1.onCall)({ region: "us-central1", cors: true, memory: "512MiB" }, async (request) => {
    var _a, _b;
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "Must be signed in.");
    }
    const db = (0, firestore_2.getFirestore)("(default)");
    const adminDoc = await db.collection("admins").doc(request.auth.uid).get();
    if (!adminDoc.exists || ((_a = adminDoc.data()) === null || _a === void 0 ? void 0 : _a.isDev) !== true) {
        throw new https_1.HttpsError("permission-denied", "Only Super Admins can update assignments.");
    }
    const { studentId, teacherIds, classIds } = request.data;
    if (!studentId || (!teacherIds && !classIds)) {
        throw new https_1.HttpsError("invalid-argument", "Missing parameters.");
    }
    try {
        const profileRef = db.doc(`student_profiles/${studentId}`);
        // Check old classIds to update classes collections if needed
        const oldProfile = await profileRef.get();
        if (!oldProfile.exists) {
            throw new https_1.HttpsError("not-found", "Student not found.");
        }
        const oldClassIds = ((_b = oldProfile.data()) === null || _b === void 0 ? void 0 : _b.classIds) || [];
        const batch = db.batch();
        const updateData = {};
        if (teacherIds !== undefined)
            updateData.teacherIds = teacherIds;
        if (classIds !== undefined)
            updateData.classIds = classIds;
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
    }
    catch (e) {
        console.error("Error updating assignments:", e);
        throw new https_1.HttpsError("internal", e.message || "Failed to update assignments.");
    }
});
// ─────────────────────────────────────────────────────────────────────────────
// adminListAllStudents
// Fetches all students from Firebase Auth. Super Admins only.
// ─────────────────────────────────────────────────────────────────────────────
exports.adminListAllStudents = (0, https_1.onCall)({ region: "us-central1", cors: true, memory: "512MiB" }, async (request) => {
    var _a;
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "Must be signed in.");
    }
    const db = (0, firestore_2.getFirestore)("(default)");
    const adminDoc = await db.collection("admins").doc(request.auth.uid).get();
    if (!adminDoc.exists || ((_a = adminDoc.data()) === null || _a === void 0 ? void 0 : _a.isDev) !== true) {
        throw new https_1.HttpsError("permission-denied", "Only Super Admins can list all students.");
    }
    try {
        let students = [];
        let pageToken;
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
    }
    catch (error) {
        throw new https_1.HttpsError("internal", error.message || "Failed to list students.");
    }
});
// ─────────────────────────────────────────────────────────────────────────────
// onStudentJoinedQuiz
// Triggers when a new student document is created in active_quizzes/{quizId}/students subcollection,
// tracks student count milestones, and sends in-app & push notifications to the teacher.
// ─────────────────────────────────────────────────────────────────────────────
exports.onStudentJoinedQuiz = (0, firestore_1.onDocumentCreated)({
    document: "active_quizzes/{quizId}/students/{studentId}",
    database: "(default)"
}, async (event) => {
    const snapshot = event.data;
    if (!snapshot)
        return;
    const studentData = snapshot.data() || {};
    if (studentData.retakeGranted) {
        console.log("Retake granted document creation — skipping student joined notification.");
        return;
    }
    const quizId = event.params.quizId;
    const db = (0, firestore_2.getFirestore)("(default)");
    const quizRef = db.collection("active_quizzes").doc(quizId);
    const quizSnap = await quizRef.get();
    if (!quizSnap.exists)
        return;
    const quizData = quizSnap.data() || {};
    const teacherId = quizData.teacherId;
    if (!teacherId)
        return;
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
    }
    else if (isAllJoined) {
        message = isLiveQuiz
            ? `All ${expected} students have joined your live quiz: ${assignmentName}!`
            : `All ${expected} students have started your homework assignment: ${assignmentName}!`;
    }
    else if (crossedMilestone) {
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
exports.onStudentCompletedQuiz = (0, firestore_1.onDocumentUpdated)({
    document: "active_quizzes/{quizId}/students/{studentId}",
    database: "(default)"
}, async (event) => {
    var _a, _b;
    const snapshot = event.data;
    if (!snapshot)
        return;
    const beforeStudent = snapshot.before.data() || {};
    const afterStudent = snapshot.after.data() || {};
    // Only trigger if completed flipped to true
    if (afterStudent.completed !== true || beforeStudent.completed === true) {
        return;
    }
    const quizId = event.params.quizId;
    const db = (0, firestore_2.getFirestore)("(default)");
    const quizRef = db.collection("active_quizzes").doc(quizId);
    const quizSnap = await quizRef.get();
    if (!quizSnap.exists)
        return;
    const quizData = quizSnap.data() || {};
    const teacherId = quizData.teacherId;
    if (!teacherId)
        return;
    const studentName = afterStudent.name || afterStudent.realName || "A student";
    const score = afterStudent.score || 0;
    const totalQuestions = ((_a = quizData.quiz) === null || _a === void 0 ? void 0 : _a.length) || ((_b = quizData.questions) === null || _b === void 0 ? void 0 : _b.length) || 0;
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
exports.onLessonPlanSubmitted = (0, firestore_1.onDocumentWritten)({
    document: "schools/{schoolId}/submitted_plans/{planId}",
    database: "(default)"
}, async (event) => {
    var _a;
    const snapshot = event.data;
    if (!snapshot)
        return;
    const afterData = snapshot.after.data();
    if (!afterData)
        return; // Deleted document
    const beforeData = (_a = snapshot.before) === null || _a === void 0 ? void 0 : _a.data();
    // Only trigger if status is 'submitted' or 'pending' (either new doc or newly submitted/resubmitted)
    const isSubmittedNow = afterData.status === 'submitted' || afterData.status === 'pending';
    const wasAlreadySubmitted = (beforeData === null || beforeData === void 0 ? void 0 : beforeData.status) === 'submitted' && (beforeData === null || beforeData === void 0 ? void 0 : beforeData.submittedAt) === afterData.submittedAt;
    if (!isSubmittedNow || wasAlreadySubmitted) {
        return;
    }
    const { schoolId, planId } = event.params;
    const db = (0, firestore_2.getFirestore)("(default)");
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
    const headteacherUids = new Set();
    try {
        const schoolSnap = await db.collection("schools").doc(schoolId).get();
        if (schoolSnap.exists) {
            const sd = schoolSnap.data() || {};
            if (sd.ownerId)
                headteacherUids.add(sd.ownerId);
            if (sd.adminUid)
                headteacherUids.add(sd.adminUid);
            if (sd.headteacherId)
                headteacherUids.add(sd.headteacherId);
            if (sd.headteacherUid)
                headteacherUids.add(sd.headteacherUid);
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
        const checkAndAddHeadteacher = (docSnap) => {
            const ud = docSnap.data();
            if (ud.isHeadteacher === true || ud.role === "headteacher" || ud.role === "admin" || ud.isAdmin === true) {
                headteacherUids.add(docSnap.id);
            }
        };
        htSnap1.forEach(checkAndAddHeadteacher);
        htSnap2.forEach(checkAndAddHeadteacher);
    }
    catch (err) {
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
                const payload = {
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
        }
        catch (notifErr) {
            console.error(`Error notifying headteacher ${htUid}:`, notifErr);
        }
    }
});
// ─────────────────────────────────────────────────────────────────────────────
// onLessonPlanVetted
// Triggers when a headteacher approves or rejects a submitted lesson plan,
// sending an in-app and push notification back to the teacher.
// ─────────────────────────────────────────────────────────────────────────────
exports.onLessonPlanVetted = (0, firestore_1.onDocumentUpdated)({
    document: "schools/{schoolId}/submitted_plans/{planId}",
    database: "(default)"
}, async (event) => {
    const snapshot = event.data;
    if (!snapshot)
        return;
    const before = snapshot.before.data() || {};
    const after = snapshot.after.data() || {};
    // Only trigger on status transition to approved or rejected
    if (before.status === after.status)
        return;
    if (after.status !== "approved" && after.status !== "rejected")
        return;
    const teacherId = after.teacherId;
    if (!teacherId)
        return;
    const isApproved = after.status === "approved";
    const topic = after.topic || "Lesson Plan";
    const title = isApproved ? "✅ Lesson Plan Approved & Stamped" : "⚠️ Lesson Plan Revision Requested";
    const message = isApproved
        ? `Your lesson plan on "${topic}" has been vetted and officially approved by your Headteacher.`
        : `Your lesson plan on "${topic}" requires revisions before approval. Please review the feedback.`;
    const link = `/?mode=planner&submittedPlanId=${event.params.planId}`;
    const db = (0, firestore_2.getFirestore)("(default)");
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
    }
    catch (err) {
        console.error("Error notifying teacher of vetting outcome:", err);
    }
});
//# sourceMappingURL=index.js.map