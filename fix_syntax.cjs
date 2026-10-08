const fs = require('fs');
const file = '/Users/user/Downloads/remix_-copy-of-copy-of-lessonplanner-ai-2 (1)/services/geminiService.ts';
let code = fs.readFileSync(file, 'utf8');

// Fix the unbraced if statements
const brokenIfRegex = /if \(response\.text\) let rawText = response\.text\.trim\(\);\s*if \(rawText\.startsWith\('```'\)\) \{\s*rawText = rawText\.replace\(\/\^```\(json\)\?\/\, ''\)\.replace\(\/```\$\/, ''\)\.trim\(\);\s*\}\s*return JSON\.parse\(rawText\)( as [a-zA-Z\[\]]+);/g;

code = code.replace(brokenIfRegex, (match, typeCast) => {
  return `if (response.text) {
      let rawText = response.text.trim();
      if (rawText.startsWith('\`\`\`')) {
        rawText = rawText.replace(/^\`\`\`(json)?/, '').replace(/\`\`\`$/, '').trim();
      }
      return JSON.parse(rawText)${typeCast};
    }`;
});

// Fix the backticks in template literals
code = code.replace(/formatting like ```json\./g, "formatting like code blocks.");

fs.writeFileSync(file, code);
