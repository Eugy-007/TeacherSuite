const fs = require('fs');
let code = fs.readFileSync('components/InternalAdminPortal.tsx', 'utf8');

// 1. Prepare new table UI code
const newTableCode = `                {showAllStudents && (() => {
                  let filtered = allStudents.filter(s => {
                    if (filterMissingRealName && s.realName) return false;
                    if (filterMissingTeacher && s.teacherIds && s.teacherIds.length > 0) return false;
                    if (tableSearchQuery) {
                      const q = tableSearchQuery.toLowerCase();
                      const n1 = (s.name || '').toLowerCase();
                      const n2 = (s.displayName || '').toLowerCase();
                      const n3 = (s.realName || '').toLowerCase();
                      const e1 = (s.email || '').toLowerCase();
                      const u1 = (s.username || '').toLowerCase();
                      if (!n1.includes(q) && !n2.includes(q) && !n3.includes(q) && !e1.includes(q) && !u1.includes(q)) return false;
                    }
                    return true;
                  });

                  // Sorting
                  filtered.sort((a, b) => {
                    let valA = '';
                    let valB = '';
                    if (sortField === 'name') {
                      valA = (a.displayName || a.name || '').toLowerCase();
                      valB = (b.displayName || b.name || '').toLowerCase();
                    } else if (sortField === 'realName') {
                      valA = (a.realName || '').toLowerCase();
                      valB = (b.realName || '').toLowerCase();
                    } else if (sortField === 'teachers') {
                      valA = (a.teacherIds?.length || 0).toString();
                      valB = (b.teacherIds?.length || 0).toString();
                    }
                    if (valA < valB) return sortAsc ? -1 : 1;
                    if (valA > valB) return sortAsc ? 1 : -1;
                    return 0;
                  });

                  // Pagination
                  const totalPages = Math.ceil(filtered.length / itemsPerPage);
                  const paged = filtered.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

                  const toggleSort = (field: any) => {
                    if (sortField === field) setSortAsc(!sortAsc);
                    else { setSortField(field); setSortAsc(true); }
                  };

                  return (
                  <div className={\`mt-4 border rounded-xl overflow-hidden \${isDarkMode ? 'border-zinc-800' : 'border-zinc-200'}\`}>
                    <div className={\`px-4 py-3 border-b flex flex-wrap gap-4 justify-between items-center \${isDarkMode ? 'bg-zinc-800/50 border-zinc-800' : 'bg-zinc-50 border-zinc-200'}\`}>
                      <h3 className="font-bold text-sm">All Registered Students ({filtered.length})</h3>
                      <div className="flex flex-wrap gap-4 items-center">
                        <input
                          type="text"
                          placeholder="Filter table..."
                          value={tableSearchQuery}
                          onChange={(e) => { setTableSearchQuery(e.target.value); setCurrentPage(1); }}
                          className={\`px-3 py-1.5 rounded-lg border text-sm \${t.input}\`}
                        />
                        <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                          <input type="checkbox" checked={filterMissingRealName} onChange={(e) => { setFilterMissingRealName(e.target.checked); setCurrentPage(1); }} className="rounded" />
                          Missing Real Name
                        </label>
                        <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                          <input type="checkbox" checked={filterMissingTeacher} onChange={(e) => { setFilterMissingTeacher(e.target.checked); setCurrentPage(1); }} className="rounded" />
                          Missing Teacher
                        </label>
                      </div>
                      {loadingAllStudents && <span className="w-4 h-4 border-2 border-purple-500/40 border-t-purple-500 rounded-full animate-spin" />}
                    </div>
                    
                    {selectedStudentIds.length > 0 && (
                      <div className={\`px-4 py-2 border-b flex items-center justify-between \${isDarkMode ? 'bg-purple-900/20 border-purple-900/30' : 'bg-purple-50 border-purple-100'}\`}>
                        <span className="text-sm font-bold text-purple-700 dark:text-purple-400">{selectedStudentIds.length} students selected</span>
                        <button 
                          onClick={() => setEditingListTeachers({id: 'BULK', teacherIds: ''})}
                          className="px-3 py-1.5 bg-purple-600 text-white rounded-lg text-xs font-bold hover:bg-purple-500 transition-colors"
                        >
                          Bulk Assign Teachers
                        </button>
                      </div>
                    )}

                    <div className="overflow-x-auto min-h-[300px]">
                      {filtered.length === 0 && !loadingAllStudents ? (
                        <div className="p-6 text-center text-zinc-500 text-sm">No students found matching criteria.</div>
                      ) : (
                        <table className="w-full text-left text-sm whitespace-nowrap">
                          <thead className={\`sticky top-0 z-10 text-xs uppercase \${t.tableHead}\`}>
                            <tr>
                              <th className="px-4 py-3">
                                <input 
                                  type="checkbox" 
                                  className="rounded"
                                  checked={selectedStudentIds.length === paged.length && paged.length > 0}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setSelectedStudentIds(paged.map(s => s.uid));
                                    } else {
                                      setSelectedStudentIds([]);
                                    }
                                  }}
                                />
                              </th>
                              <th className="px-4 py-3 font-semibold cursor-pointer hover:underline select-none" onClick={() => toggleSort('name')}>
                                User Details {sortField === 'name' && (sortAsc ? '↑' : '↓')}
                              </th>
                              <th className="px-4 py-3 font-semibold cursor-pointer hover:underline select-none" onClick={() => toggleSort('realName')}>
                                Real Name {sortField === 'realName' && (sortAsc ? '↑' : '↓')}
                              </th>
                              <th className="px-4 py-3 font-semibold cursor-pointer hover:underline select-none" onClick={() => toggleSort('teachers')}>
                                Teachers {sortField === 'teachers' && (sortAsc ? '↑' : '↓')}
                              </th>
                              <th className="px-4 py-3 font-semibold text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                            {paged.map(student => (
                              <tr key={student.uid} className={\`hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors \${t.tableRow}\`}>
                                <td className="px-4 py-3">
                                  <input 
                                    type="checkbox" 
                                    className="rounded"
                                    checked={selectedStudentIds.includes(student.uid)}
                                    onChange={(e) => {
                                      if (e.target.checked) setSelectedStudentIds(prev => [...prev, student.uid]);
                                      else setSelectedStudentIds(prev => prev.filter(id => id !== student.uid));
                                    }}
                                  />
                                </td>
                                <td className="px-4 py-3">
                                  <p className="font-bold">{student.displayName || student.name || 'No Name'}</p>
                                  <p className="text-xs text-zinc-500">{student.username ? \`@\${student.username}\` : student.email}</p>
                                </td>
                                <td className="px-4 py-3">
                                  {student.realName ? (
                                    <span className="font-medium text-emerald-600 dark:text-emerald-400">{student.realName}</span>
                                  ) : (
                                    <span className="text-xs px-2 py-1 bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-400 rounded-md font-bold">Missing</span>
                                  )}
                                  <button 
                                    onClick={() => setEditingListRealName({id: student.uid, name: student.name || student.displayName || 'Unknown', realName: student.realName || ''})}
                                    className="ml-2 text-xs text-purple-600 hover:text-purple-700 font-bold"
                                  >
                                    Edit
                                  </button>
                                </td>
                                <td className="px-4 py-3">
                                  {student.teacherIds && student.teacherIds.length > 0 ? (
                                    <span className="font-medium text-emerald-600 dark:text-emerald-400">{student.teacherIds.length} Assigned</span>
                                  ) : (
                                    <span className="text-xs px-2 py-1 bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-400 rounded-md font-bold">Unassigned</span>
                                  )}
                                  <button 
                                    onClick={() => setEditingListTeachers({id: student.uid, teacherIds: student.teacherIds?.join(', ') || ''})}
                                    className="ml-2 text-xs text-purple-600 hover:text-purple-700 font-bold"
                                  >
                                    Assign
                                  </button>
                                </td>
                                <td className="px-4 py-3 text-right">
                                  <button
                                    onClick={async () => {
                                      if (!window.confirm(\`Are you sure you want to permanently delete \${student.email}?\`)) return;
                                      try {
                                        setActionLoading(\`delete-\${student.uid}\`);
                                        const deleteFn = httpsCallable(functions, 'deleteStudentAccount');
                                        await deleteFn({ studentId: student.uid });
                                        setAllStudents(prev => prev.filter(s => s.uid !== student.uid));
                                        setSelectedStudentIds(prev => prev.filter(id => id !== student.uid));
                                      } catch (err: any) {
                                        alert('Failed to delete: ' + err.message);
                                      } finally {
                                        setActionLoading(null);
                                      }
                                    }}
                                    disabled={actionLoading === \`delete-\${student.uid}\`}
                                    className="px-3 py-1.5 inline-flex bg-red-50 text-red-600 hover:bg-red-100 dark:bg-red-500/10 dark:text-red-400 dark:hover:bg-red-500/20 rounded-lg text-xs font-bold transition-colors disabled:opacity-50 items-center gap-2"
                                  >
                                    {actionLoading === \`delete-\${student.uid}\` ? (
                                      <span className="w-3 h-3 border-2 border-current/40 border-t-current rounded-full animate-spin" />
                                    ) : <Trash2 size={14} />}
                                    Delete
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>
                    {totalPages > 1 && (
                      <div className={\`px-4 py-3 border-t flex items-center justify-between \${isDarkMode ? 'bg-zinc-800/50 border-zinc-800' : 'bg-zinc-50 border-zinc-200'}\`}>
                        <button 
                          disabled={currentPage === 1}
                          onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                          className="px-3 py-1.5 rounded-lg border text-xs font-bold disabled:opacity-50 bg-white text-zinc-700 hover:bg-zinc-50 dark:bg-zinc-800 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-700"
                        >
                          Previous
                        </button>
                        <span className="text-xs font-medium text-zinc-500">Page {currentPage} of {totalPages}</span>
                        <button 
                          disabled={currentPage === totalPages}
                          onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                          className="px-3 py-1.5 rounded-lg border text-xs font-bold disabled:opacity-50 bg-white text-zinc-700 hover:bg-zinc-50 dark:bg-zinc-800 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-700"
                        >
                          Next
                        </button>
                      </div>
                    )}
                  </div>
                  );
                })()}
                
                {/* Search Results */}`;

const oldTableMatch = /                \{showAllStudents && \([\s\S]*?\)\}\n\n                \{\/\* Search Results \*\/\}/g;
code = code.replace(oldTableMatch, newTableCode);

// 2. Replace Assign Teachers Modal
const newTeachersModal = `        {editingListTeachers && (
          <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className={\`w-full max-w-sm rounded-2xl p-6 \${t.card}\`}>
              <h3 className="text-lg font-bold mb-4">{editingListTeachers.id === 'BULK' ? 'Bulk Assign Teachers' : 'Assign Teachers'}</h3>
              <p className={\`text-sm mb-4 \${t.muted}\`}>Select teachers to assign. You can hold Ctrl/Cmd to select multiple.</p>
              <select
                multiple
                value={editingListTeachers.teacherIds ? editingListTeachers.teacherIds.split(',').map(s=>s.trim()).filter(Boolean) : []}
                onChange={(e) => {
                  const vals = Array.from(e.target.selectedOptions, option => option.value);
                  setEditingListTeachers(prev => prev ? {...prev, teacherIds: vals.join(', ')} : null);
                }}
                className={\`w-full mb-6 p-3 rounded-xl border h-48 custom-scrollbar \${t.input}\`}
              >
                {allTeachers.map(teacher => (
                  <option key={teacher.id} value={teacher.id} className="py-1 px-2 mb-1 rounded hover:bg-purple-500/10">
                    {teacher.name || teacher.displayName || teacher.email || teacher.id} ({teacher.email || 'No email'})
                  </option>
                ))}
              </select>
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

const oldTeachersModalMatch = /        \{editingListTeachers && \([\s\S]*?Cancel\n\s*<\/button>\n\s*<button[\s\S]*?Save\n\s*<\/button>\n\s*<\/div>\n\s*<\/div>\n\s*<\/div>\n\s*\)\}/g;
code = code.replace(oldTeachersModalMatch, newTeachersModal);

fs.writeFileSync('components/InternalAdminPortal.tsx', code);
console.log('Script Phase 2 complete.');
