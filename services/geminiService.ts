
import { GoogleGenAI, Type } from "@google/genai";
import { LessonPlan, LessonRequest, WeeklyPlan, QuizQuestion, Slide, ScannedWeeklyPlan, TermlyOutline, ChalkboardNotes, ChalkboardTable, ChalkboardExitTicket, ExamPaper, ExamObjectiveQuestion, ExamTheoryQuestion } from '../types';
import { httpsCallable } from "firebase/functions";
import { functions } from "./firebase";

export const searchCurriculumDocs = httpsCallable(functions, 'searchCurriculumDocs');

import { getCachedAppControl } from './appControlService';

// Using gemini-2.5-flash as the fallback model for text tasks
const DEFAULT_MODEL_NAME = 'gemini-2.5-flash';

export const getActiveAiModel = (overrideModel?: string): string => {
  if (overrideModel && overrideModel.trim()) return overrideModel;
  try {
    const config = getCachedAppControl();
    return config?.ai_engine?.primary_model || DEFAULT_MODEL_NAME;
  } catch {
    return DEFAULT_MODEL_NAME;
  }
};

export const getActiveSystemPrompt = (overridePrompt?: string): string => {
  if (overridePrompt && overridePrompt.trim()) return overridePrompt;
  try {
    const config = getCachedAppControl();
    const ai = config?.ai_engine;
    if (ai?.ab_test_active && ai.master_system_prompt_b) {
      const split = ai.ab_test_split_ratio ?? 0.5;
      return Math.random() < split ? ai.master_system_prompt_a : ai.master_system_prompt_b;
    }
    return ai?.master_system_prompt_a || '';
  } catch {
    return '';
  }
};

export const getActiveAiConfig = () => {
  try {
    const config = getCachedAppControl();
    return {
      temperature: config?.ai_engine?.temperature ?? 0.7,
      maxOutputTokens: config?.ai_engine?.max_output_tokens ?? 4096,
      systemInstruction: getActiveSystemPrompt()
    };
  } catch {
    return {
      temperature: 0.7,
      maxOutputTokens: 4096,
      systemInstruction: ''
    };
  }
};

// Lazy-load html2pdf to avoid loading ~200KB on initial page load
let html2pdfModule: any = null;
export const loadHtml2Pdf = async () => {
  if (html2pdfModule) return html2pdfModule;
  const script = document.createElement('script');
  script.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';
  document.head.appendChild(script);
  return new Promise<any>((resolve, reject) => {
    script.onload = () => {
      html2pdfModule = (window as any).html2pdf;
      resolve(html2pdfModule);
    };
    script.onerror = () => reject(new Error('Failed to load PDF export library.'));
  });
};

// Global rate limiter to prevent API abuse and runaway loops
let lastCallTime = 0;
const GLOBAL_COOLDOWN_MS = 3000;

async function withRateLimit<T>(operation: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const timeSinceLastCall = now - lastCallTime;
  if (timeSinceLastCall < GLOBAL_COOLDOWN_MS) {
    throw new Error(`Please wait ${Math.ceil((GLOBAL_COOLDOWN_MS - timeSinceLastCall) / 1000)} seconds before generating again to prevent rate limits.`);
  }
  lastCallTime = Date.now();
  try {
    return await operation();
  } finally {
    lastCallTime = Date.now();
  }
}

// Helper to handle rate limits with exponential backoff
async function withRetry<T>(operation: () => Promise<T>, retries = 3, delay = 2000): Promise<T> {
  try {
    return await operation();
  } catch (error: any) {
    const errString = JSON.stringify(error, Object.getOwnPropertyNames(error));
    const errMsg = error?.message || "";
    
    const shouldRetry = 
      error?.status === 429 || 
      error?.code === 429 || 
      errString.includes('RESOURCE_EXHAUSTED') ||
      errMsg.includes('429') || 
      errMsg.toLowerCase().includes('quota') || 
      errMsg.includes('RESOURCE_EXHAUSTED') ||
      errMsg.includes('Rpc failed') ||
      errMsg.includes('xhr error') ||
      errMsg.includes('error code: 6') ||
      errMsg.includes('503') ||
      errMsg.toLowerCase().includes('high demand');

    if (shouldRetry && retries > 0) {
      console.warn(`Transient error or limit hit. Retrying in ${delay}ms... Error: ${errMsg.slice(0, 50)}...`);
      await new Promise(resolve => setTimeout(resolve, delay));
      return withRetry(operation, retries - 1, delay * 2);
    }
    // Provide user-friendly error message
    const msg = error?.message || '';
    if (msg.includes('API key') || msg.includes('API_KEY')) {
      throw new Error('API key is missing or invalid. Please check your project settings.');
    }
    if (msg.includes('blocked') || msg.includes('safety')) {
      throw new Error('Content was blocked by safety filters. Try rephrasing your topic.');
    }
    if (msg.toLowerCase() === 'internal' || msg.includes('functions/internal')) {
      throw new Error('Curriculum generation service experienced a brief connection hiccup. Please try generating again.');
    }
    throw new Error(msg || 'Something went wrong. Please try again.');
  }
}

export const ensureExemplars = (plan: LessonPlan): LessonPlan => {
  if (!plan) return plan;
  const existing = (plan as any).exemplars;
  if (existing && typeof existing === 'string' && existing.trim().length > 0 && existing.trim().toLowerCase() !== 'not specified') {
    return plan;
  }

  const parts: string[] = [];
  const mainLearner = plan.phases?.mainActivity?.learnerActivities;
  const mainTeacher = plan.phases?.mainActivity?.teacherActivities;
  const obj0 = plan.learningObjectives?.[0];

  if (mainLearner && mainLearner.trim().length > 5) {
    const cleanMain = mainLearner.replace(/^Phase\s*\d+:?\s*/i, '').trim();
    parts.push(`1. Guide learners to explore and investigate concepts through hands-on demonstration and active tasks (${cleanMain.split('.')[0] || cleanMain}).`);
  } else if (obj0) {
    parts.push(`1. Use concrete learning materials and structured guidance to introduce and demonstrate ${plan.topic} (${obj0.split('.')[0] || obj0}).`);
  } else {
    parts.push(`1. Guide learners through hands-on demonstration and real-world exploration of ${plan.topic}.`);
  }

  if (mainTeacher && mainTeacher.trim().length > 5) {
    const cleanTeacher = mainTeacher.replace(/^Phase\s*\d+:?\s*/i, '').trim();
    parts.push(`2. In collaborative small groups or pairs, learners engage in guided tasks: ${cleanTeacher.split('.')[0] || cleanTeacher}.`);
  } else {
    parts.push(`2. In collaborative peer groups, learners practice and apply core techniques using localized TLMs.`);
  }

  parts.push(`3. Facilitate class presentation, formative feedback, and student reflection on key learning outcomes.`);

  (plan as any).exemplars = parts.join(' ');
  return plan;
};

export const generateLessonPlanWithGemini = async (request: LessonRequest): Promise<LessonPlan> => {
  if (!request.topic?.trim()) throw new Error('Please enter a topic before generating.');
  if (!request.subject?.trim()) throw new Error('Please enter a subject before generating.');
  return withRateLimit(() => withRetry(async () => {
    // 1. Try RAG-grounded lesson plan generation via Cloud Functions
    try {
      const generateFn = httpsCallable(functions, 'buildLessonPlanWithRAG', { timeout: 30000 });
      const result = await generateFn(request);
      const data = result.data as any;
      
      if (data && data.school) {
        return ensureExemplars(data as LessonPlan);
      } else if (data && data.generated_plan) {
        return ensureExemplars(data.generated_plan as LessonPlan);
      } else if (data && typeof data === 'object' && (data.topic || data.strand || data.phases)) {
        return ensureExemplars(data as LessonPlan);
      }
    } catch (ragError: any) {
      console.warn("buildLessonPlanWithRAG notice, falling back to direct AI generation:", ragError?.message || ragError);
    }

    // 2. Seamless Direct Gemini Fallback via proxyGeminiCall
    const proxyGeminiCall = httpsCallable(functions, 'proxyGeminiCall', { timeout: 300000 });
    const isComprehensive = request.planFormat === 'comprehensive';
    const prompt = `Act as an expert Ghanaian educator and NaCCA Curriculum specialist. Create a complete, 100% NaCCA-compliant, highly structured lesson plan for:
Topic: ${request.topic}
Grade: ${request.gradeLevel || (request as any).grade}
Subject: ${request.subject}
Duration: ${request.duration || '60 mins'}
${isComprehensive ? 'Format: Detailed 2-Page NaCCA Blueprint (with 4 timed Main Activities, Formative Assessment Question Bank with Answer Key, 3-tier Differentiation Matrix for Struggling, Average, and Advanced learners, Real-Life Connection/RCA scenario, and Homework task).' : ''}
${request.customPrompt ? `Additional Teacher Guidance / Persona: ${request.customPrompt}` : ''}
${request.differentiationProfile ? `Differentiation Profile: ${request.differentiationProfile}` : ''}

Ensure all strands, sub-strands, content standards, performance indicators, exemplars, and 3-phase activities (Starter, Main Activity, Plenary) with distinct Teacher and Learner activities are fully populated.
CRITICAL: You MUST ALWAYS populate 'exemplars' with 2 to 3 detailed, numbered Ghanaian NaCCA curriculum pedagogical exemplars / practical learning activities (e.g. '1. Guide learners with realia/concrete materials to... 2. In small groups, learners collaborate to... 3. Whole-class plenary demonstration and peer review of...'). Never leave 'exemplars' empty or null.
${isComprehensive ? `Also provide:
1. mainActivitiesList: 4 progressive Phase 2 sub-activities (e.g. "Phase 2: Main Activity 1", "Activity 2", etc.) with durations (e.g. "10 Minutes"), teacher activities, learner activities, and specific resources.
2. assessmentQuestions: 5 numbered curriculum assessment questions (multiple choice with options A, B, C, D or sequence ordering) with the exact answer key.
3. differentiationMatrix: Specific tasks for 'support' (learners needing support), 'average' (average learners), and 'advanced' (fast/advanced learners).
4. realLifeConnection: Practical real-life application / RCA scenario for classroom discussion.
5. homework: Specific homework assignment for exercise books.
6. teacherReflection: Keep this section completely empty (empty strings for wentWell, challenges, extraSupport, and nextLessonDifferently) because reflections are completed post-lesson by the teacher.` : ''}

Return ONLY a JSON object that strictly matches the schema. Do not include markdown formatting like code blocks.`;

    const result = await proxyGeminiCall({
      model: getActiveAiModel(request.customModel),
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            subject: { type: Type.STRING },
            topic: { type: Type.STRING },
            gradeLevel: { type: Type.STRING },
            duration: { type: Type.STRING },
            strand: { type: Type.STRING },
            subStrand: { type: Type.STRING },
            contentStandard: { type: Type.STRING },
            indicator: { type: Type.STRING },
            exemplars: { type: Type.STRING },
            coreCompetencies: { type: Type.STRING },
            tlms: { type: Type.STRING },
            learningObjectives: { type: Type.ARRAY, items: { type: Type.STRING } },
            keyVocabulary: { type: Type.ARRAY, items: { type: Type.STRING } },
            resources: { type: Type.ARRAY, items: { type: Type.STRING } },
            introduction: { type: Type.STRING },
            mainActivity: { type: Type.STRING },
            plenary: { type: Type.STRING },
            assessment: { type: Type.STRING },
            crossCurriculaLinks: { type: Type.STRING },
            realLifeConnection: { type: Type.STRING },
            homework: { type: Type.STRING },
            phases: {
              type: Type.OBJECT,
              properties: {
                starter: {
                  type: Type.OBJECT,
                  properties: {
                    teacherActivities: { type: Type.STRING },
                    learnerActivities: { type: Type.STRING },
                    resources: { type: Type.STRING }
                  },
                  required: ["teacherActivities", "learnerActivities", "resources"]
                },
                mainActivity: {
                  type: Type.OBJECT,
                  properties: {
                    teacherActivities: { type: Type.STRING },
                    learnerActivities: { type: Type.STRING },
                    resources: { type: Type.STRING }
                  },
                  required: ["teacherActivities", "learnerActivities", "resources"]
                },
                plenary: {
                  type: Type.OBJECT,
                  properties: {
                    teacherActivities: { type: Type.STRING },
                    learnerActivities: { type: Type.STRING },
                    resources: { type: Type.STRING }
                  },
                  required: ["teacherActivities", "learnerActivities", "resources"]
                }
              },
              required: ["starter", "mainActivity", "plenary"]
            },
            mainActivitiesList: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  step: { type: Type.STRING },
                  duration: { type: Type.STRING },
                  teacherActivities: { type: Type.STRING },
                  learnerActivities: { type: Type.STRING },
                  resources: { type: Type.STRING }
                },
                required: ["step", "duration", "teacherActivities", "learnerActivities", "resources"]
              }
            },
            assessmentQuestions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  number: { type: Type.INTEGER },
                  question: { type: Type.STRING },
                  options: { type: Type.ARRAY, items: { type: Type.STRING } },
                  answer: { type: Type.STRING }
                },
                required: ["number", "question", "answer"]
              }
            },
            differentiationMatrix: {
              type: Type.OBJECT,
              properties: {
                support: { type: Type.STRING },
                average: { type: Type.STRING },
                advanced: { type: Type.STRING }
              },
              required: ["support", "average", "advanced"]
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
                extraSupport: { type: Type.STRING },
                nextLessonDifferently: { type: Type.STRING }
              },
              required: ["wentWell", "challenges", "extraSupport"]
            }
          },
          required: ["subject", "topic", "gradeLevel", "duration", "strand", "subStrand", "contentStandard", "indicator", "exemplars", "coreCompetencies", "phases", "differentiation"]
        }
      }
    });

    const response = result.data as any;
    if (response && response.text) {
      let rawText = response.text.trim();
      if (rawText.startsWith('```')) {
        rawText = rawText.replace(/^```(json)?/, '').replace(/```$/, '').trim();
      }
      const parsed = JSON.parse(rawText) as LessonPlan;
      parsed.planFormat = request.planFormat || 'standard';
      parsed.teacherReflection = {
        wentWell: '',
        challenges: '',
        extraSupport: '',
        nextLessonDifferently: ''
      };
      return ensureExemplars(parsed);
    }
    throw new Error("Failed to generate lesson plan");
  }));
};

export const enrichLessonPlanToComprehensive = async (plan: LessonPlan, customModel?: string): Promise<LessonPlan> => {
  const proxyGeminiCall = httpsCallable(functions, 'proxyGeminiCall', { timeout: 300000 });
  const prompt = `Act as an expert Ghanaian educator and NaCCA Curriculum specialist.
Given this existing lesson plan for:
Subject: ${plan.subject}
Topic: ${plan.topic}
Grade: ${plan.gradeLevel}
Content Standard: ${plan.contentStandard || (Array.isArray(plan.standards) ? plan.standards.join(', ') : plan.standards || '')}
Indicator: ${plan.indicator || plan.learningObjectives?.[0] || ''}

Enrich this plan into the official 2-Page Detailed NaCCA Blueprint by generating:
1. mainActivitiesList: 4 timed sequential activities for Phase 2 (Phase 2: Main Activity 1 [10 mins], Phase 2: Main Activity 2 [10 mins], Phase 2: Main Activity 3 [10 mins], Phase 2: Main Activity 4 [5 mins]) with teacher activities, learner activities, and resources.
2. assessmentQuestions: 5 numbered questions with options and verified answer keys (4 multiple-choice questions A-D and 1 sequence ordering question).
3. differentiationMatrix: specific actionable tiered tasks for:
   - support: Learners Needing Support (hands-on, realia, peer support)
   - average: Average Learners (classification, explanations, standard tasks)
   - advanced: Fast/Advanced Learners (extension, flow diagrams, comparisons)
4. realLifeConnection: An RCA / real-life classroom scenario for critical discussion.
5. homework: A clear drawing, labeling, or writing homework task.

Return ONLY a JSON object with:
{
  "mainActivitiesList": [ { "step": string, "duration": string, "teacherActivities": string, "learnerActivities": string, "resources": string } ],
  "assessmentQuestions": [ { "number": number, "question": string, "options": string[], "answer": string } ],
  "differentiationMatrix": { "support": string, "average": string, "advanced": string },
  "realLifeConnection": string,
  "homework": string
}`;

  const result = await proxyGeminiCall({
    model: getActiveAiModel(customModel),
    contents: prompt,
    config: {
      responseMimeType: "application/json"
    }
  });

  const response = result.data as any;
  if (response && response.text) {
    let rawText = response.text.trim();
    if (rawText.startsWith('```')) {
      rawText = rawText.replace(/^```(json)?/, '').replace(/```$/, '').trim();
    }
    const enrichedData = JSON.parse(rawText);
    return ensureExemplars({
      ...plan,
      planFormat: 'comprehensive',
      mainActivitiesList: enrichedData.mainActivitiesList || plan.mainActivitiesList,
      assessmentQuestions: enrichedData.assessmentQuestions || plan.assessmentQuestions,
      differentiationMatrix: enrichedData.differentiationMatrix || plan.differentiationMatrix,
      realLifeConnection: enrichedData.realLifeConnection || plan.realLifeConnection,
      homework: enrichedData.homework || plan.homework,
      teacherReflection: {
        wentWell: '',
        challenges: '',
        extraSupport: '',
        nextLessonDifferently: ''
      }
    });
  }
  return ensureExemplars({ ...plan, planFormat: 'comprehensive' });
};

export const generateWeeklyPlanWithGemini = async (topic: string, grade: string, days: string[], subject: string = "General", customPrompt?: string, customModel?: string): Promise<WeeklyPlan> => {
  if (!topic?.trim()) throw new Error('Please enter a topic before generating a weekly plan.');
  if (days.length === 0) throw new Error('Please select at least one day.');
  return withRateLimit(() => withRetry(async () => {
    const proxyGeminiCall = httpsCallable(functions, 'proxyGeminiCall', { timeout: 300000 });
    const prompt = `Act as an expert teacher. Create a weekly lesson plan for the subject "${subject}" at the "${grade}" grade level covering the topic "${topic}". The plan should be for these specific days: ${days.join(', ')}. ${customPrompt ? 'Additional instructions: ' + customPrompt : ''} Return ONLY a JSON object that strictly matches the schema. Do not include markdown formatting like code blocks.`;
    const result = await proxyGeminiCall({
      model: getActiveAiModel(customModel),
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            subject: { type: Type.STRING },
            gradeLevel: { type: Type.STRING },
            weekTopic: { type: Type.STRING },
            lessons: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  day: { type: Type.STRING },
                  date: { type: Type.STRING },
                  topic: { type: Type.STRING },
                  learningObjectives: { type: Type.ARRAY, items: { type: Type.STRING } },
                  introduction: { type: Type.STRING },
                  mainActivity: { type: Type.STRING },
                  differentiation: {
                    type: Type.OBJECT,
                    properties: {
                      support: { type: Type.STRING },
                      core: { type: Type.STRING },
                      challenge: { type: Type.STRING }
                    },
                    required: ["support", "core", "challenge"]
                  },
                  plenary: { type: Type.STRING },
                  crossCurricular: { type: Type.STRING }
                },
                required: ["day", "topic", "learningObjectives", "introduction", "mainActivity", "differentiation", "plenary", "crossCurricular"]
              }
            }
          },
          required: ["subject", "gradeLevel", "weekTopic", "lessons"]
        }
      }
    });
    const response = result.data as any;
    if (response.text) {
      let rawText = response.text.trim();
      if (rawText.startsWith('```')) {
        rawText = rawText.replace(/^```(json)?/, '').replace(/```$/, '').trim();
      }
      return JSON.parse(rawText) as WeeklyPlan;
    }
    throw new Error("Failed to generate weekly plan");
  }));
};

export const generateQuizWithGemini = async (topic: string, grade: string, difficulty: string = "Mixed", customPrompt?: string, customModel?: string, numQuestions: number = 5): Promise<QuizQuestion[]> => {
  if (!topic?.trim()) throw new Error('Please enter a topic before generating a quiz.');
  return withRateLimit(() => withRetry(async () => {
    const proxyGeminiCall = httpsCallable(functions, 'proxyGeminiCall', { timeout: 300000 });
    const prompt = `Act as an expert teacher. Create a multiple-choice quiz for the "${grade}" grade level covering the topic "${topic}". Difficulty level: ${difficulty}. ${customPrompt ? 'Additional instructions: ' + customPrompt : ''} Generate exactly ${numQuestions} questions. Each question must include an educational explanation for why the correct answer is correct.`;
    const result = await proxyGeminiCall({
      model: getActiveAiModel(customModel),
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              question: { type: Type.STRING },
              options: { type: Type.ARRAY, items: { type: Type.STRING } },
              correctAnswer: { type: Type.STRING },
              explanation: { type: Type.STRING }
            },
            required: ["question", "options", "correctAnswer", "explanation"]
          }
        }
      }
    });
    const response = result.data as any;
    if (response.text) {
      let rawText = response.text.trim();
      if (rawText.startsWith('```')) {
        rawText = rawText.replace(/^```(json)?/, '').replace(/```$/, '').trim();
      }
      return JSON.parse(rawText) as QuizQuestion[];
    }
    throw new Error("Failed to generate quiz");
  }));
};

export const generateSlidesWithGemini = async (topic: string, grade: string, customPrompt?: string, customModel?: string): Promise<Slide[]> => {
  if (!topic?.trim()) throw new Error('Please enter a topic before generating slides.');
  return withRateLimit(() => withRetry(async () => {
    const proxyGeminiCall = httpsCallable(functions, 'proxyGeminiCall', { timeout: 300000 });
    const prompt = `Act as an expert teacher. Create presentation slides for the "${grade}" grade level covering the topic "${topic}". ${customPrompt ? 'Additional instructions: ' + customPrompt : ''} Generate exactly 5-8 slides.`;
    const result = await proxyGeminiCall({
      model: getActiveAiModel(customModel),
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              content: { type: Type.ARRAY, items: { type: Type.STRING } },
              imageDescription: { type: Type.STRING }
            },
            required: ["title", "content", "imageDescription"]
          }
        }
      }
    });
    const response = result.data as any;
    if (response.text) {
      let rawText = response.text.trim();
      if (rawText.startsWith('```')) {
        rawText = rawText.replace(/^```(json)?/, '').replace(/```$/, '').trim();
      }
      return JSON.parse(rawText) as Slide[];
    }
    throw new Error("Failed to generate slides");
  }));
};

export const generateLessonPlanFromImage = async (base64Data: string, mimeType: string, customPrompt?: string, customModel?: string): Promise<ScannedWeeklyPlan> => {
  return withRateLimit(() => withRetry(async () => {
    const proxyGeminiCall = httpsCallable(functions, 'proxyGeminiCall', { timeout: 300000 });
    const prompt = `Analyze this image of a lesson plan or syllabus. Extract all the lesson plans into the structured schema format. ${customPrompt ? 'Additional instructions: ' + customPrompt : ''} Return ONLY a JSON object that strictly matches the schema.`;
    const documentPart = {
      inlineData: {
        data: base64Data,
        mimeType: mimeType, 
      },
    };
    const result = await proxyGeminiCall({
      model: getActiveAiModel(customModel),
      contents: { parts: [documentPart, { text: prompt }] },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            week: { type: Type.STRING },
            gradeLevel: { type: Type.STRING },
            plans: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  subject: { type: Type.STRING },
                  topic: { type: Type.STRING },
                  duration: { type: Type.STRING },
                  introduction: { type: Type.STRING },
                  mainActivity: { type: Type.STRING },
                  plenary: { type: Type.STRING },
                  learningObjectives: { type: Type.ARRAY, items: { type: Type.STRING } },
                  keyVocabulary: { type: Type.ARRAY, items: { type: Type.STRING } },
                  resources: { type: Type.ARRAY, items: { type: Type.STRING } },
                  assessment: { type: Type.STRING },
                  crossCurriculaLinks: { type: Type.STRING },
                  differentiation: {
                    type: Type.OBJECT,
                    properties: {
                      low: { type: Type.STRING },
                      medium: { type: Type.STRING },
                      high: { type: Type.STRING }
                    },
                    required: ["low", "medium", "high"]
                  }
                },
                required: ["subject", "topic", "introduction", "mainActivity", "plenary", "learningObjectives", "keyVocabulary", "resources", "assessment", "crossCurriculaLinks", "differentiation"]
              }
            }
          },
          required: ["week", "gradeLevel", "plans"]
        }
      }
    });
    const response = result.data as any;
    if (response.text) {
      let rawText = response.text.trim();
      if (rawText.startsWith('```')) {
        rawText = rawText.replace(/^```(json)?/, '').replace(/```$/, '').trim();
      }
      return JSON.parse(rawText) as ScannedWeeklyPlan;
    }
    throw new Error("Failed to generate plan from image");
  }));
};

export const generateImage = async (prompt: string): Promise<string | null> => {
  return withRateLimit(() => withRetry(async () => {
    try {
      const proxyGeminiCall = httpsCallable(functions, 'proxyGeminiCall', { timeout: 300000 });
      const result = await proxyGeminiCall({
        model: 'gemini-2.5-flash-image',
        contents: { parts: [{ text: prompt }] },
        config: {
          imageConfig: { aspectRatio: "16:9" }
        }
      });
      
      const response = result.data as any;
      if (response.images && response.images.length > 0) {
        return response.images[0];
      }
      return null;
    } catch (error) {
      console.error("Image generation failed:", error);
      throw error;
    }
  }));
};

export const generateGeminiResponse = async (prompt: string, customModel?: string): Promise<string> => {
  try {
    const proxyGeminiCall = httpsCallable(functions, 'proxyGeminiCall', { timeout: 300000 });
    const result = await proxyGeminiCall({
      prompt,
      model: customModel || "gemini-2.5-flash"
    });
    const data = result.data as any;
    return data.text || "No response generated.";
  } catch (error) {
    console.error("Error generating Gemini response:", error);
    throw error;
  }
};

export const improveLessonSection = async (
  section: string,
  currentContent: any,
  instruction: string,
  gradeLevel: string
): Promise<any> => {
  return withRateLimit(() => withRetry(async () => {
    let responseSchema;
    let isString = false;

    if (Array.isArray(currentContent)) {
       if (currentContent.length > 0 && typeof currentContent[0] === 'object' && 'criteria' in currentContent[0]) {
           responseSchema = {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  criteria: { type: Type.STRING },
                  excellent: { type: Type.STRING },
                  good: { type: Type.STRING },
                  fair: { type: Type.STRING },
                  points: { type: Type.NUMBER }
                },
                required: ["criteria", "excellent", "good", "fair", "points"]
              }
           };
       } else {
           responseSchema = {
               type: Type.ARRAY,
               items: { type: Type.STRING }
           };
       }
    } else if (typeof currentContent === 'object' && currentContent !== null) {
        responseSchema = {
            type: Type.OBJECT,
            properties: {
                low: { type: Type.STRING },
                medium: { type: Type.STRING },
                high: { type: Type.STRING }
            },
            required: ["low", "medium", "high"]
        };
    } else {
        isString = true;
        responseSchema = {
            type: Type.OBJECT,
            properties: {
                content: { type: Type.STRING }
            },
            required: ["content"]
        };
    }

    const prompt = `
      Act as an expert teacher specialized in the NaCCA GES curriculum.
      I have a lesson plan section: "${section}".
      Target Grade: ${gradeLevel}.
      
      Current Content:
      ${JSON.stringify(currentContent)}

      User Instruction for improvement: "${instruction}"

      Rewrite the content ensuring strict alignment with NaCCA pedagogical standards.
      ${isString ? "Return result in JSON with 'content' property." : "Return ONLY the new content in the same JSON format as input."}
    `;

    const proxyGeminiCall = httpsCallable(functions, 'proxyGeminiCall', { timeout: 300000 });
    const result = await proxyGeminiCall({
      model: getActiveAiModel(),
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: responseSchema
      }
    });

    const response = result.data as any;
    if (response.text) {
        const parsed = JSON.parse(response.text);
        if (isString) {
            return parsed.content;
        }
        return parsed;
    }
    throw new Error("Failed to improve content");
  }));
};

export const parseTermlyOutline = async (base64Data: string, mimeType: string): Promise<TermlyOutline> => {
  return withRateLimit(() => withRetry(async () => {
    const prompt = `
Role: You are a Curriculum Specialist Assistant for TeacherSuite.
Task: Analyze the uploaded Termly Outline and extract a structured teaching schedule along with the subject and grade level if available.
Logic:
Identify the overall 'Subject' and 'Grade Level' (e.g. Mathematics, JHS 1) from the document header or content. If not found, output an empty string.
Identify the 'Week' numbers and their corresponding dates or themes.
Extract specific 'Topics' and 'Sub-topics' assigned to each week.
Identify 'Learning Objectives' or 'Key Competencies' mentioned.
Format: Output ONLY a JSON object. The object must include: 'subject' (string), 'gradeLevel' (string), and 'weeks' (array of objects). Each week object must include: week_number, topic, sub_topics (array), and objectives.
Constraint: Respect the 'School Calendar' context if provided:
- Rule 1: If a date is marked as 'Holiday' or 'School Closed', do not assign lessons to it. Move topics to the next valid timetable slots.
- Rule 2: If 'Revision Mode' is active, the final slots (Weeks 11-12) should be left as 'Exam Preparation.'
- Rule 3: Overflow Rule: If there are more outline topics than available teaching slots, the remaining topics are grouped into a 'Revision & catch-up' block.
Constraint: If the document is ambiguous, make the best logical inference based on the sequence of weeks.
    `;

    const documentPart = {
      inlineData: {
        data: base64Data,
        mimeType: mimeType, 
      },
    };

    const proxyGeminiCall = httpsCallable(functions, 'proxyGeminiCall', { timeout: 300000 });
    const result = await proxyGeminiCall({
      model: getActiveAiModel(),
      contents: { parts: [documentPart, { text: prompt }] },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            subject: { type: Type.STRING },
            gradeLevel: { type: Type.STRING },
            weeks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  week_number: { type: Type.STRING },
                  topic: { type: Type.STRING },
                  sub_topics: { type: Type.ARRAY, items: { type: Type.STRING } },
                  objectives: { type: Type.ARRAY, items: { type: Type.STRING } }
                },
                required: ["week_number", "topic", "sub_topics", "objectives"]
              }
            }
          },
          required: ["weeks"]
        }
      }
    });

    const response = result.data as any;
    if (response.text) {
      let rawText = response.text.trim();
      if (rawText.startsWith('```')) {
        rawText = rawText.replace(/^```(json)?/, '').replace(/```$/, '').trim();
      }
      return JSON.parse(rawText) as TermlyOutline;
    }
    throw new Error("Failed to parse outline");
  }));
};

export const generateFlashcards = async (topic: string, gradeLevel: string, count: number = 15): Promise<import('../types').FlashcardSet> => {
  if (!topic?.trim()) throw new Error('Please enter a topic first.');
  return withRateLimit(() => withRetry(async () => {
    const proxyGeminiCall = httpsCallable(functions, 'proxyGeminiCall', { timeout: 300000 });
    const prompt = `You are an expert teacher creating study flashcards for ${gradeLevel} students on the topic: "${topic}". Create exactly ${count} flashcards. Each flashcard must have a clear "front" (the term or question) and "back" (the definition or answer). Optionally include a short "hint". Focus on key vocabulary, concepts, formulas, dates, or facts that students need to memorize. Make them concise and educational.`;
    const result = await proxyGeminiCall({
      model: getActiveAiModel(),
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            topic: { type: Type.STRING },
            cards: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  front: { type: Type.STRING },
                  back: { type: Type.STRING },
                  hint: { type: Type.STRING },
                },
                required: ["front", "back"]
              }
            }
          },
          required: ["topic", "cards"]
        }
      }
    });
    const data = result.data as any;
    if (data?.cards) return data as import('../types').FlashcardSet;
    if (data?.text) {
      let raw = data.text.trim().replace(/^```(json)?/, '').replace(/```$/, '').trim();
      return JSON.parse(raw) as import('../types').FlashcardSet;
    }
    throw new Error("Failed to generate flashcards");
  }));
};

export const generateInteractiveModule = async (topic: string, gradeLevel: string): Promise<import('../types').ModulePage[]> => {
  if (!topic?.trim()) throw new Error('Please enter a topic first.');
  return withRateLimit(async () => {
    const proxyGeminiCall = httpsCallable(functions, 'proxyGeminiCall', { timeout: 300000 });

    const createCall = async (promptText: string, schemaProps: any, requiredFields: string[]) => {
      return withRetry(async () => {
        const result = await proxyGeminiCall({
          model: getActiveAiModel(),
          contents: promptText,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                pages: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: schemaProps,
                    required: requiredFields
                  }
                }
              },
              required: ["pages"]
            }
          }
        });
        const data = result.data as any;
        if (data?.pages) return data.pages as import('../types').ModulePage[];
        if (data?.text) {
          let raw = data.text.trim().replace(/^```(json)?/, '').replace(/```$/, '').trim();
          const parsed = JSON.parse(raw);
          return parsed.pages as import('../types').ModulePage[];
        }
        throw new Error("Failed to generate interactive module section");
      });
    };

    const megaSchemaProps = {
      type: { type: Type.STRING, description: "Must be 'slide', 'flashcard', or 'mini_question'" },
      title: { type: Type.STRING, description: "Title for slide type" },
      content: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Content array for slide type" },
      front: { type: Type.STRING, description: "Front text for flashcard type" },
      back: { type: Type.STRING, description: "Back text for flashcard type" },
      question: { type: Type.STRING, description: "Question text for mini_question type" },
      options: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Array of exactly 4 options for mini_question type" },
      correctAnswer: { type: Type.STRING, description: "Correct answer for mini_question type" },
      explanation: { type: Type.STRING, description: "Explanation for mini_question type" }
    };

    const combinedPrompt = `You are an expert teacher creating an Interactive Learning Module aligned to the NaCCA GES (Ghana Education Service) curriculum for ${gradeLevel} students on the topic: "${topic}". 
Generate exactly 12 pages in this exact order:
1. 4 'slide' pages to teach the core concepts. (Requires: 'title' as a short heading string, and 'content' as an array of 2-4 strings with the main teaching points)
2. 5 'flashcard' pages covering key terms to memorize. (Requires: 'front' as the term, 'back' as the definition)
3. 3 'mini_question' pages with multiple-choice questions to test understanding based on this specific grade's syllabus. (Requires: 'question', 'options' array of exactly 4 strings, 'correctAnswer' string, 'explanation' string)

Use kid-friendly language appropriate for this specific grade level and curriculum. Return a single array of these 12 pages.
CRITICAL: For slides, do NOT put all text into the title. Keep the 'title' short (2-5 words max) and put the detailed teaching points inside the 'content' array.`;

    const rawPages = await createCall(combinedPrompt, megaSchemaProps, ["type"]);

    return rawPages.map((page, index) => {
      let normalizedPage = { ...page };
      if (page.type === 'slide') {
        let finalTitle = page.title || 'Slide Title';
        let finalContent = page.content;
        
        if (typeof finalContent === 'string') {
           finalContent = [finalContent];
        }
        
        if (finalTitle.length > 100) {
           finalContent = [finalTitle];
           finalTitle = 'Concept Overview';
        }
        
        normalizedPage.title = finalTitle;
        normalizedPage.content = Array.isArray(finalContent) && finalContent.length > 0 ? finalContent : ['Key point 1', 'Key point 2'];
      } else if (page.type === 'flashcard') {
        normalizedPage.front = page.front || page.title || page.question || 'Term';
        normalizedPage.back = page.back || (page.content ? page.content.join(', ') : null) || page.correctAnswer || 'Definition';
      } else if (page.type === 'mini_question') {
        normalizedPage.question = page.question || page.title || page.front || 'Question?';
        normalizedPage.options = page.options && page.options.length > 1 ? page.options : ['Option A', 'Option B', 'Option C', 'Option D'];
        normalizedPage.correctAnswer = page.correctAnswer || normalizedPage.options[0];
      }
      return {
        ...normalizedPage,
        id: `${Date.now()}_${Math.random().toString(36).substr(2, 9)}_${index}`
      };
    });
  });
};

export const parseInteractiveModuleFromText = async (rawText: string): Promise<{ topic: string, subject: string, gradeLevel: string, pages: import('../types').ModulePage[] }> => {
  if (!rawText?.trim()) throw new Error('Please enter text to parse.');
  return withRateLimit(async () => {
    const proxyGeminiCall = httpsCallable(functions, 'proxyGeminiCall', { timeout: 300000 });

    const createCall = async (promptText: string, schemaProps: any, requiredFields: string[]) => {
      return withRetry(async () => {
        const result = await proxyGeminiCall({
          model: getActiveAiModel(),
          contents: promptText,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: schemaProps,
              required: requiredFields
            }
          }
        });
        const data = result.data as any;
        if (data?.pages) return data;
        if (data?.text) {
          let raw = data.text.trim().replace(/^```(json)?/, '').replace(/```$/, '').trim();
          return JSON.parse(raw);
        }
        throw new Error("Failed to parse interactive module");
      });
    };

    const megaSchemaProps = {
      subject: { type: Type.STRING, description: "Subject extracted from text, e.g. English Language" },
      gradeLevel: { type: Type.STRING, description: "Grade level extracted from text, e.g. Grade 3" },
      topic: { type: Type.STRING, description: "Module Title or Topic extracted from text" },
      pages: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            type: { type: Type.STRING, description: "Must be 'slide', 'flashcard', or 'mini_question'" },
            title: { type: Type.STRING, description: "Title for slide type" },
            content: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Content array for slide type" },
            front: { type: Type.STRING, description: "Front text for flashcard type" },
            back: { type: Type.STRING, description: "Back text for flashcard type" },
            question: { type: Type.STRING, description: "Question text for mini_question type" },
            options: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Array of exactly 4 options for mini_question type" },
            correctAnswer: { type: Type.STRING, description: "Correct answer for mini_question type" },
            explanation: { type: Type.STRING, description: "Explanation for mini_question type" }
          },
          required: ["type"]
        }
      }
    };

    const combinedPrompt = `You are an expert educational content parser. I will provide you with a raw text block that a teacher has pasted.
Your job is to parse this text into a structured JSON format for an interactive module.
Extract the 'subject', 'gradeLevel', and 'topic' (or Module Title) if they are present at the beginning of the text.
Extract all the content pages. The text may contain Slides, Flashcards, and Interactive Questions.
Map each section to the correct page type:
- 'slide': Needs 'title' and 'content' (array of strings)
- 'flashcard': Needs 'front' and 'back'
- 'mini_question': Needs 'question', 'options' (array of 4 strings), 'correctAnswer' (exact string matching one of the options), and an optional 'explanation'. If no explanation is provided, you can generate a short one.

Here is the raw text:
"""
${rawText}
"""

Return ONLY the structured JSON matching the provided schema.`;

    const parsedData = await createCall(combinedPrompt, megaSchemaProps, ["pages"]);

    const rawPages = parsedData.pages || [];
    
    const pages = rawPages.map((page: any, index: number) => {
      let normalizedPage = { ...page };
      if (page.type === 'slide') {
        let finalTitle = page.title || 'Slide Title';
        let finalContent = page.content;
        
        if (typeof finalContent === 'string') {
           finalContent = [finalContent];
        }
        
        if (finalTitle.length > 100) {
           finalContent = [finalTitle];
           finalTitle = 'Concept Overview';
        }
        
        normalizedPage.title = finalTitle;
        normalizedPage.content = Array.isArray(finalContent) && finalContent.length > 0 ? finalContent : ['Key point 1', 'Key point 2'];
      } else if (page.type === 'flashcard') {
        normalizedPage.front = page.front || page.title || page.question || 'Term';
        normalizedPage.back = page.back || (page.content ? page.content.join(', ') : null) || page.correctAnswer || 'Definition';
      } else if (page.type === 'mini_question') {
        normalizedPage.question = page.question || page.title || page.front || 'Question?';
        normalizedPage.options = page.options && page.options.length > 1 ? page.options : ['Option A', 'Option B', 'Option C', 'Option D'];
        normalizedPage.correctAnswer = page.correctAnswer || normalizedPage.options[0];
      }
      return {
        ...normalizedPage,
        id: `${Date.now()}_${Math.random().toString(36).substr(2, 9)}_${index}`
      };
    });
    
    return {
      topic: parsedData.topic || 'Untitled Module',
      subject: parsedData.subject || 'General',
      gradeLevel: parsedData.gradeLevel || 'Any',
      pages
    };
  });
};

export const generateChalkboardNotesWithGemini = async (
  topic: string,
  gradeLevel: string,
  subject: string = "General",
  subTopic?: string,
  lessonPlanContext?: LessonPlan,
  pedagogicalFocus: 'standard' | 'calculations' | 'language' | 'social_rme' | 'practical_lab' = 'standard',
  customInstruction?: string
): Promise<ChalkboardNotes> => {
  if (!topic?.trim()) throw new Error('Please enter a topic first.');
  return withRateLimit(() => withRetry(async () => {
    const proxyGeminiCall = httpsCallable(functions, 'proxyGeminiCall', { timeout: 300000 });

    const contextSnippet = lessonPlanContext ? `
Context from Lesson Plan:
- Strand / Sub-strand: ${lessonPlanContext.strand || ''} / ${lessonPlanContext.subStrand || ''}
- Content Standard / Indicator: ${lessonPlanContext.contentStandard || ''} / ${lessonPlanContext.indicator || ''}
- Objectives: ${lessonPlanContext.learningObjectives?.join('; ')}
- Key Vocabulary: ${lessonPlanContext.keyVocabulary?.join(', ')}
- Core Activity: ${lessonPlanContext.mainActivity?.slice(0, 300)}
` : '';

    let focusInstruction = '';
    if (pedagogicalFocus === 'calculations') {
      focusInstruction = `Focus heavily on mathematical/scientific formulas, step-by-step worked calculations, clear algebraic or arithmetic steps, and number-based notebook practice questions.`;
    } else if (pedagogicalFocus === 'language') {
      focusInstruction = `Focus on language rules, grammar structures, vocabulary with concise definitions and example sentences, spelling rules, and sentence completion exercises.`;
    } else if (pedagogicalFocus === 'social_rme') {
      focusInstruction = `Focus on clear historical/civic/religious concepts, causes and effects, moral lessons, tabular summaries, and recall exercise questions.`;
    } else if (pedagogicalFocus === 'practical_lab') {
      focusInstruction = `Focus on laboratory/practical experiments: aim, apparatus/materials, stepwise procedure, observations, and conclusion summary with a diagram sketch note.`;
    } else {
      focusInstruction = `Provide a balanced, high-yield classroom chalkboard outline ideal for student exercise books.`;
    }

    const prompt = `Act as an experienced Ghanaian classroom teacher adhering strictly to the NaCCA GES curriculum.
Create clear, student-friendly Chalkboard Notes (the exact concise summary a teacher writes on the chalkboard for students to copy into their exercise notebooks) for:
Subject: "${subject}"
Grade/Class: "${gradeLevel}"
Topic: "${topic}"
${subTopic ? `Sub-Topic: "${subTopic}"` : ''}
${contextSnippet}

Pedagogical Focus: ${focusInstruction}
${customInstruction ? `Special Teacher Request: "${customInstruction}"` : ''}

Structure Requirements:
1. Learning Goal: 1 concise sentence describing what students should achieve today.
2. Key Definitions: 2 to 4 fundamental terms with simple, memorable student definitions.
3. Core Concepts: 3 to 6 bullet points explaining the core rules, steps, or facts.
4. Worked Examples: 1 to 3 practical step-by-step examples (with question and step-by-step solution array).
5. Chalkboard Summary: 2 to 4 bullet points summarizing the lesson takeaway.
6. Exercise Questions: 3 to 5 quick class exercise questions for student notebooks to check understanding (include marks and short answer hints).
7. Diagram Note: Optional 1-sentence prompt if a chalkboard sketch/table is recommended.
8. Chalkboard Summary Table: Optional 2-to-4 column comparison/summary table (title, headers, rows) if suitable for this topic.
9. Exit Ticket: 2 quick 3-minute oral or notebook check questions to wrap up the lesson.
10. Homework Prompt: 1 short homework activity.

Return ONLY a JSON object that strictly matches the schema.`;

    const result = await proxyGeminiCall({
      model: getActiveAiModel(),
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            subject: { type: Type.STRING },
            gradeLevel: { type: Type.STRING },
            topic: { type: Type.STRING },
            subTopic: { type: Type.STRING },
            strand: { type: Type.STRING },
            contentStandard: { type: Type.STRING },
            indicator: { type: Type.STRING },
            learningGoal: { type: Type.STRING },
            keyDefinitions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  term: { type: Type.STRING },
                  definition: { type: Type.STRING }
                },
                required: ["term", "definition"]
              }
            },
            coreConcepts: { type: Type.ARRAY, items: { type: Type.STRING } },
            workedExamples: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  question: { type: Type.STRING },
                  stepByStepSolution: { type: Type.ARRAY, items: { type: Type.STRING } }
                },
                required: ["question", "stepByStepSolution"]
              }
            },
            chalkboardSummary: { type: Type.ARRAY, items: { type: Type.STRING } },
            exerciseQuestions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  question: { type: Type.STRING },
                  marks: { type: Type.NUMBER },
                  answerHint: { type: Type.STRING }
                },
                required: ["question"]
              }
            },
            diagramPrompt: { type: Type.STRING },
            chalkTable: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                headers: { type: Type.ARRAY, items: { type: Type.STRING } },
                rows: {
                  type: Type.ARRAY,
                  items: { type: Type.ARRAY, items: { type: Type.STRING } }
                }
              },
              required: ["title", "headers", "rows"]
            },
            exitTicketQuestions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  question: { type: Type.STRING },
                  expectedAnswer: { type: Type.STRING },
                  timeLimitMinutes: { type: Type.NUMBER }
                },
                required: ["question"]
              }
            },
            homeworkPrompt: { type: Type.STRING }
          },
          required: ["subject", "gradeLevel", "topic", "learningGoal", "keyDefinitions", "coreConcepts", "chalkboardSummary", "exerciseQuestions"]
        }
      }
    });

    const response = result.data as any;
    if (response.text) {
      let rawText = response.text.trim().replace(/^```(json)?/, '').replace(/```$/, '').trim();
      const parsed = JSON.parse(rawText) as ChalkboardNotes;
      parsed.pedagogicalFocus = pedagogicalFocus;
      parsed.createdAt = new Date().toISOString();
      return parsed;
    }
    throw new Error("Failed to generate chalkboard notes");
  }));
};

export type ChalkboardMagicAction = 
  | 'localize_ghana'
  | 'simplify_remedial'
  | 'enrich_visual_table'
  | 'add_exit_ticket'
  | 'deepen_rigor';

export const refineChalkboardNotesWithAi = async (
  notes: ChalkboardNotes,
  action: ChalkboardMagicAction,
  customPrompt?: string
): Promise<ChalkboardNotes> => {
  return withRateLimit(() => withRetry(async () => {
    const proxyGeminiCall = httpsCallable(functions, 'proxyGeminiCall', { timeout: 180000 });

    let instruction = '';
    if (action === 'localize_ghana') {
      instruction = `Inject rich, authentic Ghanaian context into these chalkboard notes: replace generic names with Ghanaian names (Kwame, Ama, Kofi, Mansa), currency with Cedis (GH₵), local Ghanaian foods (yam, plantain, cocoa, kenkey), towns/regions (Kumasi, Tamale, Takoradi, Cape Coast, Volta), local industries, or indigenous Ghanaian scientific/cultural practices.`;
    } else if (action === 'simplify_remedial') {
      instruction = `Differentiate and simplify these chalkboard notes for remedial and inclusive learners. Make definitions ultra-clear and concise, breakdown worked examples into smaller numbered sub-steps, add mnemonic hints, and simplify vocabulary without losing core NaCCA concepts.`;
    } else if (action === 'enrich_visual_table') {
      instruction = `Add or enhance a clean, structured chalkboard summary table (chalkTable with title, 2 to 4 headers, and 3 to 5 rows) or classification matrix that a teacher can easily copy on a chalkboard to clarify comparisons, differences, or categories.`;
    } else if (action === 'add_exit_ticket') {
      instruction = `Create a high-impact 2-question quick exit ticket (exitTicketQuestions) with clear expected answers and 3-minute time limits for the teacher to check learner mastery before dismissing class.`;
    } else if (action === 'deepen_rigor') {
      instruction = `Increase the cognitive rigor of the core concepts, worked examples, and notebook exercises to Bloom's Taxonomy Analysis & Application levels for higher-order critical thinking.`;
    }

    const prompt = `Act as an expert Ghanaian Master Teacher (NaCCA/GES curriculum specialist).
Subject: "${notes.subject}"
Grade: "${notes.gradeLevel}"
Topic: "${notes.topic}"
Sub-Topic: "${notes.subTopic || ''}"

Original Chalkboard Notes:
${JSON.stringify(notes, null, 2)}

Refinement Request:
${instruction}
${customPrompt ? `Additional Instructions: "${customPrompt}"` : ''}

Requirements:
- Preserve existing key structure and improve clarity for chalkboard delivery.
- Return ONLY a JSON object that strictly adheres to the schema.`;

    const result = await proxyGeminiCall({
      model: getActiveAiModel(),
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            subject: { type: Type.STRING },
            gradeLevel: { type: Type.STRING },
            topic: { type: Type.STRING },
            subTopic: { type: Type.STRING },
            strand: { type: Type.STRING },
            contentStandard: { type: Type.STRING },
            indicator: { type: Type.STRING },
            learningGoal: { type: Type.STRING },
            keyDefinitions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  term: { type: Type.STRING },
                  definition: { type: Type.STRING }
                },
                required: ["term", "definition"]
              }
            },
            coreConcepts: { type: Type.ARRAY, items: { type: Type.STRING } },
            workedExamples: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  question: { type: Type.STRING },
                  stepByStepSolution: { type: Type.ARRAY, items: { type: Type.STRING } }
                },
                required: ["question", "stepByStepSolution"]
              }
            },
            chalkboardSummary: { type: Type.ARRAY, items: { type: Type.STRING } },
            exerciseQuestions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  question: { type: Type.STRING },
                  marks: { type: Type.NUMBER },
                  answerHint: { type: Type.STRING }
                },
                required: ["question"]
              }
            },
            diagramPrompt: { type: Type.STRING },
            chalkTable: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                headers: { type: Type.ARRAY, items: { type: Type.STRING } },
                rows: {
                  type: Type.ARRAY,
                  items: { type: Type.ARRAY, items: { type: Type.STRING } }
                }
              },
              required: ["title", "headers", "rows"]
            },
            exitTicketQuestions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  question: { type: Type.STRING },
                  expectedAnswer: { type: Type.STRING },
                  timeLimitMinutes: { type: Type.NUMBER }
                },
                required: ["question"]
              }
            },
            homeworkPrompt: { type: Type.STRING }
          },
          required: ["subject", "gradeLevel", "topic", "learningGoal", "keyDefinitions", "coreConcepts", "chalkboardSummary", "exerciseQuestions"]
        }
      }
    });

    const response = result.data as any;
    if (response.text) {
      let rawText = response.text.trim().replace(/^```(json)?/, '').replace(/```$/, '').trim();
      const parsed = JSON.parse(rawText) as ChalkboardNotes;
      return {
        ...notes,
        ...parsed,
        id: notes.id || `chk_${Date.now()}`
      };
    }
    throw new Error("Failed to refine chalkboard notes");
  }));
};

export interface ExamGenerationParams {
  subject: string;
  gradeLevel: string;
  examTitle: string;
  term?: string;
  academicYear?: string;
  schoolName?: string;
  duration?: string;
  totalMarks?: number;
  sectionAMarks?: number;
  sectionBMarks?: number;
  sectionBRule?: string;
  selectedTopicsOrWeeks: { week_number?: string; topic: string; sub_topics?: string[] }[];
  objectiveCount: number;
  theoryCount: number;
  difficulty?: string;
  includePassage?: boolean;
  includeEssayPrompts?: boolean;
  instructions?: string;
  customPrompt?: string;
}

export const generateExamPaperWithGemini = async (params: ExamGenerationParams): Promise<ExamPaper> => {
  const {
    subject,
    gradeLevel,
    examTitle,
    term = "Term 1",
    academicYear = "2026/2027",
    schoolName = "BASIC EDUCATION SCHOOL",
    duration = "1 Hour 45 Minutes",
    totalMarks = 100,
    sectionAMarks = 40,
    sectionBMarks = 60,
    sectionBRule = "Answer Question 1 (Compulsory) and any other 3 questions.",
    selectedTopicsOrWeeks,
    objectiveCount = 20,
    theoryCount = 4,
    difficulty = "Standard",
    includePassage = false,
    includeEssayPrompts = false,
    instructions = "Answer all questions in Section A and Section B as directed.",
    customPrompt
  } = params;

  if (!subject?.trim() || !gradeLevel?.trim()) {
    throw new Error('Please specify both subject and grade level for the examination.');
  }

  return withRateLimit(() => withRetry(async () => {
    const proxyGeminiCall = httpsCallable(functions, 'proxyGeminiCall', { timeout: 300000 });

    const topicsList = selectedTopicsOrWeeks.map(w => 
      `- ${w.week_number ? `${w.week_number}: ` : ''}${w.topic} ${w.sub_topics && w.sub_topics.length ? `(Sub-topics: ${w.sub_topics.join(', ')})` : ''}`
    ).join('\n');

    const lowerSubj = (subject || '').toLowerCase();
    const isComputing = lowerSubj.includes('comput') || lowerSubj.includes('ict') || lowerSubj.includes('cmputing') || lowerSubj.includes('information tech');
    const isScience = !isComputing && (lowerSubj.includes('science') || lowerSubj.includes('physics') || lowerSubj.includes('biology') || lowerSubj.includes('chemistry'));
    const isLanguage = lowerSubj.includes('english') || lowerSubj.includes('french') || lowerSubj.includes('ghanaian') || lowerSubj.includes('twi') || lowerSubj.includes('fante') || lowerSubj.includes('ga');
    const isMath = lowerSubj.includes('math') || lowerSubj.includes('numeracy') || lowerSubj.includes('arithmetic');
    const isSocial = lowerSubj.includes('social') || lowerSubj.includes('owop') || lowerSubj.includes('our world');
    const isRme = lowerSubj.includes('rme') || lowerSubj.includes('religio') || lowerSubj.includes('moral');
    const isCareerTech = lowerSubj.includes('career') || (lowerSubj.includes('technol') && !isComputing);

    let subjectSpecificGuidelines = '';
    if (isComputing) {
      subjectSpecificGuidelines = `
- CRITICAL SUBJECT ENFORCEMENT (COMPUTING / ICT):
  * All questions MUST strictly assess Information and Communications Technology / Computing.
  * Topics: Computer Hardware (Parts of Mouse, System Unit, Monitor, Keyboard, Storage Media), Software, Operating Systems, File Management, MS Office (Word, Excel, PowerPoint), Scratch Programming, Algorithms, Internet & Web Navigation, Cyber Safety, and Health/Ergonomics in ICT.
  * ABSOLUTELY DO NOT generate questions on Biology, Chemistry, Physics, Agricultural Science, or Living/Non-living things unless in the context of digital technology.
  * Section B Question 1 should feature authentic computing practicals, interface workflows, keyboard shortcut actions, or diagram labeling (e.g. labeling parts of a computer mouse: left button, right button, scroll wheel, body/cable; or computer hardware system).`;
    } else if (isScience) {
      subjectSpecificGuidelines = `
- SUBJECT REQUIREMENT (INTEGRATED SCIENCE):
  * Question 1 of Section B MUST be a Practical/Experimental question based on Ghanaian BECE/NaCCA standards (e.g. experimental setup, identifying labeled apparatus, observing biological specimens, or electric circuits).
  * Section A should balance Diversity of Matter, Cycles, Systems, Forces & Energy, and Humans & the Environment.`;
    } else if (isLanguage) {
      subjectSpecificGuidelines = `
- SUBJECT REQUIREMENT (LANGUAGE & LITERACY): Section A must cover Lexis, Structure, Antonyms/Synonyms, and Grammar.
- Section B must include a rich Reading Comprehension passage with inference questions and 2-3 composition/essay prompt options (e.g. Formal/Informal Letter, Descriptive Essay, Article).`;
    } else if (isMath) {
      subjectSpecificGuidelines = `
- SUBJECT REQUIREMENT (MATHEMATICS): Questions must feature clear mathematical problems with sub-parts a(i), a(ii), b, c and step-by-step scoring guides for working marks (M), method marks, and accuracy marks (A).`;
    } else if (isSocial) {
      subjectSpecificGuidelines = `
- SUBJECT REQUIREMENT (SOCIAL STUDIES / OWOP): Questions must cover The Environment, Governance and Citizenship, Socio-Economic Development, and Cultural Heritage of Ghana.`;
    } else if (isRme) {
      subjectSpecificGuidelines = `
- SUBJECT REQUIREMENT (RELIGIOUS AND MORAL EDUCATION): Questions must cover God and Creation, Religious Practices (Christianity, Islam, Traditional), Moral Teachings, and Exemplary Religious Leaders in Ghana.`;
    } else if (isCareerTech) {
      subjectSpecificGuidelines = `
- SUBJECT REQUIREMENT (CAREER TECHNOLOGY): Questions must cover Workshop Safety, Measuring and Marking Tools, Materials for Production (Wood, Metal, Plastics), and Food & Clothing Technology.`;
    }

    const prompt = `Act as a Senior Chief Examiner and Curriculum Specialist for the National Council for Curriculum and Assessment (NaCCA) and West African Examinations Council (WAEC).

Create an authentic, balanced, high-standard examination paper for:
- Institution / School: "${schoolName}"
- Examination: "${examTitle}" (${term}, Academic Year ${academicYear})
- Class / Grade: "${gradeLevel}"
- Subject: "${subject}"
- Duration: "${duration}"
- Total Marks: ${totalMarks} Marks (Section A: ${sectionAMarks} Marks, Section B: ${sectionBMarks} Marks)
- Section B Choice Rule: "${sectionBRule}"
- Target Cognitive Level / Difficulty: ${difficulty} (Blooms Taxonomy: Knowledge, Comprehension, Application, Analysis)

Syllabus Scope & Strands Covered:
${topicsList || `General ${subject} syllabus for ${gradeLevel}`}

${subjectSpecificGuidelines}

${customPrompt ? `Special Teacher Instructions: ${customPrompt}\n` : ''}

Authentic Ghanaian School Examination Format Requirements:
1. Section A (Objective Test): Exactly ${objectiveCount} multiple choice questions (MCQs).
   - Format: Use authentic school test phrasing. Include a healthy mix of fill-in-the-blank style questions (e.g., "A computer is an ___________ machine that helps us work.", "The brain of the computer is the ___________."), identification questions ("Which of the following is an input device?"), and definition/function questions.
   - 4 options per question clearly labeled A, B, C, D with concise, unambiguous choices.
   - Provide the distinct correct answer letter (A, B, C, or D) and a short explanation.
   - MANDATORY NACCA ALIGNMENT: Provide the exact curriculum strand name and indicator code (e.g. indicator: "B4.1.1.1", strand: "Components of Computers") for every question.

2. Section B (Theory / Written Questions): Exactly ${theoryCount} structured questions.
   - Format: Direct, high-yield classroom questions using command words: **What is**, **State**, **Mention**, **Name any three (3)**, **Explain**, **List**, **Differentiate**.
   - Structured sub-parts (e.g. subLabel: "a", "b", "c" or "i", "ii", "iii", "iv", "v").
   - Explicit marks per sub-question (e.g. 1 mark, 2 marks, 3 marks, 5 marks) clearly summing to the question's totalMarks.
   - Include clear diagram prompts or verbal sketches if relevant to science/computing/geometry.
   - Comprehensive marking guide / model answer with point allocations for teachers.
   - MANDATORY NACCA ALIGNMENT: Provide the exact curriculum strand name and indicator code for every question.

3. Reading Passage / Essay Prompts:
   - ${includePassage || isLanguage ? 'Include a comprehension passage with title and clear body text.' : 'Reading passage only if relevant.'}
   - ${includeEssayPrompts || isLanguage ? 'Include essayPrompts with title and 2-3 essay choices.' : ''}

Return ONLY a JSON object strictly matching the schema.`;

    const result = await proxyGeminiCall({
      model: getActiveAiModel(),
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            schoolName: { type: Type.STRING },
            examTitle: { type: Type.STRING },
            term: { type: Type.STRING },
            academicYear: { type: Type.STRING },
            subject: { type: Type.STRING },
            gradeLevel: { type: Type.STRING },
            duration: { type: Type.STRING },
            totalMarks: { type: Type.NUMBER },
            sectionAMarks: { type: Type.NUMBER },
            sectionBMarks: { type: Type.NUMBER },
            sectionBRule: { type: Type.STRING },
            instructions: { type: Type.STRING },
            sectionAInstructions: { type: Type.STRING },
            sectionBInstructions: { type: Type.STRING },
            readingPassage: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                body: { type: Type.STRING }
              }
            },
            essayPrompts: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                options: { type: Type.ARRAY, items: { type: Type.STRING } }
              }
            },
            objectiveQuestions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  questionNumber: { type: Type.NUMBER },
                  question: { type: Type.STRING },
                  options: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        label: { type: Type.STRING },
                        text: { type: Type.STRING }
                      },
                      required: ["label", "text"]
                    }
                  },
                  correctAnswer: { type: Type.STRING },
                  explanation: { type: Type.STRING },
                  strand: { type: Type.STRING },
                  indicator: { type: Type.STRING }
                },
                required: ["questionNumber", "question", "options", "correctAnswer"]
              }
            },
            theoryQuestions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  questionNumber: { type: Type.NUMBER },
                  title: { type: Type.STRING },
                  passage: { type: Type.STRING },
                  subQuestions: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        subLabel: { type: Type.STRING },
                        text: { type: Type.STRING },
                        marks: { type: Type.NUMBER },
                        markingGuide: { type: Type.STRING }
                      },
                      required: ["subLabel", "text", "marks", "markingGuide"]
                    }
                  },
                  totalMarks: { type: Type.NUMBER },
                  strand: { type: Type.STRING },
                  indicator: { type: Type.STRING }
                },
                required: ["questionNumber", "subQuestions", "totalMarks"]
              }
            }
          },
          required: ["examTitle", "subject", "gradeLevel", "duration", "totalMarks", "instructions", "objectiveQuestions", "theoryQuestions"]
        }
      }
    });

    const response = result.data as any;
    if (response.text) {
      let rawText = response.text.trim().replace(/^```(json)?/, '').replace(/```$/, '').trim();
      const parsed = JSON.parse(rawText) as ExamPaper;
      if (parsed.objectiveQuestions) {
        parsed.objectiveQuestions = parsed.objectiveQuestions.map((q, idx) => ({
          ...q,
          id: `obj_${Date.now()}_${idx}`,
          questionNumber: q.questionNumber || idx + 1
        }));
      }
      if (parsed.theoryQuestions) {
        parsed.theoryQuestions = parsed.theoryQuestions.map((q, idx) => ({
          ...q,
          id: `thy_${Date.now()}_${idx}`,
          questionNumber: q.questionNumber || idx + 1
        }));
      }
      return {
        ...parsed,
        schoolName: parsed.schoolName || schoolName,
        academicYear: parsed.academicYear || academicYear,
        term: parsed.term || term,
        sectionAMarks: parsed.sectionAMarks || sectionAMarks,
        sectionBMarks: parsed.sectionBMarks || sectionBMarks,
        sectionBRule: parsed.sectionBRule || sectionBRule,
        setName: "Set A",
        createdAt: Date.now()
      };
    }
    throw new Error("Failed to generate examination paper");
  }));
};

export const generateSingleObjectiveQuestion = async (
  subject: string,
  gradeLevel: string,
  topic: string,
  questionNumber: number,
  excludeQuestionText?: string
): Promise<ExamObjectiveQuestion> => {
  return withRateLimit(() => withRetry(async () => {
    const proxyGeminiCall = httpsCallable(functions, 'proxyGeminiCall', { timeout: 180000 });

    const isComputing = (subject || '').toLowerCase().includes('comput') || (subject || '').toLowerCase().includes('ict');
    const prompt = `Act as an expert Ghanaian curriculum exam developer.
Generate ONE single multiple-choice question strictly for:
- Subject: "${subject}"
- Class: "${gradeLevel}"
- Topic/Strand: "${topic}"
- Question Number: ${questionNumber}
${excludeQuestionText ? `- Must be completely different from this previous question: "${excludeQuestionText}"` : ''}

Strict Subject Rule:
- ${isComputing ? 'MUST be strictly a Computing / ICT question (e.g. computer hardware, mouse, keyboard, software, MS Office, Scratch, internet). DO NOT generate general science, biology, chemistry, or physics.' : `Must be strictly a ${subject} question.`}

Requirements:
- 4 clear options lettered A, B, C, D.
- Clear correctAnswer (A, B, C, or D).
- Short explanation for marking guide.

Return ONLY a JSON object.`;

    const result = await proxyGeminiCall({
      model: getActiveAiModel(),
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            questionNumber: { type: Type.NUMBER },
            question: { type: Type.STRING },
            options: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  label: { type: Type.STRING },
                  text: { type: Type.STRING }
                },
                required: ["label", "text"]
              }
            },
            correctAnswer: { type: Type.STRING },
            explanation: { type: Type.STRING },
            strand: { type: Type.STRING }
          },
          required: ["question", "options", "correctAnswer"]
        }
      }
    });

    const response = result.data as any;
    if (response.text) {
      let rawText = response.text.trim().replace(/^```(json)?/, '').replace(/```$/, '').trim();
      const parsed = JSON.parse(rawText) as ExamObjectiveQuestion;
      return {
        ...parsed,
        id: `obj_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        questionNumber
      };
    }
    throw new Error("Failed to generate replacement question");
  }));
};

export const generateSingleTheoryQuestion = async (
  subject: string,
  gradeLevel: string,
  topic: string,
  questionNumber: number,
  totalMarks: number = 20
): Promise<ExamTheoryQuestion> => {
  return withRateLimit(() => withRetry(async () => {
    const proxyGeminiCall = httpsCallable(functions, 'proxyGeminiCall', { timeout: 180000 });

    const isComputing = (subject || '').toLowerCase().includes('comput') || (subject || '').toLowerCase().includes('ict');
    const prompt = `Act as an expert Ghanaian curriculum exam developer.
Generate ONE structured / essay theory question strictly for:
- Subject: "${subject}"
- Class: "${gradeLevel}"
- Topic/Strand: "${topic}"
- Question Number: ${questionNumber}
- Total Marks: ${totalMarks}

Strict Subject Rule:
- ${isComputing ? 'MUST be strictly a Computing / ICT question (e.g. computer hardware, mouse, keyboard, software, MS Office, Scratch, internet). DO NOT generate general science, biology, chemistry, or physics.' : `Must be strictly a ${subject} question.`}

Requirements:
- 2 to 4 structured sub-parts (subLabel: "a", "b", "c" or "i", "ii").
- Marks per sub-part summing up to ${totalMarks}.
- Detailed marking guide / expected model answer.

Return ONLY a JSON object.`;

    const result = await proxyGeminiCall({
      model: getActiveAiModel(),
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            questionNumber: { type: Type.NUMBER },
            title: { type: Type.STRING },
            passage: { type: Type.STRING },
            subQuestions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  subLabel: { type: Type.STRING },
                  text: { type: Type.STRING },
                  marks: { type: Type.NUMBER },
                  markingGuide: { type: Type.STRING }
                },
                required: ["subLabel", "text", "marks", "markingGuide"]
              }
            },
            totalMarks: { type: Type.NUMBER },
            strand: { type: Type.STRING }
          },
          required: ["subQuestions", "totalMarks"]
        }
      }
    });

    const response = result.data as any;
    if (response.text) {
      let rawText = response.text.trim().replace(/^```(json)?/, '').replace(/```$/, '').trim();
      const parsed = JSON.parse(rawText) as ExamTheoryQuestion;
      return {
        ...parsed,
        id: `thy_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        questionNumber,
        totalMarks
      };
    }
    throw new Error("Failed to generate replacement theory question");
  }));
};

export const suggestHighYieldExamTopics = async (
  subject: string,
  gradeLevel: string,
  term: string,
  availableWeeks: { week_number: string; topic: string; sub_topics?: string[] }[]
): Promise<string[]> => {
  return withRateLimit(() => withRetry(async () => {
    const proxyGeminiCall = httpsCallable(functions, 'proxyGeminiCall', { timeout: 180000 });

    const prompt = `Act as an expert Ghanaian Curriculum Director & West African Examinations Council (WAEC) Chief Examiner.
Class: ${gradeLevel}
Subject: ${subject}
Term: ${term}

Given the following 12-week NaCCA Scheme of Learning weeks and topics:
${availableWeeks.map(w => `${w.week_number}: ${w.topic} (Subtopics: ${w.sub_topics?.join(', ') || 'N/A'})`).join('\n')}

Select the most high-yield, foundational, and core examination weeks (around 6 to 8 weeks) that should form the primary focus of an authentic, comprehensive examination.

Return ONLY a JSON array of the selected week_number strings (e.g. ["Week 1", "Week 2", "Week 4", "Week 5", "Week 7", "Week 8"]).`;

    const result = await proxyGeminiCall({
      model: getActiveAiModel(),
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: { type: Type.STRING }
        }
      }
    });

    const response = result.data as any;
    if (response.text) {
      let rawText = response.text.trim().replace(/^```(json)?/, '').replace(/```$/, '').trim();
      const parsed = JSON.parse(rawText) as string[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
    // Fallback: return first 8 weeks
    return availableWeeks.slice(0, 8).map(w => w.week_number);
  }));
};

export type ExamMagicAction = 'localize_ghana' | 'increase_rigor' | 'simplify_wording' | 'regenerate_distractors';

export const refineObjectiveQuestionWithAi = async (
  question: ExamObjectiveQuestion,
  subject: string,
  gradeLevel: string,
  action: ExamMagicAction
): Promise<ExamObjectiveQuestion> => {
  return withRateLimit(() => withRetry(async () => {
    const proxyGeminiCall = httpsCallable(functions, 'proxyGeminiCall', { timeout: 180000 });

    let instruction = '';
    if (action === 'localize_ghana') {
      instruction = `Rewrite this question and options to set it in an authentic Ghanaian context. Use realistic Ghanaian names (e.g. Kwame, Ama, Kofi, Akosua, Mensah), local towns/cities (e.g. Kumasi, Tamale, Cape Coast, Takoradi, Koforidua), Ghanaian currency (GH₵ / pesewas), local agriculture (cocoa, cassava, maize, tilapia farming), or local traditions. Keep the underlying scientific/mathematical/factual concept and correct answer accurate.`;
    } else if (action === 'increase_rigor') {
      instruction = `Elevate this question to a higher cognitive level (Bloom's Taxonomy: Analysis, Evaluation, or Application). Transform simple factual recall into a multi-step reasoning, scenario-based, or problem-solving question appropriate for ${gradeLevel} ${subject}. Ensure distractors represent common student misconceptions.`;
    } else if (action === 'simplify_wording') {
      instruction = `Simplify the wording and sentence structure of this question for mixed-ability or remedial learners, without making it trivially obvious. Use clear, accessible English, short sentences, and eliminate ambiguous phrasing. Keep the core subject competency intact.`;
    } else if (action === 'regenerate_distractors') {
      instruction = `Keep the question stem and the correct answer (${question.correctAnswer}) intact, but generate 3 brand new, highly plausible, and educational distractor options that reflect real student misconceptions.`;
    }

    const prompt = `Act as an expert Ghanaian curriculum exam developer (NaCCA / WAEC standard).
Subject: "${subject}"
Grade: "${gradeLevel}"
Question Number: ${question.questionNumber}

Original Question:
${JSON.stringify(question, null, 2)}

Task:
${instruction}

Requirements:
- 4 options lettered A, B, C, D.
- Explicit correctAnswer (A, B, C, or D).
- Short explanation for marking scheme.
- Maintain or improve the question's strand metadata.

Return ONLY a JSON object.`;

    const result = await proxyGeminiCall({
      model: getActiveAiModel(),
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            questionNumber: { type: Type.NUMBER },
            question: { type: Type.STRING },
            options: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  label: { type: Type.STRING },
                  text: { type: Type.STRING }
                },
                required: ["label", "text"]
              }
            },
            correctAnswer: { type: Type.STRING },
            explanation: { type: Type.STRING },
            strand: { type: Type.STRING }
          },
          required: ["question", "options", "correctAnswer"]
        }
      }
    });

    const response = result.data as any;
    if (response.text) {
      let rawText = response.text.trim().replace(/^```(json)?/, '').replace(/```$/, '').trim();
      const parsed = JSON.parse(rawText) as ExamObjectiveQuestion;
      return {
        ...question,
        ...parsed,
        id: question.id || `obj_${Date.now()}`,
        questionNumber: question.questionNumber
      };
    }
    throw new Error("Failed to refine question");
  }));
};

export const refineTheoryQuestionWithAi = async (
  question: ExamTheoryQuestion,
  subject: string,
  gradeLevel: string,
  action: ExamMagicAction
): Promise<ExamTheoryQuestion> => {
  return withRateLimit(() => withRetry(async () => {
    const proxyGeminiCall = httpsCallable(functions, 'proxyGeminiCall', { timeout: 180000 });

    let instruction = '';
    if (action === 'localize_ghana') {
      instruction = `Rewrite this structured/essay question to feature authentic Ghanaian contexts, local industries, Ghanaian geographical locations, local materials, or national challenges (e.g. renewable energy in the Volta region, post-harvest losses, local manufacturing). Keep marks and sub-questions structured and balanced.`;
    } else if (action === 'increase_rigor') {
      instruction = `Increase the rigor and depth of this theory question. Replace basic definition questions with 'Compare and contrast', 'Explain with the aid of a diagram', 'Solve the following real-world scenario', or 'Evaluate the outcome'. Total marks must remain ${question.totalMarks || 20}.`;
    } else if (action === 'simplify_wording') {
      instruction = `Simplify the instructions and language of this theory question for clarity. Provide clearer sub-task breakdowns so students clearly understand what is expected for each mark allocation. Total marks must remain ${question.totalMarks || 20}.`;
    } else {
      instruction = `Refine and polish this theory question with clearer mark allocation and comprehensive step-by-step model marking guides.`;
    }

    const prompt = `Act as an expert Ghanaian curriculum exam developer (NaCCA / WAEC Chief Examiner).
Subject: "${subject}"
Grade: "${gradeLevel}"
Question Number: ${question.questionNumber}
Total Marks: ${question.totalMarks || 20}

Original Theory Question:
${JSON.stringify(question, null, 2)}

Task:
${instruction}

Requirements:
- 2 to 4 structured sub-parts (subLabel: "a", "b", "c" or "i", "ii").
- Sub-questions marks must sum to ${question.totalMarks || 20}.
- Detailed step-by-step marking guide for each sub-question.

Return ONLY a JSON object.`;

    const result = await proxyGeminiCall({
      model: getActiveAiModel(),
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            questionNumber: { type: Type.NUMBER },
            title: { type: Type.STRING },
            passage: { type: Type.STRING },
            subQuestions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  subLabel: { type: Type.STRING },
                  text: { type: Type.STRING },
                  marks: { type: Type.NUMBER },
                  markingGuide: { type: Type.STRING }
                },
                required: ["subLabel", "text", "marks", "markingGuide"]
              }
            },
            totalMarks: { type: Type.NUMBER },
            strand: { type: Type.STRING }
          },
          required: ["subQuestions", "totalMarks"]
        }
      }
    });

    const response = result.data as any;
    if (response.text) {
      let rawText = response.text.trim().replace(/^```(json)?/, '').replace(/```$/, '').trim();
      const parsed = JSON.parse(rawText) as ExamTheoryQuestion;
      return {
        ...question,
        ...parsed,
        id: question.id || `thy_${Date.now()}`,
        questionNumber: question.questionNumber,
        totalMarks: question.totalMarks || 20
      };
    }
    throw new Error("Failed to refine theory question");
  }));
};

