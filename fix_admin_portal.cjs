const fs = require('fs');
let code = fs.readFileSync('components/InternalAdminPortal.tsx', 'utf8');

const oldSearchBlock = `                    <input
                      type="text"
                      placeholder="Search students by Name, Username, or Teacher ID..."
                      value={searchStudentQuery}
                      onChange={e => setSearchStudent(e.target.value)}
                      className={\`w-full pl-9 pr-4 py-2.5 rounded-xl border text-sm transition-all outline-none focus:ring-2 focus:ring-purple-500/20 \${t.input}\`}
                    />
                  </div>
                  <button 
                    onClick={handleSearchStudent}
                    disabled={searchStudentLoading}
                    className="whitespace-nowrap px-6 py-2.5 rounded-xl font-bold text-sm bg-purple-500 hover:bg-purple-400 text-white disabled:opacity-60 flex items-center justify-center gap-2 transition-all"
                  >
                    {searchStudentLoading ? <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" /> : <Search size={16} />}`;

const newSearchBlock = `                    <input
                      type="text"
                      placeholder="Search students by Name, Username, or Teacher ID..."
                      value={searchStudentQuery}
                      onChange={e => setSearchStudentQuery(e.target.value)}
                      className={\`w-full pl-9 pr-4 py-2.5 rounded-xl border text-sm transition-all outline-none focus:ring-2 focus:ring-purple-500/20 \${t.input}\`}
                    />
                  </div>
                  <button 
                    onClick={handleSearchStudent}
                    disabled={searchStudentLoading}
                    className="whitespace-nowrap px-6 py-2.5 rounded-xl font-bold text-sm bg-purple-500 hover:bg-purple-400 text-white disabled:opacity-60 flex items-center justify-center gap-2 transition-all"
                  >
                    {searchStudentLoading ? <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" /> : <Search size={16} />}`;

code = code.replace(oldSearchBlock, newSearchBlock);
fs.writeFileSync('components/InternalAdminPortal.tsx', code);
