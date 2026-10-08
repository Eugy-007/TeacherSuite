const fs = require('fs');
let code = fs.readFileSync('components/InternalAdminPortal.tsx', 'utf8');

const importStatement = `import { httpsCallable } from 'firebase/functions';`;

const loadStudentsState = `  // ── Admin List All Students State ──
  const [allStudents, setAllStudents] = useState<any[]>([]);
  const [loadingAllStudents, setLoadingAllStudents] = useState(false);
  const [showAllStudents, setShowAllStudents] = useState(false);

  const handleLoadAllStudents = async () => {
    setLoadingAllStudents(true);
    setShowAllStudents(true);
    try {
      const listFn = httpsCallable(functions, 'adminListAllStudents');
      const res = await listFn();
      setAllStudents((res.data as any).students || []);
    } catch (err: any) {
      console.error(err);
      alert('Failed to load students: ' + err.message);
    } finally {
      setLoadingAllStudents(false);
    }
  };`;

const uiAddition = `                {/* Search Bar */}
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="flex-1 relative">
                    <Search className={\`absolute left-3 top-1/2 -translate-y-1/2 \${t.muted}\`} size={16} />
                    <input
                      type="text"
                      placeholder="Search students by Name, Username, or Teacher ID..."
                      value={searchStudent}
                      onChange={e => setSearchStudent(e.target.value)}
                      className={\`w-full pl-9 pr-4 py-2.5 rounded-xl border text-sm transition-all outline-none focus:ring-2 focus:ring-purple-500/20 \${t.input}\`}
                    />
                  </div>
                  <button 
                    onClick={handleSearchStudent}
                    disabled={isSearchingStudent}
                    className="whitespace-nowrap px-6 py-2.5 rounded-xl font-bold text-sm bg-purple-500 hover:bg-purple-400 text-white disabled:opacity-60 flex items-center justify-center gap-2 transition-all"
                  >
                    {isSearchingStudent ? <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" /> : <Search size={16} />}
                    Search
                  </button>
                  <button 
                    onClick={showAllStudents ? () => setShowAllStudents(false) : handleLoadAllStudents}
                    className={\`whitespace-nowrap px-6 py-2.5 rounded-xl font-bold text-sm border flex items-center justify-center gap-2 transition-all \${isDarkMode ? 'bg-zinc-800 border-zinc-700 text-white hover:bg-zinc-700' : 'bg-white border-zinc-200 text-zinc-700 hover:bg-zinc-50'}\`}
                  >
                    {showAllStudents ? 'Hide All Students' : 'List All Registered Students'}
                  </button>
                </div>

                {showAllStudents && (
                  <div className={\`mt-4 border rounded-xl overflow-hidden \${isDarkMode ? 'border-zinc-800' : 'border-zinc-200'}\`}>
                    <div className={\`px-4 py-3 border-b flex justify-between items-center \${isDarkMode ? 'bg-zinc-800/50 border-zinc-800' : 'bg-zinc-50 border-zinc-200'}\`}>
                      <h3 className="font-bold text-sm">All Registered Students ({allStudents.length})</h3>
                      {loadingAllStudents && <span className="w-4 h-4 border-2 border-purple-500/40 border-t-purple-500 rounded-full animate-spin" />}
                    </div>
                    <div className="max-h-96 overflow-y-auto">
                      {allStudents.length === 0 && !loadingAllStudents ? (
                        <div className="p-6 text-center text-zinc-500 text-sm">No students found.</div>
                      ) : (
                        <div className="divide-y divide-zinc-200 dark:divide-zinc-800">
                          {allStudents.map(student => (
                            <div key={student.uid} className={\`px-4 py-3 flex items-center justify-between hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors\`}>
                              <div>
                                <p className="font-bold text-sm">{student.displayName || 'No Name'}</p>
                                <p className="text-xs text-zinc-500">{student.email}</p>
                              </div>
                              <button
                                onClick={async () => {
                                  if (!window.confirm(\`Are you sure you want to permanently delete \${student.email}?\`)) return;
                                  try {
                                    setActionLoading(\`delete-\${student.uid}\`);
                                    const deleteFn = httpsCallable(functions, 'deleteStudentAccount');
                                    await deleteFn({ studentId: student.uid });
                                    setAllStudents(prev => prev.filter(s => s.uid !== student.uid));
                                  } catch (err: any) {
                                    alert('Failed to delete: ' + err.message);
                                  } finally {
                                    setActionLoading(null);
                                  }
                                }}
                                disabled={actionLoading === \`delete-\${student.uid}\`}
                                className="px-3 py-1.5 bg-red-50 text-red-600 hover:bg-red-100 dark:bg-red-500/10 dark:text-red-400 dark:hover:bg-red-500/20 rounded-lg text-xs font-bold transition-colors disabled:opacity-50 flex items-center gap-2"
                              >
                                {actionLoading === \`delete-\${student.uid}\` ? (
                                  <span className="w-3 h-3 border-2 border-current/40 border-t-current rounded-full animate-spin" />
                                ) : <Trash2 size={14} />}
                                Delete
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}`;

// Insert State
if (!code.includes('handleLoadAllStudents')) {
  code = code.replace(
    /const \[searchStudentResults, setSearchStudentResults\] = useState<any\[\]>\(\[\]\);/,
    `const [searchStudentResults, setSearchStudentResults] = useState<any[]>([]);\n${loadStudentsState}`
  );
}

// Replace UI
const uiStart = code.indexOf(`{/* Search Bar */}`);
const uiEnd = code.indexOf(`{/* Search Results */}`);

if (uiStart !== -1 && uiEnd !== -1) {
  code = code.substring(0, uiStart) + uiAddition + '\n\n                ' + code.substring(uiEnd);
  fs.writeFileSync('components/InternalAdminPortal.tsx', code);
  console.log('Updated UI');
} else {
  console.log('UI insertion point not found');
}
