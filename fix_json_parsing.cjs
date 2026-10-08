const fs = require('fs');
const file = '/Users/user/Downloads/remix_-copy-of-copy-of-lessonplanner-ai-2 (1)/services/geminiService.ts';
let code = fs.readFileSync(file, 'utf8');

// Replace JSON.parse(response.text) with a cleaned version
const jsonParseRegex = /return JSON\.parse\(response\.text\)( as [a-zA-Z\[\]]+);/g;

code = code.replace(jsonParseRegex, (match, typeCast) => {
  return `
      let rawText = response.text.trim();
      if (rawText.startsWith('\`\`\`')) {
        rawText = rawText.replace(/^\`\`\`(json)?/, '').replace(/\`\`\`$/, '').trim();
      }
      return JSON.parse(rawText)${typeCast};
  `.trim();
});

// Append the JSON instruction to the prompts that missed it
code = code.replace(
  /\$\{customPrompt \? 'Additional instructions: ' \+ customPrompt : ''\}`/g,
  `\${customPrompt ? 'Additional instructions: ' + customPrompt : ''} Return ONLY a JSON object that strictly matches the schema. Do not include markdown formatting like \`\`\`json.\``
);

fs.writeFileSync(file, code);
