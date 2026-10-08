const fs = require('fs');
const file = 'components/InternalAdminPortal.tsx';
let content = fs.readFileSync(file, 'utf8');

// 1. Add imports
content = content.replace(/import \{ checkAdminAccess \} from '\.\.\/services\/adminService';/, "import { checkAdminAccess } from '../services/adminService';\nimport { useDialog } from './GlobalDialogContext';\nimport { useToast } from './GlobalToastContext';");

// 2. Add hooks to InternalAdminPortal component
content = content.replace(/export const InternalAdminPortal: React\.FC = \(\) => \{/, "export const InternalAdminPortal: React.FC = () => {\n  const { confirm, prompt } = useDialog();\n  const { showToast, showError } = useToast();");

// 3. Replace alert() with showError() or showToast() (heuristic: success -> showToast, else showError)
content = content.replace(/alert\((.*?)\)/g, (match, msg) => {
  if (msg.toLowerCase().includes('success') || msg.toLowerCase().includes('deleted')) {
    return `showToast(${msg})`;
  }
  return `showError(${msg})`;
});

// 4. Replace prompt() with await prompt()
content = content.replace(/prompt\((.*?)\)/g, (match, msg) => {
  return `await prompt(${msg})`;
});

// 5. Replace confirm() and window.confirm() with await confirm()
content = content.replace(/(!)?(?:window\.)?confirm\((.*?)\)/g, (match, not, msg) => {
  if (not) {
    return `!(await confirm(${msg}))`;
  }
  return `await confirm(${msg})`;
});

fs.writeFileSync(file, content);
console.log('Done');
