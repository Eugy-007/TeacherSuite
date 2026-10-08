const fs = require('fs');

const filesToFix = [
  'components/InternalAdminPortal.tsx',
  'components/ResourcesDisplay.tsx',
  'components/Settings.tsx',
  'components/LessonDisplay.tsx',
  'components/ClassMessaging.tsx',
  'components/VoucherManagementDashboard.tsx',
  'components/ClassAnalytics.tsx',
  'components/StudentPortal.tsx',
  'components/QuizEditor.tsx'
];

filesToFix.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');

  // Replace showToast("string") with showSuccess("string")
  content = content.replace(/showToast\((`[^`]+`|'[^']+'|"[^"]+"|[^,]+)\)/g, (match, p1) => {
    // Check if it's already an object literal
    if (p1.trim().startsWith('{')) return match;
    return `showSuccess(${p1})`;
  });
  
  // Make sure we extract showSuccess if it's not extracted
  content = content.replace(/const \{ (.*?)showToast(.*?) \} = useToast\(\);/g, (match, p1, p2) => {
    let vars = p1 + "showSuccess" + p2;
    if (!vars.includes('showError')) vars += ', showError';
    return `const { ${vars} } = useToast();`;
  });

  if (file === 'components/InternalAdminPortal.tsx') {
    if (!content.includes('const { confirm, prompt } = useDialog();')) {
      content = content.replace(/(export const InternalAdminPortal: React\.FC<AdminPortalProps> = \([^)]*\) => \{)\n/, "$1\n  const { confirm, prompt } = useDialog();\n  const { showSuccess, showError } = useToast();\n");
    }
  }

  // Also replace showToast with showSuccess in the hook destructuring if it's just { showToast, showError }
  content = content.replace(/const \{ showError, showToast \} = useToast\(\);/g, "const { showError, showSuccess } = useToast();");
  content = content.replace(/const \{ showToast, showError \} = useToast\(\);/g, "const { showSuccess, showError } = useToast();");

  fs.writeFileSync(file, content);
  console.log('Fixed', file);
});
