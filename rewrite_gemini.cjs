const fs = require('fs');
const file = '/Users/user/Downloads/remix_-copy-of-copy-of-lessonplanner-ai-2 (1)/services/geminiService.ts';
let code = fs.readFileSync(file, 'utf8');

const weeklyPlanBlock = `export const generateWeeklyPlanWithGemini = async (topic: string, grade: string, days: string[], subject: string = "General", customPrompt?: string, customModel?: string): Promise<WeeklyPlan> => {
  if (!topic?.trim()) throw new Error('Please enter a topic before generating a weekly plan.');
  if (days.length === 0) throw new Error('Please select at least one day.');
  return withRateLimit(() => withRetry(async () => {
    const proxyGeminiCall = httpsCallable(functions, 'proxyGeminiCall');
    const prompt = \`Act as an expert teacher. Create a weekly lesson plan for the subject "\${subject}" at the "\${grade}" grade level covering the topic "\${topic}". The plan should be for these specific days: \${days.join(', ')}. \${customPrompt ? 'Additional instructions: ' + customPrompt : ''}\`;
    const result = await proxyGeminiCall({
      model: customModel || MODEL_NAME,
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
    if (response.text) return JSON.parse(response.text) as WeeklyPlan;
    throw new Error("Failed to generate weekly plan");
  }));
};`;

const quizBlock = `export const generateQuizWithGemini = async (topic: string, grade: string, difficulty: string = "Mixed", customPrompt?: string, customModel?: string): Promise<QuizQuestion[]> => {
  if (!topic?.trim()) throw new Error('Please enter a topic before generating a quiz.');
  return withRateLimit(() => withRetry(async () => {
    const proxyGeminiCall = httpsCallable(functions, 'proxyGeminiCall');
    const prompt = \`Act as an expert teacher. Create a multiple-choice quiz for the "\${grade}" grade level covering the topic "\${topic}". Difficulty level: \${difficulty}. \${customPrompt ? 'Additional instructions: ' + customPrompt : ''} Generate exactly 5 questions.\`;
    const result = await proxyGeminiCall({
      model: customModel || MODEL_NAME,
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
              correctAnswer: { type: Type.STRING }
            },
            required: ["question", "options", "correctAnswer"]
          }
        }
      }
    });
    const response = result.data as any;
    if (response.text) return JSON.parse(response.text) as QuizQuestion[];
    throw new Error("Failed to generate quiz");
  }));
};`;

const slideBlock = `export const generateSlidesWithGemini = async (topic: string, grade: string, customPrompt?: string, customModel?: string): Promise<Slide[]> => {
  if (!topic?.trim()) throw new Error('Please enter a topic before generating slides.');
  return withRateLimit(() => withRetry(async () => {
    const proxyGeminiCall = httpsCallable(functions, 'proxyGeminiCall');
    const prompt = \`Act as an expert teacher. Create presentation slides for the "\${grade}" grade level covering the topic "\${topic}". \${customPrompt ? 'Additional instructions: ' + customPrompt : ''} Generate exactly 5-8 slides.\`;
    const result = await proxyGeminiCall({
      model: customModel || MODEL_NAME,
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
    if (response.text) return JSON.parse(response.text) as Slide[];
    throw new Error("Failed to generate slides");
  }));
};`;

// Using regex replacements
code = code.replace(/export const generateWeeklyPlanWithGemini = [\s\S]*?(?=export const generateQuizWithGemini)/, weeklyPlanBlock + '\n\n');
code = code.replace(/export const generateQuizWithGemini = [\s\S]*?(?=export const generateSlidesWithGemini)/, quizBlock + '\n\n');
code = code.replace(/export const generateSlidesWithGemini = [\s\S]*?(?=export const generateLessonPlanFromImage)/, slideBlock + '\n\n');

fs.writeFileSync(file, code);
