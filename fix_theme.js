import fs from 'fs';
let content = fs.readFileSync('components/LiveQuizDashboard.tsx', 'utf-8');

content = content.replace(/theme\.bgPanel/g, "isDark ? 'bg-[#111422]' : 'bg-white'");
content = content.replace(/theme\.border/g, "isDark ? 'border-[#2a3154]' : 'border-[#e1e7f0]'");
content = content.replace(/theme\.textSecondary/g, "theme.textMuted");
content = content.replace(/theme\.bgInput/g, "isDark ? 'bg-[#080a10]' : 'bg-[#f6f8fc]'");
content = content.replace(/theme\.text/g, "theme.textBody");
content = content.replace(/interface LiveQuizDashboardProps \{/, "interface LiveQuizDashboardProps {\n  isDark?: boolean;");
content = content.replace(/export const LiveQuizDashboard: React\.FC<LiveQuizDashboardProps> = \(\{ pin, theme, onClose \}\) => \{/, "export const LiveQuizDashboard: React.FC<LiveQuizDashboardProps> = ({ pin, theme, isDark, onClose }) => {");

fs.writeFileSync('components/LiveQuizDashboard.tsx', content);

let rdContent = fs.readFileSync('components/ResourcesDisplay.tsx', 'utf-8');
rdContent = rdContent.replace(/<LiveQuizDashboard pin=\{liveQuizPin\} theme=\{theme\} onClose=\{\(\) => setLiveQuizPin\(null\)\} \/>/, "<LiveQuizDashboard pin={liveQuizPin} theme={theme} isDark={isDark} onClose={() => setLiveQuizPin(null)} />");
fs.writeFileSync('components/ResourcesDisplay.tsx', rdContent);
