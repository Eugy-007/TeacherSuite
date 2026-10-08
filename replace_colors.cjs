const fs = require('fs');
const path = require('path');

const replacements = [
  // Dark Mode
  { from: /bg-slate-900/g, to: 'bg-[#080a10]' },
  { from: /bg-slate-800\/60/g, to: 'bg-[#111422]/60' },
  { from: /bg-slate-800\/50/g, to: 'bg-[#111422]/50' },
  { from: /bg-slate-800/g, to: 'bg-[#111422]' },
  { from: /border-slate-800/g, to: 'border-[#1e243d]' },
  { from: /border-slate-700/g, to: 'border-[#2a3154]' },
  { from: /text-slate-100/g, to: 'text-[#f8fafc]' },
  { from: /text-slate-200/g, to: 'text-[#e2e8f0]' },
  { from: /text-slate-300/g, to: 'text-[#cbd5e1]' },
  { from: /text-slate-400/g, to: 'text-[#94a3b8]' },
  { from: /text-slate-500/g, to: 'text-[#64748b]' },
  
  // Accents Dark
  { from: /indigo-300/g, to: '[#00c0f3]' },
  { from: /indigo-400/g, to: '[#00c0f3]' },
  { from: /indigo-500/g, to: '[#456ef4]' },
  { from: /indigo-600/g, to: '[#3a5ed8]' },
  
  // Light Mode Canvas
  { from: /bg-slate-50\/50/g, to: 'bg-[#f6f8fc]/50' },
  { from: /bg-slate-50/g, to: 'bg-[#f6f8fc]' },
  { from: /bg-slate-100/g, to: 'bg-[#e1e7f0]' },
  { from: /border-slate-100/g, to: 'border-[#e1e7f0]' },
  { from: /border-slate-200/g, to: 'border-[#e1e7f0]' },
  { from: /border-slate-300/g, to: 'border-[#cbd5e1]' },
  { from: /text-slate-600/g, to: 'text-[#334155]' },
  { from: /text-slate-700/g, to: 'text-[#0f172a]' },
  { from: /text-slate-800/g, to: 'text-[#0f172a]' },
  { from: /text-slate-900/g, to: 'text-[#0f172a]' },
  
  // Accents Light
  { from: /teal-50/g, to: '[#456ef4]/10' },
  { from: /teal-200/g, to: '[#456ef4]/20' },
  { from: /teal-500/g, to: '[#456ef4]' },
  { from: /teal-800/g, to: '[#0f172a]' }
];

function walk(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  list.forEach(function(file) {
    file = dir + '/' + file;
    const stat = fs.statSync(file);
    if (stat && stat.isDirectory()) { 
      results = results.concat(walk(file));
    } else { 
      if(file.endsWith('.tsx') && !file.includes('InternalAdminPortal')) {
          results.push(file);
      }
    }
  });
  return results;
}

const files = walk('./components');
files.push('./App.tsx');

files.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');
  let original = content;
  
  replacements.forEach(r => {
    content = content.replace(r.from, r.to);
  });
  
  if(content !== original) {
    fs.writeFileSync(file, content, 'utf8');
    console.log(`Updated ${file}`);
  }
});
