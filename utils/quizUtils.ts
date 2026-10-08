import { QuizQuestion } from '../types';

export const parseBulkQuestions = (text: string): QuizQuestion[] => {
  const questions: QuizQuestion[] = [];
  const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);
  
  let currentQ: Partial<QuizQuestion> & { currentOptions: string[], exp?: string } = { currentOptions: [] };
  
  const saveCurrentQ = () => {
    if (currentQ.question && currentQ.currentOptions.length >= 2 && currentQ.correctAnswer) {
      const ansLetter = currentQ.correctAnswer.toUpperCase();
      let ansText = '';
      if (ansLetter === 'A' && currentQ.currentOptions[0]) ansText = currentQ.currentOptions[0];
      if (ansLetter === 'B' && currentQ.currentOptions[1]) ansText = currentQ.currentOptions[1];
      if (ansLetter === 'C' && currentQ.currentOptions[2]) ansText = currentQ.currentOptions[2];
      if (ansLetter === 'D' && currentQ.currentOptions[3]) ansText = currentQ.currentOptions[3];
      if (ansLetter === 'E' && currentQ.currentOptions[4]) ansText = currentQ.currentOptions[4];
      if (ansLetter === 'F' && currentQ.currentOptions[5]) ansText = currentQ.currentOptions[5];
      
      const newQuestion: QuizQuestion = {
        question: currentQ.question.replace(/^\d+[\.\)]\s*/, ''),
        options: currentQ.currentOptions,
        correctAnswer: ansText || ansLetter
      };
      if (currentQ.exp) {
        newQuestion.explanation = currentQ.exp;
      }
      questions.push(newQuestion);
    }
    currentQ = { currentOptions: [] };
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const optMatch = line.match(/^([A-F])[\.\)]\s*(.*)/i);
    const ansMatch = line.match(/^Answer:\s*([A-F])/i);
    const expMatch = line.match(/^Explanation:\s*(.*)/i);

    if (ansMatch) {
      currentQ.correctAnswer = ansMatch[1];
    } else if (expMatch) {
      currentQ.exp = expMatch[1];
    } else if (optMatch) {
      const idx = optMatch[1].toUpperCase().charCodeAt(0) - 65;
      currentQ.currentOptions[idx] = optMatch[2];
    } else {
      if (currentQ.question && currentQ.currentOptions.length > 0) {
        saveCurrentQ();
      }
      if (!currentQ.question) {
        currentQ.question = line;
      } else {
        currentQ.question += ' ' + line;
      }
    }
  }
  saveCurrentQ();
  
  if (questions.length === 0) {
     throw new Error("Could not find any questions. Ensure they have A, B, C, D options and an 'Answer:' line.");
  }
  
  return questions;
};
