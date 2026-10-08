import fs from 'fs';
let content = fs.readFileSync('components/LiveQuizDashboard.tsx', 'utf-8');

content = content.replace(/theme\.textBodyMuted/g, "theme.textMuted");
// and fix the index implicit any:
content = content.replace(/const correctCount = Object.keys\(student.answers \|\| \{\}\)\.filter\(qIdx => student.answers\[qIdx\] === quizState.questions\[Number\(qIdx\)\]\.correctAnswer\)\.length;/g, 
"const correctCount = Object.keys(student.answers || {}).filter(qIdx => student.answers[Number(qIdx)] === quizState.questions[Number(qIdx)].correctAnswer).length;");


fs.writeFileSync('components/LiveQuizDashboard.tsx', content);

