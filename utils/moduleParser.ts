import { ModulePage } from '../types';

export const parseModuleDeterministically = (text: string): { topic: string, subject: string, gradeLevel: string, pages: ModulePage[] } => {
  // Strip common markdown and bullet points to normalize text
  const lines = text.split('\n')
    .map(l => l.replace(/^\s*[-*]\s*/, '')) 
    .map(l => l.replace(/\*\*/g, '').replace(/__/g, '').replace(/^#+\s*/g, '').trim())
    .filter(l => l.length > 0);
  
  let subject = 'General';
  let gradeLevel = 'Any';
  let topic = 'Untitled Module';
  
  const pages: ModulePage[] = [];
  
  let currentIndex = 0;
  
  const isBlockStart = (l: string) => /^(slide|flashcard|question)(?:\s+\d+)?$/i.test(l);
  
  // 1. Extract Metadata
  while (currentIndex < lines.length) {
    const line = lines[currentIndex];
    if (line.toLowerCase().match(/^subject:?$/i) && currentIndex + 1 < lines.length) {
      subject = lines[currentIndex + 1];
      currentIndex += 2;
    } else if (line.toLowerCase().match(/^grade level:?$/i) && currentIndex + 1 < lines.length) {
      gradeLevel = lines[currentIndex + 1];
      currentIndex += 2;
    } else if (line.toLowerCase().match(/^module title:?$/i) && currentIndex + 1 < lines.length) {
      topic = lines[currentIndex + 1];
      currentIndex += 2;
    } else {
      break; 
    }
  }

  // 2. Parse Pages
  while (currentIndex < lines.length) {
    const line = lines[currentIndex];
    
    if (line.toLowerCase().match(/^slide(?:\s+\d+)?$/i)) {
      currentIndex++; 
      const title = currentIndex < lines.length ? lines[currentIndex] : 'Slide Title';
      currentIndex++;
      const content: string[] = [];
      while (currentIndex < lines.length && !isBlockStart(lines[currentIndex])) {
        content.push(lines[currentIndex]);
        currentIndex++;
      }
      pages.push({
        type: 'slide',
        title: title,
        content: content.length > 0 ? content : ['No content provided.'],
        id: `slide_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
      });
    } else if (line.toLowerCase().match(/^flashcard(?:\s+\d+)?$/i)) {
      currentIndex++; 
      let front = 'Term';
      let back = 'Definition';
      
      while (currentIndex < lines.length && !isBlockStart(lines[currentIndex])) {
        const curLine = lines[currentIndex].toLowerCase();
        if (curLine.match(/^front:?$/i)) {
           currentIndex++;
           if (currentIndex < lines.length) {
              front = lines[currentIndex];
           }
        } else if (curLine.match(/^back:?$/i)) {
           currentIndex++;
           if (currentIndex < lines.length) {
              back = lines[currentIndex];
           }
        }
        currentIndex++;
      }
      
      pages.push({
        type: 'flashcard',
        front,
        back,
        id: `flashcard_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
      });
      
    } else if (line.toLowerCase().match(/^question(?:\s+\d+)?$/i)) {
      currentIndex++; 
      const questionText = currentIndex < lines.length ? lines[currentIndex] : 'Question?';
      currentIndex++;
      
      const options: string[] = [];
      let correctAnswer = '';
      let explanation = '';
      
      while (currentIndex < lines.length && !isBlockStart(lines[currentIndex])) {
        const curLine = lines[currentIndex].toLowerCase();
        if (curLine.match(/^options:?$/i)) {
           currentIndex++;
           while (currentIndex < lines.length && 
                  !lines[currentIndex].toLowerCase().match(/^correct answer:?$/i) && 
                  !isBlockStart(lines[currentIndex])) {
             options.push(lines[currentIndex]);
             currentIndex++;
           }
           continue;
        } else if (curLine.match(/^correct answer:?$/i)) {
           currentIndex++;
           if (currentIndex < lines.length && !lines[currentIndex].toLowerCase().match(/^(explanation|options):?$/i) && !isBlockStart(lines[currentIndex])) {
             correctAnswer = lines[currentIndex];
             currentIndex++;
           }
           continue;
        } else if (curLine.match(/^explanation:?$/i)) {
           currentIndex++;
           if (currentIndex < lines.length && !isBlockStart(lines[currentIndex])) {
             explanation = lines[currentIndex];
             currentIndex++;
           }
           continue;
        }
        currentIndex++;
      }
      
      if (options.length !== 4) {
         while (options.length < 4) options.push(`Option ${options.length + 1}`);
         if (options.length > 4) options.splice(4);
      }
      if (!correctAnswer) {
         correctAnswer = options[0];
      } else if (!options.includes(correctAnswer)) {
         const matched = options.find(o => o.toLowerCase().includes(correctAnswer.toLowerCase()) || correctAnswer.toLowerCase().includes(o.toLowerCase()));
         if (matched) correctAnswer = matched;
         else correctAnswer = options[0];
      }
      
      pages.push({
        type: 'mini_question',
        question: questionText,
        options,
        correctAnswer,
        explanation,
        id: `question_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
      });
      
    } else {
      currentIndex++;
    }
  }
  
  if (pages.length === 0) {
    throw new Error("Could not detect any Slides, Flashcards, or Questions in the provided text. Please ensure the formatting includes 'Slide 1', 'Flashcard 1', etc.");
  }
  
  return {
    topic,
    subject,
    gradeLevel,
    pages
  };
};
