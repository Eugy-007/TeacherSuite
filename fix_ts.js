import fs from 'fs';
let content = fs.readFileSync('components/StudentPortal.tsx', 'utf-8');

content = content.replace(/let s = studentData\?\.score;\n    if \(s === undefined\) \{\n      s = 0;\n      const answers = studentData\?\.answers \|\| \{\};\n      quizState\.questions\.forEach\(\(q, idx\) => \{\n         if \(answers\[idx\] === q\.correctAnswer\) s\+\+;\n      \}\);\n    \}/, "let s = studentData?.score;\n    if (s === undefined) {\n      let calculated = 0;\n      const answers = studentData?.answers || {};\n      quizState.questions.forEach((q, idx) => {\n         if (answers[idx] === q.correctAnswer) calculated++;\n      });\n      s = calculated;\n    }");

fs.writeFileSync('components/StudentPortal.tsx', content);

