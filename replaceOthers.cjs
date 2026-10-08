const fs = require('fs');

const files = [
  'components/Settings.tsx',
  'components/LessonDisplay.tsx',
  'components/ClassMessaging.tsx',
  'components/VoucherManagementDashboard.tsx',
  'components/ClassAnalytics.tsx'
];

files.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');

  // Add imports if not present
  if (!content.includes('GlobalToastContext')) {
    // try to find a good spot to insert imports
    content = content.replace(/(import React.*?;\n)/, "$1import { useDialog } from './GlobalDialogContext';\nimport { useToast } from './GlobalToastContext';\n");
  }

  // Inject hooks into the component. Find export const Component = ...
  content = content.replace(/(export const \w+: React\.FC(<.*?>)? = \([^)]*\) => \{)\n/, "$1\n  const { confirm } = useDialog();\n  const { showToast, showError } = useToast();\n");

  // special case for function Component() {
  content = content.replace(/(export default function \w+\(.*\) \{)\n/, "$1\n  const { confirm } = useDialog();\n  const { showToast, showError } = useToast();\n");

  // Replace alert()
  content = content.replace(/alert\((.*?)\)/g, (match, msg) => {
    if (msg.toLowerCase().includes('success') || msg.toLowerCase().includes('deleted')) {
      return `showToast(${msg})`;
    }
    return `showError(${msg})`;
  });

  // Replace confirm()
  content = content.replace(/(!)?(?:window\.)?confirm\((.*?)\)/g, (match, not, msg) => {
    // If it's already awaited, skip (though unlikely here)
    if (match.includes('await confirm')) return match;
    
    if (not) {
      return `!(await confirm(${msg}))`;
    }
    return `await confirm(${msg})`;
  });

  fs.writeFileSync(file, content);
  console.log('Processed', file);
});
