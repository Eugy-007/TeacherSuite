const fs = require('fs');
let code = fs.readFileSync('components/InternalAdminPortal.tsx', 'utf8');

const modalsCode = `        {/* Modals for List Edits */}
        {editingListRealName && (
          <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className={\`w-full max-w-sm rounded-2xl p-6 \${t.card}\`}>
              <h3 className="text-lg font-bold mb-4">Edit Real Name</h3>
              <p className={\`text-sm mb-4 \${t.muted}\`}>Set the real name for {editingListRealName.name}</p>
              <input
                type="text"
                value={editingListRealName.realName}
                onChange={(e) => setEditingListRealName(prev => prev ? {...prev, realName: e.target.value} : null)}
                placeholder="Enter real name..."
                className={\`w-full mb-6 p-3 rounded-xl border \${t.input}\`}
              />
              <div className="flex gap-3 justify-end">
                <button
                  onClick={() => setEditingListRealName(null)}
                  className={\`px-4 py-2 rounded-xl font-bold \${t.buttonGhost}\`}
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveListRealName}
                  disabled={!!actionLoading}
                  className={\`px-4 py-2 rounded-xl font-bold bg-purple-600 hover:bg-purple-500 text-white flex items-center gap-2 disabled:opacity-50\`}
                >
                  {actionLoading === \`edit-name-\${editingListRealName.id}\` ? (
                    <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  ) : <Check size={16} />}
                  Save
                </button>
              </div>
            </div>
          </div>
        )}

        {editingListTeachers && (
          <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className={\`w-full max-w-sm rounded-2xl p-6 \${t.card}\`}>
              <h3 className="text-lg font-bold mb-4">Assign Teachers</h3>
              <p className={\`text-sm mb-4 \${t.muted}\`}>Enter comma-separated Teacher UIDs</p>
              <textarea
                value={editingListTeachers.teacherIds}
                onChange={(e) => setEditingListTeachers(prev => prev ? {...prev, teacherIds: e.target.value} : null)}
                placeholder="teacherId1, teacherId2..."
                rows={3}
                className={\`w-full mb-6 p-3 rounded-xl border \${t.input}\`}
              />
              <div className="flex gap-3 justify-end">
                <button
                  onClick={() => setEditingListTeachers(null)}
                  className={\`px-4 py-2 rounded-xl font-bold \${t.buttonGhost}\`}
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveListTeachers}
                  disabled={!!actionLoading}
                  className={\`px-4 py-2 rounded-xl font-bold bg-purple-600 hover:bg-purple-500 text-white flex items-center gap-2 disabled:opacity-50\`}
                >
                  {actionLoading === \`edit-teachers-\${editingListTeachers.id}\` ? (
                    <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  ) : <Check size={16} />}
                  Save
                </button>
              </div>
            </div>
          </div>
        )}`;

// 1. Remove the misplaced modals
code = code.replace(modalsCode, '');

// 2. Fix the broken topbar divs
const brokenTopbar = `          <div className={\`inline-flex items-center gap-2 px-2.5 py-1 rounded-full border \${lStyles.bg} transition-colors\`}>
            <span className={\`w-1.5 h-1.5 rounded-full \${lStyles.dot} animate-pulse\`} />
            Vertex AI: ~{latency}ms
          <div className={\`inline-flex items-center gap-2 px-2.5 py-1 rounded-full border \${isDarkMode ? 'bg-blue-500/10 text-blue-400 border-blue-500/20' : 'bg-blue-50 text-blue-700 border-blue-200'}\`}>
            <DollarSign size={10} className="opacity-70" />
            GCP Spend: $142.50 / $500 Limit
          </div>
      </div>
    </div>
  );`;

const fixedTopbar = `          <div className={\`inline-flex items-center gap-2 px-2.5 py-1 rounded-full border \${lStyles.bg} transition-colors\`}>
            <span className={\`w-1.5 h-1.5 rounded-full \${lStyles.dot} animate-pulse\`} />
            Vertex AI: ~{latency}ms
          </div>
          <div className={\`inline-flex items-center gap-2 px-2.5 py-1 rounded-full border \${isDarkMode ? 'bg-blue-500/10 text-blue-400 border-blue-500/20' : 'bg-blue-50 text-blue-700 border-blue-200'}\`}>
            <DollarSign size={10} className="opacity-70" />
            GCP Spend: $142.50 / $500 Limit
          </div>
        </div>
      </div>`;

// Note: there might be a whitespace issue. Let's just use regex.
code = code.replace(/Vertex AI: ~\{latency\}ms\n\s*<div className/g, 'Vertex AI: ~{latency}ms\n          </div>\n          <div className');
code = code.replace(/GCP Spend: \$142\.50 \/ \$500 Limit\n\s*<\/div>\n\s*<\/div>\n\s*<\/div>\n\s*\);\n/g, 'GCP Spend: $142.50 / $500 Limit\n          </div>\n        </div>\n      </div>\n');

// 3. Add modals to the very end before the last closing </div>.
const endOfFile = `
    </div>
  );
};
`;

code = code.replace(endOfFile, `\n${modalsCode}\n${endOfFile}`);

fs.writeFileSync('components/InternalAdminPortal.tsx', code);
console.log('Fixed InternalAdminPortal');
