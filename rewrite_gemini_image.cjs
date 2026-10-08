const fs = require('fs');
const file = '/Users/user/Downloads/remix_-copy-of-copy-of-lessonplanner-ai-2 (1)/services/geminiService.ts';
let code = fs.readFileSync(file, 'utf8');

const imageBlock = `export const generateLessonPlanFromImage = async (base64Data: string, mimeType: string, customPrompt?: string, customModel?: string): Promise<ScannedWeeklyPlan> => {
  return withRateLimit(() => withRetry(async () => {
    const proxyGeminiCall = httpsCallable(functions, 'proxyGeminiCall');
    const prompt = \`Analyze this image of a lesson plan or syllabus. Extract all the lesson plans into the structured schema format. \${customPrompt ? 'Additional instructions: ' + customPrompt : ''} Return ONLY a JSON object that strictly matches the schema.\`;
    const documentPart = {
      inlineData: {
        data: base64Data,
        mimeType: mimeType, 
      },
    };
    const result = await proxyGeminiCall({
      model: customModel || MODEL_NAME,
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
    if (response.text) return JSON.parse(response.text) as ScannedWeeklyPlan;
    throw new Error("Failed to generate plan from image");
  }));
};`;

code = code.replace(/export const generateLessonPlanFromImage = [\s\S]*?(?=export const generateImage)/, imageBlock + '\n\n');

fs.writeFileSync(file, code);
