const fs = require('fs');
let code = fs.readFileSync('components/InternalAdminPortal.tsx', 'utf8');

// 1. Add getDocs to import
if (!code.includes('getDocs')) {
  code = code.replace("import { collection, doc, getDoc, onSnapshot, query, orderBy, limit, updateDoc } from 'firebase/firestore';",
                      "import { collection, doc, getDoc, getDocs, onSnapshot, query, orderBy, limit, updateDoc } from 'firebase/firestore';");
}

// 2. Add states
const statesSearch = `  const [editingListTeachers, setEditingListTeachers] = useState<{id: string, teacherIds: string} | null>(null);`;
const statesReplacement = `  const [editingListTeachers, setEditingListTeachers] = useState<{id: string, teacherIds: string} | null>(null);

  // Advanced Table States
  const [allTeachers, setAllTeachers] = useState<any[]>([]);
  const [tableSearchQuery, setTableSearchQuery] = useState('');
  const [sortField, setSortField] = useState<'name' | 'realName' | 'teachers'>('name');
  const [sortAsc, setSortAsc] = useState(true);
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 50;
  
  // For bulk assign modal, we can reuse editingListTeachers by setting id to 'BULK'
`;
if (!code.includes('allTeachers')) {
  code = code.replace(statesSearch, statesReplacement);
}

// 3. Update handleLoadAllStudents
const loadAllStudentsSearch = `      setAllStudents((res.data as any).students || []);
    } catch (err: any) {`;
const loadAllStudentsReplacement = `      setAllStudents((res.data as any).students || []);
      
      // Fetch teachers if not loaded
      if (allTeachers.length === 0) {
        try {
          const snap = await getDocs(collection(db, 'users'));
          setAllTeachers(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        } catch(e) {
          console.error("Failed to load teachers", e);
        }
      }
    } catch (err: any) {`;
if (!code.includes('Fetch teachers if not loaded')) {
  code = code.replace(loadAllStudentsSearch, loadAllStudentsReplacement);
}

// 4. Update handleSaveListTeachers for bulk assignments
const handleSaveTeachersSearch = `  const handleSaveListTeachers = async () => {
    if (!editingListTeachers) return;
    setActionLoading(\`edit-teachers-\${editingListTeachers.id}\`);
    try {
      const updateFn = httpsCallable(functions, 'adminUpdateStudentAssignments');
      const teacherIdsArr = editingListTeachers.teacherIds.split(',').map(id => id.trim()).filter(id => id);
      await updateFn({ studentId: editingListTeachers.id, teacherIds: teacherIdsArr, classIds: [] }); // Assuming classIds are handled elsewhere or passed empty
      
      setAllStudents(prev => prev.map(s => s.uid === editingListTeachers.id ? {...s, teacherIds: teacherIdsArr} : s));
      setEditingListTeachers(null);
    } catch (err: any) {`;
const handleSaveTeachersReplacement = `  const handleSaveListTeachers = async () => {
    if (!editingListTeachers) return;
    setActionLoading(\`edit-teachers-\${editingListTeachers.id}\`);
    try {
      const updateFn = httpsCallable(functions, 'adminUpdateStudentAssignments');
      const teacherIdsArr = editingListTeachers.teacherIds.split(',').map(id => id.trim()).filter(id => id);
      
      if (editingListTeachers.id === 'BULK') {
        // Bulk update
        await Promise.all(selectedStudentIds.map(async (studentId) => {
           await updateFn({ studentId, teacherIds: teacherIdsArr, classIds: [] });
        }));
        setAllStudents(prev => prev.map(s => selectedStudentIds.includes(s.uid) ? {...s, teacherIds: teacherIdsArr} : s));
        setSelectedStudentIds([]);
      } else {
        await updateFn({ studentId: editingListTeachers.id, teacherIds: teacherIdsArr, classIds: [] }); // Assuming classIds are handled elsewhere or passed empty
        setAllStudents(prev => prev.map(s => s.uid === editingListTeachers.id ? {...s, teacherIds: teacherIdsArr} : s));
      }
      setEditingListTeachers(null);
    } catch (err: any) {`;
if (!code.includes("editingListTeachers.id === 'BULK'")) {
  code = code.replace(handleSaveTeachersSearch, handleSaveTeachersReplacement);
}

fs.writeFileSync('components/InternalAdminPortal.tsx', code);
console.log('Script Phase 1 complete.');
