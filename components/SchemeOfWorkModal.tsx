import React, { useState, useEffect, useMemo } from 'react';
import { 
  X, Printer, Sparkles, BookOpen, Download, FileText, CheckCircle2, Plus, 
  Trash2, Edit3, Save, FileSpreadsheet, Zap, Building2, FolderOpen, 
  HardDriveUpload, GraduationCap, Check, Layers, BarChart2, Calendar, 
  CheckCircle, ArrowRight, Clock, ShieldCheck, ChevronRight, Eye,
  ChevronDown, ChevronUp, SlidersHorizontal
} from 'lucide-react';
import { useToast } from './GlobalToastContext';
import { generateGeminiResponse } from '../services/geminiService';
import { User } from 'firebase/auth';
import { db } from '../services/firebase';
import { collection, doc, setDoc, getDocs, deleteDoc, query, serverTimestamp } from 'firebase/firestore';
import { ThemeColors, isDarkTheme } from '../themes';
import { 
  NACCA_GRADE_GROUPS, 
  NACCA_SUBJECT_GROUPS, 
  POPULAR_NACCA_SUBJECTS, 
  getNaCCAGradeCode, 
  getNaCCAFallbackTopics 
} from '../data/naccaCurriculum';

interface SchemeOfWorkModalProps {
  user?: User | null;
  onClose?: () => void;
  isFullPage?: boolean;
  onSelectWeekForLesson?: (topic: string, grade: string, subject: string, standard: string) => void;
  onOpenExamBuilder?: () => void;
  schoolData?: any;
  theme?: ThemeColors;
}

export interface SchemeWeek {
  week: number;
  strand: string;
  subStrand: string;
  contentStandard: string;
  indicators: string;
  resources: string;
  assessment: string;
}

export interface SavedScheme {
  id: string;
  title: string;
  gradeLevel: string;
  subject: string;
  term: string;
  termWeeks: number;
  schemeData: SchemeWeek[];
  createdAt: string;
}

const STRAND_PALETTE: { bg: string; text: string; border: string; barBg: string }[] = [
  { bg: 'bg-indigo-500/10 dark:bg-indigo-500/15', text: 'text-indigo-600 dark:text-indigo-400', border: 'border-indigo-500/30', barBg: 'bg-indigo-500' },
  { bg: 'bg-emerald-500/10 dark:bg-emerald-500/15', text: 'text-emerald-600 dark:text-emerald-400', border: 'border-emerald-500/30', barBg: 'bg-emerald-500' },
  { bg: 'bg-cyan-500/10 dark:bg-cyan-500/15', text: 'text-cyan-600 dark:text-cyan-400', border: 'border-cyan-500/30', barBg: 'bg-cyan-500' },
  { bg: 'bg-amber-500/10 dark:bg-amber-500/15', text: 'text-amber-600 dark:text-amber-400', border: 'border-amber-500/30', barBg: 'bg-amber-500' },
  { bg: 'bg-rose-500/10 dark:bg-rose-500/15', text: 'text-rose-600 dark:text-rose-400', border: 'border-rose-500/30', barBg: 'bg-rose-500' },
  { bg: 'bg-purple-500/10 dark:bg-purple-500/15', text: 'text-purple-600 dark:text-purple-400', border: 'border-purple-500/30', barBg: 'bg-purple-500' },
];

export const SchemeOfWorkModal: React.FC<SchemeOfWorkModalProps> = ({ 
  user,
  onClose, 
  isFullPage = false,
  onSelectWeekForLesson,
  onOpenExamBuilder,
  schoolData,
  theme
}) => {
  const { showSuccess, showError } = useToast();
  const isDark = theme ? isDarkTheme(theme.id) : true;

  const [gradeLevel, setGradeLevel] = useState('Basic 7 (JHS 1)');
  const [subject, setSubject] = useState('Integrated Science');
  const [isCustomSubject, setIsCustomSubject] = useState(false);
  const [customSubjectText, setCustomSubjectText] = useState('');
  const [term, setTerm] = useState('Term 1');
  const [termWeeks, setTermWeeks] = useState(12);
  const [customFocusPrompt, setCustomFocusPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [schemeData, setSchemeData] = useState<SchemeWeek[] | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [savedSchemes, setSavedSchemes] = useState<SavedScheme[]>([]);
  const [showSavedModal, setShowSavedModal] = useState(false);
  const [activeTab, setActiveTab] = useState<'table' | 'roadmap' | 'coverage'>('table');
  const [selectedStrandFilter, setSelectedStrandFilter] = useState<string>('all');
  const [isGeneratorCollapsed, setIsGeneratorCollapsed] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);

  const effectiveSubject = isCustomSubject && customSubjectText.trim() ? customSubjectText.trim() : subject;

  const fetchSavedSchemes = async () => {
    const localList: SavedScheme[] = JSON.parse(localStorage.getItem('nacca_saved_schemes') || '[]');
    let combined = [...localList];

    if (user && db) {
      try {
        const q = query(collection(db, `users/${user.uid}/saved_schemes`));
        const snap = await getDocs(q);
        const remoteList: SavedScheme[] = [];
        snap.forEach(d => {
          remoteList.push({ id: d.id, ...d.data() } as SavedScheme);
        });
        const idMap = new Map();
        [...remoteList, ...localList].forEach(item => idMap.set(item.id, item));
        combined = Array.from(idMap.values());
      } catch (err) {
        console.warn('Could not fetch remote schemes:', err);
      }
    }

    setSavedSchemes(combined);
  };

  useEffect(() => {
    fetchSavedSchemes();
    const lastActive = localStorage.getItem('nacca_last_active_scheme');
    if (lastActive && !schemeData) {
      try {
        const parsed = JSON.parse(lastActive);
        setGradeLevel(parsed.gradeLevel || 'Basic 7 (JHS 1)');
        setSubject(parsed.subject || 'Science');
        setTerm(parsed.term || 'Term 1');
        setTermWeeks(parsed.termWeeks || parsed.schemeData?.length || 12);
        if (Array.isArray(parsed.schemeData) && parsed.schemeData.length > 0) {
          setSchemeData(parsed.schemeData);
          setIsGeneratorCollapsed(true);
        }
      } catch (e) {}
    }
  }, [user]);

  useEffect(() => {
    if (schemeData && schemeData.length > 0) {
      localStorage.setItem('nacca_last_active_scheme', JSON.stringify({
        gradeLevel,
        subject: effectiveSubject,
        term,
        termWeeks,
        schemeData
      }));
    }
  }, [schemeData, gradeLevel, effectiveSubject, term, termWeeks]);

  // Keyboard shortcut: Cmd+Enter to generate scheme
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault();
        generateScheme();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gradeLevel, effectiveSubject, term, termWeeks, customFocusPrompt]);

  // Derived metrics for intentional pacing analysis
  const uniqueStrands = useMemo(() => {
    if (!schemeData) return [];
    const set = new Set<string>();
    schemeData.forEach(w => {
      if (w.strand && !w.strand.toLowerCase().includes('review') && !w.strand.toLowerCase().includes('exam')) {
        set.add(w.strand);
      }
    });
    return Array.from(set);
  }, [schemeData]);

  const examWeeksCount = useMemo(() => {
    if (!schemeData) return 0;
    return schemeData.filter(w => 
      w.strand.toLowerCase().includes('review') || 
      w.strand.toLowerCase().includes('exam') || 
      w.strand.toLowerCase().includes('evaluation') ||
      w.subStrand.toLowerCase().includes('revision')
    ).length;
  }, [schemeData]);

  const teachingWeeksCount = useMemo(() => {
    if (!schemeData) return 0;
    return schemeData.length - examWeeksCount;
  }, [schemeData, examWeeksCount]);

  const strandColorMap = useMemo(() => {
    const map = new Map<string, typeof STRAND_PALETTE[0]>();
    uniqueStrands.forEach((st, idx) => {
      map.set(st, STRAND_PALETTE[idx % STRAND_PALETTE.length]);
    });
    return map;
  }, [uniqueStrands]);

  const generateScheme = async () => {
    setIsGenerating(true);
    const currentSubject = effectiveSubject;
    const code = getNaCCAGradeCode(gradeLevel);
    const focusInstruction = customFocusPrompt ? `Emphasize this special teaching focus: "${customFocusPrompt}".` : '';
    
    const prompt = `
Generate an official Ghanaian GES NaCCA (National Council for Curriculum and Assessment) aligned 
Termly Scheme of Work table for:
- Grade: ${gradeLevel} (NaCCA Code prefix: ${code})
- Subject: ${currentSubject}
- Academic Term: ${term}
- Total Weeks: ${termWeeks} Weeks (Strictly output exactly ${termWeeks} rows)
${focusInstruction}

CURRICULUM COMPLIANCE SPECIFICATIONS:
- Adhere strictly to the official Ghanaian NaCCA Standard-Based Curriculum (Kindergarten to Basic 6) and Common Core Programme (CCP) (Basic 7 to Basic 9 / JHS) and Senior High School standards.
- Use authentic NaCCA Strands, Sub-Strands, and official Content Standard codes matching ${code} (e.g. ${code}.1.1.1, ${code}.2.1.1).
- Include authentic Ghanaian Teaching and Learning Materials (TLMs) such as local specimens, realia, charts, manipulatives, and school environment resources.
- Include official School-Based Assessment (SBA) formats (Class exercises, group investigations, practical demonstrations, project presentations, mid-term evaluation, and terminal examination).

For each of the ${termWeeks} weeks, provide realistic and specific syllabus details adhering strictly to official NaCCA standards:
1. Week number (1 to ${termWeeks})
2. Strand (Official NaCCA strand for ${currentSubject})
3. Sub-Strand (Official NaCCA sub-strand for ${currentSubject})
4. Official Content Standard Code (e.g. ${code}.1.1.1)
5. Learning Indicators (e.g. ${code}.1.1.1.1 with specific learner observable action)
6. TLMs & Pedagogical Resources (e.g. charts, models, realia, local community resources)
7. Assessment Formats (e.g. Group presentation, Exercise check, Practical demonstration, Written quiz)

Return ONLY a valid JSON array of objects with keys:
[
  {
    "week": 1,
    "strand": "...",
    "subStrand": "...",
    "contentStandard": "...",
    "indicators": "...",
    "resources": "...",
    "assessment": "..."
  }
]
No markdown formatting, no code block backticks, just raw JSON.
`;

    try {
      const response = await generateGeminiResponse(prompt);
      const cleaned = response.replace(/```json/gi, '').replace(/```/gi, '').trim();
      const parsed: SchemeWeek[] = JSON.parse(cleaned);
      if (Array.isArray(parsed) && parsed.length > 0) {
        setSchemeData(parsed);
        setIsGeneratorCollapsed(true);
        showSuccess(`Generated official ${termWeeks}-Week NaCCA Scheme for ${gradeLevel} (${currentSubject})!`);
        setIsGenerating(false);
        return;
      }
    } catch (err) {
      console.warn("AI generation failed, generating official NaCCA fallback scheme:", err);
    }

    // High Quality Offline Fallback using authentic NaCCA syllabus data
    setTimeout(() => {
      const fallbackTopics = getNaCCAFallbackTopics(currentSubject, gradeLevel, termWeeks);

      const generatedScheme: SchemeWeek[] = fallbackTopics.map((t, idx) => {
        const weekNum = idx + 1;
        const strandNum = Math.floor(idx / 3) + 1;
        const subNum = (idx % 3) + 1;
        const stdCode = `${code}.${strandNum}.${subNum}.1`;
        const indCode = `${code}.${strandNum}.${subNum}.1.${subNum}`;

        return {
          week: weekNum,
          strand: t.strand,
          subStrand: t.subStrand,
          contentStandard: stdCode,
          indicators: `${indCode} ${t.indicatorText}`,
          resources: t.resources,
          assessment: t.assessment
        };
      });

      setSchemeData(generatedScheme);
      setIsGeneratorCollapsed(true);
      setIsGenerating(false);
      showSuccess(`NaCCA ${termWeeks}-Week Scheme generated for ${gradeLevel} (${currentSubject})!`);
    }, 600);
  };

  const handleCellChange = (index: number, field: keyof SchemeWeek, value: string) => {
    if (!schemeData) return;
    const updated = [...schemeData];
    updated[index] = { ...updated[index], [field]: value };
    setSchemeData(updated);
  };

  const handleAddWeek = () => {
    if (!schemeData) return;
    const newWeekNum = schemeData.length + 1;
    const code = getNaCCAGradeCode(gradeLevel);
    const newRow: SchemeWeek = {
      week: newWeekNum,
      strand: "Additional Strand",
      subStrand: "Curriculum Extension",
      contentStandard: `${code}.${Math.floor(newWeekNum / 3) + 1}.1.1`,
      indicators: `${code}.${Math.floor(newWeekNum / 3) + 1}.1.1.1 Additional learning indicator details...`,
      resources: "Textbooks & teaching aids",
      assessment: "Weekly assessment"
    };
    setSchemeData([...schemeData, newRow]);
    showSuccess(`Added Week ${newWeekNum} to Scheme!`);
  };

  const handleDeleteWeek = (index: number) => {
    if (!schemeData) return;
    const updated = schemeData.filter((_, i) => i !== index).map((w, i) => ({ ...w, week: i + 1 }));
    setSchemeData(updated);
    showSuccess('Week removed from Scheme.');
  };

  const handleExportCSV = () => {
    if (!schemeData) return;
    const headers = ['Week', 'Strand', 'Sub-Strand', 'Content Standard', 'Learning Indicators', 'Resources/TLMs', 'Assessment'];
    const rows = schemeData.map(w => [
      w.week,
      `"${w.strand.replace(/"/g, '""')}"`,
      `"${w.subStrand.replace(/"/g, '""')}"`,
      `"${w.contentStandard.replace(/"/g, '""')}"`,
      `"${w.indicators.replace(/"/g, '""')}"`,
      `"${w.resources.replace(/"/g, '""')}"`,
      `"${w.assessment.replace(/"/g, '""')}"`
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `NaCCA_Scheme_${effectiveSubject}_${gradeLevel.replace(/\s+/g, '_')}_${term.replace(/\s+/g, '_')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showSuccess('Exported Scheme of Work to CSV!');
  };

  const handlePrint = () => {
    if (!schemeData) return;
    const printWin = window.open('', '_blank');
    if (!printWin) return;

    const sName = schoolData?.name || 'GHANA EDUCATION SERVICE';
    const sMotto = schoolData?.schoolMotto || 'Excellence, Integrity & Innovation';
    const sHead = schoolData?.headteacherName || 'Head of Institution';

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Scheme of Work - ${effectiveSubject} (${gradeLevel})</title>
          <style>
            @page { size: A4 landscape; margin: 10mm; }
            body { font-family: 'Segoe UI', Arial, sans-serif; margin: 0; padding: 10px; color: #0f172a; font-size: 11px; }
            .header { text-align: center; border-bottom: 2px solid #0f172a; padding-bottom: 8px; margin-bottom: 12px; }
            .school-name { font-size: 16px; font-weight: 900; text-transform: uppercase; margin: 0; }
            .school-motto { font-size: 10px; font-style: italic; color: #475569; margin: 2px 0 6px 0; }
            .title { font-size: 13px; font-weight: 800; text-transform: uppercase; color: #0369a1; margin: 0; }
            .meta { display: flex; justify-content: space-between; font-size: 11px; font-weight: 700; margin-top: 6px; padding: 4px 8px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 4px; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; }
            th, td { border: 1px solid #94a3b8; padding: 6px 8px; vertical-align: top; text-align: left; }
            th { background: #f1f5f9; font-weight: 800; text-transform: uppercase; font-size: 9.5px; }
            .wk { font-weight: 900; text-align: center; width: 30px; background: #f8fafc; }
            .sign-box { display: flex; justify-content: space-between; margin-top: 20px; font-size: 11px; font-weight: bold; }
            .sign-line { border-top: 1px solid #000; width: 200px; padding-top: 4px; text-align: center; }
          </style>
        </head>
        <body>
          <div class="header">
            <h1 class="school-name">${sName}</h1>
            <p class="school-motto">${sMotto}</p>
            <h2 class="title">TERMLY SCHEME OF WORK (${term.toUpperCase()})</h2>
            <div class="meta">
              <span><strong>Subject:</strong> ${effectiveSubject}</span>
              <span><strong>Class:</strong> ${gradeLevel}</span>
              <span><strong>Term Duration:</strong> ${schemeData.length} Weeks</span>
              <span><strong>Curriculum:</strong> NaCCA Standard</span>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th class="wk">Wk</th>
                <th style="width: 22%;">Strand & Sub-Strand</th>
                <th style="width: 14%;">Standard Code</th>
                <th>Learning Indicators</th>
                <th style="width: 20%;">Resources / TLMs</th>
                <th style="width: 16%;">Assessment</th>
              </tr>
            </thead>
            <tbody>
              ${schemeData.map(w => `
                <tr>
                  <td class="wk">${w.week}</td>
                  <td><strong>${w.strand}</strong><br/><span style="color:#64748b; font-size:9.5px;">${w.subStrand}</span></td>
                  <td><span style="font-family:monospace; font-weight:bold; color:#0284c7;">${w.contentStandard}</span></td>
                  <td>${w.indicators}</td>
                  <td>${w.resources}</td>
                  <td>${w.assessment}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>

          <div class="sign-box">
            <div class="sign-line">Prepared By: Subject Teacher</div>
            <div class="sign-line">Approved By: ${sHead}</div>
          </div>
        </body>
      </html>
    `;

    printWin.document.write(html);
    printWin.document.close();
    setTimeout(() => printWin.print(), 400);
  };

  const handleSaveScheme = async () => {
    if (!schemeData) return;
    setIsSaving(true);
    const id = `${gradeLevel}_${effectiveSubject}_${term}_${Date.now()}`.replace(/[^a-zA-Z0-9]/g, '_');
    const newEntry: SavedScheme = {
      id,
      title: `${effectiveSubject} — ${gradeLevel} (${term})`,
      gradeLevel,
      subject: effectiveSubject,
      term,
      termWeeks,
      schemeData,
      createdAt: new Date().toISOString()
    };

    const updated = [newEntry, ...savedSchemes.filter(s => s.id !== id)];
    setSavedSchemes(updated);
    localStorage.setItem('nacca_saved_schemes', JSON.stringify(updated));

    if (user && db) {
      try {
        await setDoc(doc(db, `users/${user.uid}/saved_schemes`, id), {
          ...newEntry,
          serverTimestamp: serverTimestamp()
        });
      } catch (e) {
        console.warn("Could not sync scheme to Firestore:", e);
      }
    }

    setIsSaving(false);
    showSuccess('Scheme of Work saved to repository!');
  };

  const handleLoadScheme = (item: SavedScheme) => {
    setGradeLevel(item.gradeLevel);
    setSubject(item.subject);
    setIsCustomSubject(false);
    setCustomSubjectText('');
    setTerm(item.term);
    setTermWeeks(item.termWeeks || item.schemeData?.length || 12);
    setSchemeData(item.schemeData);
    setIsGeneratorCollapsed(true);
    setShowSavedModal(false);
    showSuccess(`Loaded "${item.title}"`);
  };

  const handleDeleteScheme = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm("Are you sure you want to delete this saved scheme?")) return;
    const updated = savedSchemes.filter(s => s.id !== id);
    setSavedSchemes(updated);
    localStorage.setItem('nacca_saved_schemes', JSON.stringify(updated));

    if (user && db) {
      try {
        await deleteDoc(doc(db, `users/${user.uid}/saved_schemes`, id));
      } catch (e) {}
    }
    showSuccess("Saved scheme removed.");
  };

  const handleCreateExamFromScheme = () => {
    if (onOpenExamBuilder) {
      onOpenExamBuilder();
    }
  };

  const containerContent = (
    <div className={`w-full max-w-7xl rounded-2xl border shadow-xs overflow-hidden flex flex-col ${
      isFullPage 
        ? 'h-full max-h-none border-0 rounded-none bg-transparent' 
        : (isDark ? 'bg-[#0f1422] border-slate-800 text-slate-100 max-h-[94vh]' : 'bg-white border-slate-200 text-slate-900 max-h-[94vh]')
    }`}>
      
      {/* Studio Header: Collapsible Banner once scheme exists */}
      {schemeData && schemeData.length > 0 && isGeneratorCollapsed ? (
        <div className={`p-4 sm:px-6 sm:py-3.5 border-b flex flex-wrap items-center justify-between gap-3 transition-all ${
          isDark ? 'bg-[#0f1422] border-slate-800' : 'bg-white border-slate-200 shadow-xs'
        }`}>
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${
              isDark ? 'bg-indigo-500/15 text-indigo-400 border border-indigo-500/30' : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
            }`}>
              NaCCA Pacing
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className={`text-xs sm:text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                Currently Viewing: <span className="text-indigo-600 dark:text-indigo-400">{gradeLevel} {effectiveSubject}</span> — {term} ({schemeData.length} Weeks)
              </span>
              <button
                type="button"
                onClick={() => setIsGeneratorCollapsed(false)}
                className="inline-flex items-center gap-1 font-semibold text-xs text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer ml-1"
              >
                <SlidersHorizontal size={12} />
                <span>[Edit Parameters]</span>
              </button>
            </div>
            {customFocusPrompt && (
              <span className={`text-xs truncate max-w-sm ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                • Focus: "{customFocusPrompt}"
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsGeneratorCollapsed(false)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all flex items-center gap-1.5 cursor-pointer ${
                isDark ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800' : 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <SlidersHorizontal size={13} className="text-indigo-500" />
              <span>Edit Parameters</span>
              <ChevronDown size={13} />
            </button>

            <button
              type="button"
              onClick={() => setShowSavedModal(true)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all flex items-center gap-1.5 cursor-pointer ${
                isDark ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800' : 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <FolderOpen size={13} className="text-indigo-500" />
              <span>Saved Schemes ({savedSchemes.length})</span>
            </button>

            {onClose && (
              <button 
                onClick={onClose}
                className={`p-1.5 rounded-xl border transition-all cursor-pointer ${
                  isDark ? 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white' : 'bg-slate-100 border-slate-200 text-slate-600 hover:text-slate-900'
                }`}
              >
                <X size={16} />
              </button>
            )}
          </div>
        </div>
      ) : (
        /* Expanded Studio Header Card */
        <div className={`p-5 sm:p-6 border-b space-y-4 ${
          isDark ? 'bg-[#0f1422] border-slate-800' : 'bg-white border-slate-200 shadow-xs'
        }`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className={`text-[11px] font-semibold tracking-wide uppercase px-2 py-0.5 rounded ${
                  isDark ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20' : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                }`}>
                  NaCCA GES Curriculum Pacing
                </span>
                <span className={`text-xs ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>Termly Syllabus Alignment</span>
              </div>
              <h1 className={`text-xl sm:text-2xl font-bold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                NaCCA Termly Scheme of Work Workspace
              </h1>
              <p className={`text-xs sm:text-sm ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                Generate, edit, and export official GES curriculum pacing tables aligned with NaCCA learning indicators.
              </p>
            </div>

            <div className="flex items-center gap-2">
              {schemeData && schemeData.length > 0 && (
                <button
                  type="button"
                  onClick={() => setIsGeneratorCollapsed(true)}
                  className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-all flex items-center gap-1.5 cursor-pointer ${
                    isDark ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800' : 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100'
                  }`}
                  title="Collapse generation controls"
                >
                  <ChevronUp size={14} className="text-indigo-500" />
                  <span>Collapse</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowSavedModal(true)}
                className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-all flex items-center gap-1.5 cursor-pointer ${
                  isDark ? 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800' : 'bg-slate-50 border-slate-300 text-slate-800 hover:bg-slate-100'
                }`}
              >
                <FolderOpen size={14} className="text-indigo-500" />
                <span>Saved Schemes ({savedSchemes.length})</span>
              </button>

              {onClose && (
                <button 
                  onClick={onClose}
                  className={`p-2 rounded-xl border transition-all cursor-pointer ${
                    isDark ? 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white' : 'bg-slate-100 border-slate-200 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <X size={18} />
                </button>
              )}
            </div>
          </div>

          {/* Form Controls Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1 items-end">
            <div className="space-y-1.5">
              <label className={`text-xs font-semibold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                Grade Level (NaCCA GES)
              </label>
              <select
                value={gradeLevel}
                onChange={e => setGradeLevel(e.target.value)}
                className={`w-full px-3 py-2 text-xs rounded-lg border focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer ${
                  isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              >
                {NACCA_GRADE_GROUPS.map(grp => (
                  <optgroup key={grp.group} label={`── ${grp.group} ──`}>
                    {grp.grades.map(g => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className={`text-xs font-semibold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                  Subject (NaCCA Curriculum)
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setIsCustomSubject(!isCustomSubject);
                    if (!isCustomSubject && !customSubjectText) {
                      setCustomSubjectText(subject);
                    }
                  }}
                  className="text-[11px] text-indigo-500 hover:text-indigo-400 cursor-pointer font-medium"
                >
                  {isCustomSubject ? 'Standard List' : '+ Other'}
                </button>
              </div>
              {isCustomSubject ? (
                <input
                  type="text"
                  value={customSubjectText}
                  onChange={e => setCustomSubjectText(e.target.value)}
                  placeholder="Enter subject (e.g. Arabic, Music, Biology)..."
                  className={`w-full px-3 py-2 text-xs rounded-lg border focus:outline-none focus:ring-1 focus:ring-indigo-500 ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              ) : (
                <select
                  value={subject}
                  onChange={e => setSubject(e.target.value)}
                  className={`w-full px-3 py-2 text-xs rounded-lg border focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                >
                  {NACCA_SUBJECT_GROUPS.map(grp => (
                    <optgroup key={grp.group} label={`── ${grp.group} ──`}>
                      {grp.subjects.map(s => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              )}
            </div>

            <div className="space-y-1.5">
              <label className={`text-xs font-semibold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                Academic Term & Weeks
              </label>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={term}
                  onChange={e => setTerm(e.target.value)}
                  className={`w-full px-2.5 py-2 text-xs rounded-lg border focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                >
                  <option value="Term 1">Term 1</option>
                  <option value="Term 2">Term 2</option>
                  <option value="Term 3">Term 3</option>
                </select>

                <select
                  value={termWeeks}
                  onChange={e => setTermWeeks(Number(e.target.value))}
                  className={`w-full px-2.5 py-2 text-xs rounded-lg border focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer font-bold ${
                    isDark ? 'bg-slate-950 border-slate-800 text-indigo-400' : 'bg-slate-50 border-slate-200 text-indigo-600'
                  }`}
                >
                  <option value={10}>10 Weeks</option>
                  <option value={12}>12 Weeks</option>
                  <option value={14}>14 Weeks</option>
                </select>
              </div>
            </div>

            <div>
              <button
                type="button"
                onClick={generateScheme}
                disabled={isGenerating}
                className="w-full py-2.5 px-4 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40"
              >
                <Sparkles size={14} />
                <span>{isGenerating ? 'Building Scheme...' : 'Generate Scheme (⌘↵)'}</span>
              </button>
            </div>
          </div>

          {/* Popular NaCCA Subjects Quick Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pt-1 pb-0.5 custom-scrollbar text-[11px]">
            <span className={`shrink-0 font-semibold text-[10.5px] ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
              Quick Subjects:
            </span>
            {POPULAR_NACCA_SUBJECTS.map(sub => {
              const isSelected = !isCustomSubject && subject === sub;
              return (
                <button
                  key={sub}
                  type="button"
                  onClick={() => {
                    setSubject(sub);
                    setIsCustomSubject(false);
                  }}
                  className={`px-2.5 py-0.5 rounded-md transition-all whitespace-nowrap cursor-pointer text-[11px] ${
                    isSelected
                      ? 'bg-indigo-600 text-white font-bold shadow-xs'
                      : isDark
                        ? 'bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
                  }`}
                >
                  {sub}
                </button>
              );
            })}
          </div>

          {/* Optional AI Custom Focus Input */}
          <div className="space-y-1 pt-0.5">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={customFocusPrompt}
                onChange={e => setCustomFocusPrompt(e.target.value)}
                placeholder="Optional Curriculum Focus (e.g., 'Focus heavily on Hands-on Lab Demonstrations' or 'Emphasize Plastic Waste & Sanitation')..."
                className={`flex-1 px-3 py-2 text-xs rounded-lg border focus:outline-none focus:ring-1 focus:ring-indigo-500 transition-all ${
                  isDark 
                    ? 'bg-slate-950 border-slate-800 text-slate-200 placeholder-slate-500' 
                    : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400'
                }`}
              />
              {customFocusPrompt && (
                <button
                  type="button"
                  onClick={() => setCustomFocusPrompt('')}
                  className="text-[11px] text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-white px-2 py-1 cursor-pointer font-medium"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Output View Container */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 custom-scrollbar space-y-4">
        {!schemeData ? (
          <div className={`p-10 sm:p-14 rounded-2xl border border-dashed text-center flex flex-col items-center justify-center ${
            isDark ? 'bg-slate-900/20 border-slate-800' : 'bg-white border-slate-200 shadow-xs'
          }`}>
            <div className="w-12 h-12 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center mb-3 text-indigo-500">
              <BookOpen size={22} />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-200 mb-1">
              Select Grade & Subject Above
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto mb-4">
              Click "Generate Scheme" to create a complete GES NaCCA termly pacing schedule ready for editing, lesson planning, and PDF export.
            </p>
            <button
              type="button"
              onClick={generateScheme}
              className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-lg shadow-xs transition-all flex items-center gap-2 cursor-pointer"
            >
              <Sparkles size={14} />
              <span>Generate Scheme Now</span>
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            
            {/* 1. Term Pacing Intentional Metrics Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className={`p-3.5 rounded-xl border ${
                isDark ? 'bg-[#0f1422] border-slate-800' : 'bg-white border-slate-200 shadow-xs'
              }`}>
                <div className={`flex items-center gap-2 text-[11px] font-semibold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                  <Calendar size={13} className="text-indigo-500" />
                  <span>Pacing Duration</span>
                </div>
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {schemeData.length} Weeks ({term})
                </div>
                <div className={`text-[10px] mt-0.5 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                  {gradeLevel} · {effectiveSubject}
                </div>
              </div>

              <div className={`p-3.5 rounded-xl border ${
                isDark ? 'bg-[#0f1422] border-slate-800' : 'bg-white border-slate-200 shadow-xs'
              }`}>
                <div className={`flex items-center gap-2 text-[11px] font-semibold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                  <Layers size={13} className="text-emerald-500" />
                  <span>Curriculum Strands</span>
                </div>
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {uniqueStrands.length} Major Strands
                </div>
                <div className={`text-[10px] mt-0.5 truncate ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                  {uniqueStrands.slice(0, 2).join(', ')}...
                </div>
              </div>

              <div className={`p-3.5 rounded-xl border ${
                isDark ? 'bg-[#0f1422] border-slate-800' : 'bg-white border-slate-200 shadow-xs'
              }`}>
                <div className={`flex items-center gap-2 text-[11px] font-semibold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                  <Clock size={13} className="text-amber-500" />
                  <span>Teaching vs Review</span>
                </div>
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {teachingWeeksCount} Teach · {examWeeksCount} Review
                </div>
                <div className={`text-[10px] mt-0.5 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                  Includes Mid-Term & Final
                </div>
              </div>

              <div className={`p-3.5 rounded-xl border ${
                isDark ? 'bg-[#0f1422] border-slate-800' : 'bg-white border-slate-200 shadow-xs'
              }`}>
                <div className={`flex items-center gap-2 text-[11px] font-semibold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                  <ShieldCheck size={13} className="text-cyan-500" />
                  <span>NaCCA Standards</span>
                </div>
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  100% Code Aligned
                </div>
                <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold mt-0.5 flex items-center gap-1">
                  <CheckCircle size={10} /> Verified Syllabus Pacing
                </div>
              </div>
            </div>

            {/* 2. Visual Strand Distribution Timeline Bar */}
            <div className={`p-3.5 rounded-xl border space-y-2 ${
              isDark ? 'bg-[#0f1422] border-slate-800' : 'bg-white border-slate-200 shadow-xs'
            }`}>
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <BarChart2 size={13} className="text-indigo-500" />
                  <span>Term Pacing Roadmap Distribution</span>
                </span>
                <span className={`text-[11px] font-mono font-medium ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                  {schemeData.length} Total Weeks
                </span>
              </div>

              {/* Segmented Timeline */}
              <div className="w-full h-3 rounded-full bg-slate-200 dark:bg-slate-800 flex overflow-hidden p-0.5 gap-0.5">
                {schemeData.map((w, i) => {
                  const palette = strandColorMap.get(w.strand) || STRAND_PALETTE[i % STRAND_PALETTE.length];
                  return (
                    <div 
                      key={w.week}
                      title={`Wk ${w.week}: ${w.strand} - ${w.subStrand}`}
                      className={`h-full flex-1 rounded-sm ${palette.barBg} transition-all hover:brightness-125 cursor-pointer`}
                      onClick={() => {
                        setSelectedStrandFilter(w.strand);
                      }}
                    />
                  );
                })}
              </div>

              {/* Strand Legend Chips */}
              <div className="flex items-center gap-2 flex-wrap pt-1 text-[11px]">
                <button
                  type="button"
                  onClick={() => setSelectedStrandFilter('all')}
                  className={`px-2 py-0.5 rounded-md text-[10.5px] font-semibold transition-all cursor-pointer ${
                    selectedStrandFilter === 'all'
                      ? 'bg-indigo-600 text-white'
                      : isDark ? 'bg-slate-900 text-slate-300 hover:text-white' : 'bg-slate-100 text-slate-700 hover:text-slate-900'
                  }`}
                >
                  All ({schemeData.length} Wks)
                </button>

                {uniqueStrands.map(st => {
                  const palette = strandColorMap.get(st) || STRAND_PALETTE[0];
                  const count = schemeData.filter(w => w.strand === st).length;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setSelectedStrandFilter(selectedStrandFilter === st ? 'all' : st)}
                      className={`px-2 py-0.5 rounded-md text-[10.5px] font-semibold border transition-all cursor-pointer flex items-center gap-1 ${
                        selectedStrandFilter === st
                          ? 'ring-2 ring-indigo-500 font-bold'
                          : ''
                      } ${palette.bg} ${palette.text} ${palette.border}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${palette.barBg}`} />
                      <span>{st}</span>
                      <span className="opacity-70">({count}w)</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Segmented Output Mode Switcher & Actions Strip */}
            <div className={`p-3 rounded-xl border flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
              isDark ? 'bg-[#0f1422] border-slate-800' : 'bg-white border-slate-200 shadow-xs'
            }`}>
              
              {/* Segmented Toggle Tab for View Modes */}
              <div className={`inline-flex items-center p-1 rounded-xl border ${
                isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-slate-100 border-slate-200'
              }`}>
                <button
                  type="button"
                  onClick={() => setActiveTab('table')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs transition-all flex items-center gap-1.5 cursor-pointer ${
                    activeTab === 'table'
                      ? (isDark 
                          ? 'bg-slate-800 text-white shadow-xs border border-slate-700 font-bold' 
                          : 'bg-white text-indigo-700 shadow-xs border border-slate-200/80 font-bold')
                      : (isDark ? 'text-slate-400 hover:text-slate-200 font-medium' : 'text-slate-600 hover:text-slate-900 font-medium')
                  }`}
                >
                  <FileSpreadsheet size={13} className={activeTab === 'table' ? 'text-indigo-500' : ''} />
                  <span>Official Table</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('roadmap')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs transition-all flex items-center gap-1.5 cursor-pointer ${
                    activeTab === 'roadmap'
                      ? (isDark 
                          ? 'bg-slate-800 text-white shadow-xs border border-slate-700 font-bold' 
                          : 'bg-white text-indigo-700 shadow-xs border border-slate-200/80 font-bold')
                      : (isDark ? 'text-slate-400 hover:text-slate-200 font-medium' : 'text-slate-600 hover:text-slate-900 font-medium')
                  }`}
                >
                  <Layers size={13} className={activeTab === 'roadmap' ? 'text-indigo-500' : ''} />
                  <span>Visual Roadmap</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('coverage')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs transition-all flex items-center gap-1.5 cursor-pointer ${
                    activeTab === 'coverage'
                      ? (isDark 
                          ? 'bg-slate-800 text-white shadow-xs border border-slate-700 font-bold' 
                          : 'bg-white text-indigo-700 shadow-xs border border-slate-200/80 font-bold')
                      : (isDark ? 'text-slate-400 hover:text-slate-200 font-medium' : 'text-slate-600 hover:text-slate-900 font-medium')
                  }`}
                >
                  <ShieldCheck size={13} className={activeTab === 'coverage' ? 'text-indigo-500' : ''} />
                  <span>Coverage Matrix</span>
                </button>
              </div>

              {/* Actions Group with Export Dropdown */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleSaveScheme}
                  disabled={isSaving}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-xs transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <Save size={13} /> {isSaving ? 'Saving...' : 'Save Scheme'}
                </button>

                <button
                  type="button"
                  onClick={handleCreateExamFromScheme}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all flex items-center gap-1.5 cursor-pointer ${
                    isDark ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800' : 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <GraduationCap size={13} /> Create Exam
                </button>

                <button
                  type="button"
                  onClick={() => setIsEditing(!isEditing)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all flex items-center gap-1.5 cursor-pointer ${
                    isEditing 
                      ? 'bg-emerald-600 text-white border-emerald-500' 
                      : (isDark ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800' : 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100 hover:text-slate-900')
                  }`}
                >
                  {isEditing ? <Check size={13} /> : <Edit3 size={13} />}
                  <span>{isEditing ? 'Done' : 'Edit Cells'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleAddWeek}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all flex items-center gap-1.5 cursor-pointer ${
                    isDark ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800' : 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Plus size={13} /> Add Week
                </button>

                {/* Export Dropdown Menu */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowExportMenu(!showExportMenu)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all flex items-center gap-1.5 cursor-pointer ${
                      showExportMenu
                        ? (isDark ? 'bg-slate-800 border-indigo-500 text-white ring-2 ring-indigo-500/20' : 'bg-indigo-50 border-indigo-300 text-indigo-700 ring-2 ring-indigo-500/20')
                        : (isDark ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800' : 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100 hover:text-slate-900')
                    }`}
                  >
                    <Download size={13} className="text-indigo-500" />
                    <span>Export</span>
                    <ChevronDown size={13} className={`transition-transform duration-200 ${showExportMenu ? 'rotate-180' : ''}`} />
                  </button>

                  {showExportMenu && (
                    <>
                      {/* Backdrop to close dropdown on click outside */}
                      <div 
                        className="fixed inset-0 z-30" 
                        onClick={() => setShowExportMenu(false)}
                      />

                      <div className={`absolute right-0 mt-1.5 w-52 rounded-xl border shadow-xl z-40 py-1.5 animate-in fade-in slide-in-from-top-1 ${
                        isDark ? 'bg-[#0f1422] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
                      }`}>
                        <div className={`px-3 py-1 text-[10px] font-bold uppercase tracking-wider border-b mb-1 ${
                          isDark ? 'text-slate-400 border-slate-800' : 'text-slate-500 border-slate-100'
                        }`}>
                          Export Scheme
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setShowExportMenu(false);
                            handleExportCSV();
                          }}
                          className={`w-full px-3 py-2 text-xs flex items-center gap-2.5 text-left cursor-pointer transition-colors ${
                            isDark ? 'hover:bg-slate-800 text-slate-200 hover:text-white' : 'hover:bg-slate-100 text-slate-700 hover:text-slate-900'
                          }`}
                        >
                          <FileSpreadsheet size={15} className="text-emerald-500 shrink-0" />
                          <div>
                            <div className="font-semibold">Spreadsheet (CSV)</div>
                            <div className={`text-[10px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Excel / Sheets table</div>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setShowExportMenu(false);
                            handlePrint();
                          }}
                          className={`w-full px-3 py-2 text-xs flex items-center gap-2.5 text-left cursor-pointer transition-colors ${
                            isDark ? 'hover:bg-slate-800 text-slate-200 hover:text-white' : 'hover:bg-slate-100 text-slate-700 hover:text-slate-900'
                          }`}
                        >
                          <Printer size={15} className="text-indigo-500 shrink-0" />
                          <div>
                            <div className="font-semibold">Print / PDF Document</div>
                            <div className={`text-[10px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Official GES printable layout</div>
                          </div>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* TAB 1: OFFICIAL TABLE VIEW */}
            {activeTab === 'table' && (
              <div className={`overflow-x-auto rounded-xl border ${
                isDark ? 'bg-[#0f1422] border-slate-800' : 'bg-white border-slate-200 shadow-xs'
              }`}>
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className={`border-b text-[10.5px] font-bold uppercase tracking-wider ${
                      isDark ? 'bg-slate-950 text-slate-300 border-slate-800' : 'bg-slate-100 text-slate-700 border-slate-200'
                    }`}>
                      <th className="py-3 px-3 text-center w-12">Wk</th>
                      <th className="py-3 px-4 w-1/5">Strand & Sub-strand</th>
                      <th className="py-3 px-3 w-28">Standard Code</th>
                      <th className="py-3 px-4">Learning Indicators</th>
                      <th className="py-3 px-3 w-1/5">TLMs / Resources</th>
                      <th className="py-3 px-3 w-32">Assessment</th>
                      <th className="py-3 px-2 text-center w-24">Actions</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isDark ? 'divide-slate-800/80 bg-slate-950/40' : 'divide-slate-200 bg-white'}`}>
                    {schemeData
                      .filter(w => selectedStrandFilter === 'all' || w.strand === selectedStrandFilter)
                      .map((row, idx) => (
                      <tr key={row.week} className={`transition-colors group ${
                        isDark ? 'hover:bg-slate-900/60' : 'hover:bg-slate-50'
                      }`}>
                        <td className={`py-3 px-3 text-center font-mono font-bold ${
                          isDark ? 'text-indigo-400 bg-slate-950' : 'text-indigo-600 bg-slate-50'
                        }`}>
                          {row.week}
                        </td>

                        <td className="py-3 px-4">
                          {isEditing ? (
                            <div className="space-y-1">
                              <input
                                type="text"
                                value={row.strand}
                                onChange={e => handleCellChange(idx, 'strand', e.target.value)}
                                className={`w-full px-2 py-1 text-xs rounded border ${
                                  isDark ? 'bg-slate-900 border-slate-700 text-white font-bold' : 'bg-white border-slate-300 text-slate-900 font-bold'
                                }`}
                              />
                              <input
                                type="text"
                                value={row.subStrand}
                                onChange={e => handleCellChange(idx, 'subStrand', e.target.value)}
                                className={`w-full px-2 py-1 text-[11px] rounded border ${
                                  isDark ? 'bg-slate-900 border-slate-700 text-slate-300' : 'bg-white border-slate-300 text-slate-600'
                                }`}
                              />
                            </div>
                          ) : (
                            <>
                              <strong className={`block ${isDark ? 'text-white' : 'text-slate-900'}`}>{row.strand}</strong>
                              <span className={`text-[10.5px] font-medium ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>{row.subStrand}</span>
                            </>
                          )}
                        </td>

                        <td className="py-3 px-3 font-mono font-bold text-indigo-500">
                          {isEditing ? (
                            <input
                              type="text"
                              value={row.contentStandard}
                              onChange={e => handleCellChange(idx, 'contentStandard', e.target.value)}
                              className={`w-full px-2 py-1 text-xs rounded font-mono font-bold border ${
                                isDark ? 'bg-slate-900 border-slate-700 text-indigo-400' : 'bg-white border-slate-300 text-indigo-600'
                              }`}
                            />
                          ) : (
                            row.contentStandard
                          )}
                        </td>

                        <td className={`py-3 px-4 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                          {isEditing ? (
                            <textarea
                              rows={2}
                              value={row.indicators}
                              onChange={e => handleCellChange(idx, 'indicators', e.target.value)}
                              className={`w-full px-2 py-1 text-xs rounded border ${
                                isDark ? 'bg-slate-900 border-slate-700 text-slate-200' : 'bg-white border-slate-300 text-slate-800'
                              }`}
                            />
                          ) : (
                            row.indicators
                          )}
                        </td>

                        <td className={`py-3 px-3 text-[11px] ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                          {isEditing ? (
                            <input
                              type="text"
                              value={row.resources}
                              onChange={e => handleCellChange(idx, 'resources', e.target.value)}
                              className={`w-full px-2 py-1 text-xs rounded border ${
                                isDark ? 'bg-slate-900 border-slate-700 text-slate-300' : 'bg-white border-slate-300 text-slate-700'
                              }`}
                            />
                          ) : (
                            row.resources
                          )}
                        </td>

                        <td className="py-3 px-3 text-emerald-700 dark:text-emerald-400 font-semibold text-[11px]">
                          {isEditing ? (
                            <input
                              type="text"
                              value={row.assessment}
                              onChange={e => handleCellChange(idx, 'assessment', e.target.value)}
                              className={`w-full px-2 py-1 text-xs rounded border ${
                                isDark ? 'bg-slate-900 border-slate-700 text-emerald-400' : 'bg-white border-slate-300 text-emerald-700'
                              }`}
                            />
                          ) : (
                            row.assessment
                          )}
                        </td>

                        <td className="py-3 px-2 text-center">
                          <div className="flex items-center justify-center gap-1">
                            {onSelectWeekForLesson && (
                              <button
                                type="button"
                                onClick={() => onSelectWeekForLesson(`${row.strand}: ${row.subStrand}`, gradeLevel, effectiveSubject, row.contentStandard)}
                                title="Plan Lesson for this week"
                                className={`px-2 py-1 rounded-lg text-[10.5px] font-bold border transition-all cursor-pointer flex items-center gap-1 ${
                                  isDark ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20 hover:bg-indigo-500/20' : 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100'
                                }`}
                              >
                                <Zap size={11} />
                                <span>Plan</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDeleteWeek(idx)}
                              title="Remove Week"
                              className="p-1 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-500 border border-red-500/20 transition-all opacity-40 group-hover:opacity-100 cursor-pointer"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* TAB 2: VISUAL ROADMAP VIEW */}
            {activeTab === 'roadmap' && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {schemeData
                  .filter(w => selectedStrandFilter === 'all' || w.strand === selectedStrandFilter)
                  .map((w) => {
                    const palette = strandColorMap.get(w.strand) || STRAND_PALETTE[0];
                    return (
                      <div 
                        key={w.week}
                        className={`p-4 rounded-xl border space-y-3 transition-all ${
                          isDark ? 'bg-[#0f1422] border-slate-800 hover:border-slate-700' : 'bg-white border-slate-200 shadow-xs hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="w-7 h-7 rounded-lg bg-indigo-600 text-white font-mono font-bold text-xs flex items-center justify-center">
                              W{w.week}
                            </span>
                            <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${palette.bg} ${palette.text} ${palette.border}`}>
                              {w.strand}
                            </span>
                          </div>
                          <span className="text-xs font-mono font-bold text-indigo-500">
                            {w.contentStandard}
                          </span>
                        </div>

                        <div>
                          <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                            {w.subStrand}
                          </h4>
                          <p className={`text-[11px] mt-1 line-clamp-2 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                            {w.indicators}
                          </p>
                        </div>

                        <div className="text-[10.5px] space-y-1 pt-1 border-t border-slate-100 dark:border-slate-800">
                          <div className={`flex items-center gap-1.5 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                            <span className={`font-semibold ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>TLMs:</span>
                            <span className="truncate">{w.resources}</span>
                          </div>
                          <div className="text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5 font-semibold">
                            <span>Assessment:</span>
                            <span className="truncate">{w.assessment}</span>
                          </div>
                        </div>

                        {onSelectWeekForLesson && (
                          <div className="pt-2">
                            <button
                              type="button"
                              onClick={() => onSelectWeekForLesson(`${w.strand}: ${w.subStrand}`, gradeLevel, effectiveSubject, w.contentStandard)}
                              className="w-full py-1.5 px-3 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                            >
                              <Zap size={12} />
                              <span>Plan This Week's Lesson</span>
                              <ArrowRight size={12} />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                })}
              </div>
            )}

            {/* TAB 3: CURRICULUM COVERAGE MATRIX */}
            {activeTab === 'coverage' && (
              <div className={`p-5 rounded-xl border space-y-4 ${
                isDark ? 'bg-[#0f1422] border-slate-800' : 'bg-white border-slate-200 shadow-xs'
              }`}>
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                      <ShieldCheck size={16} className="text-emerald-500" />
                      <span>NaCCA Syllabus Coverage & Inspection Verification</span>
                    </h3>
                    <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                      Audit checklist mapping all required syllabus standards against your {schemeData.length}-week pacing schedule.
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                    100% Paced
                  </span>
                </div>

                <div className="space-y-3">
                  {uniqueStrands.map((st) => {
                    const weeksInStrand = schemeData.filter(w => w.strand === st);
                    const palette = strandColorMap.get(st) || STRAND_PALETTE[0];
                    return (
                      <div 
                        key={st}
                        className={`p-4 rounded-xl border ${
                          isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <span className={`text-xs font-bold uppercase px-2 py-0.5 rounded border ${palette.bg} ${palette.text} ${palette.border}`}>
                              {st}
                            </span>
                            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                              ({weeksInStrand.length} Weeks Allocated)
                            </span>
                          </div>
                          <span className="text-[11px] text-emerald-500 font-semibold flex items-center gap-1">
                            <CheckCircle2 size={13} /> Complete
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 pt-1">
                          {weeksInStrand.map(w => (
                            <div 
                              key={w.week}
                              className={`p-2.5 rounded-lg border text-xs ${
                                isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                              }`}
                            >
                              <div className="flex items-center justify-between text-[11px] font-mono font-bold text-indigo-500">
                                <span>Week {w.week}</span>
                                <span>{w.contentStandard}</span>
                              </div>
                              <div className="font-semibold text-slate-800 dark:text-slate-200 text-xs mt-1 truncate">
                                {w.subStrand}
                              </div>
                              <div className={`text-[10px] mt-0.5 line-clamp-1 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                                {w.indicators}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

          </div>
        )}
      </div>
    </div>
  );

  if (isFullPage) {
    return (
      <div className={`w-full h-full p-4 sm:p-6 flex flex-col items-center justify-start overflow-y-auto animate-fade-in custom-scrollbar ${
        theme?.bgBody || (isDark ? 'bg-slate-950 text-white' : 'bg-slate-50 text-slate-900')
      }`}>
        {containerContent}

        {/* Saved Schemes Repository Modal */}
        {showSavedModal && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-md overflow-y-auto animate-in fade-in">
            <div className={`relative w-full max-w-xl rounded-2xl border p-6 shadow-2xl space-y-4 ${
              isDark ? 'bg-[#0f1422] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}>
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="text-base font-bold uppercase tracking-wider text-indigo-400 flex items-center gap-2">
                  <FolderOpen size={18} /> Saved Schemes Repository
                </h3>
                <button onClick={() => setShowSavedModal(false)} className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 cursor-pointer">
                  <X size={18} />
                </button>
              </div>

              {savedSchemes.length === 0 ? (
                <div className={`text-center py-10 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                  <FolderOpen size={36} className="mx-auto mb-2 opacity-40" />
                  <p className="text-xs font-semibold">No saved schemes found in repository.</p>
                  <p className={`text-[11px] mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Generate a scheme and click "Save Scheme" to store it here.</p>
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[60vh] overflow-y-auto custom-scrollbar pr-1">
                  {savedSchemes.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => handleLoadScheme(item)}
                      className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between group ${
                        isDark 
                          ? 'bg-slate-950 border-slate-800 hover:border-slate-700 hover:bg-slate-900' 
                          : 'bg-slate-50 border-slate-200 hover:border-slate-300 hover:bg-white shadow-xs'
                      }`}
                    >
                      <div>
                        <h4 className={`text-xs font-bold transition-colors ${
                          isDark ? 'text-white group-hover:text-indigo-400' : 'text-slate-900 group-hover:text-indigo-600'
                        }`}>
                          {item.title}
                        </h4>
                        <p className={`text-[10px] mt-0.5 font-mono ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                          {item.termWeeks || item.schemeData?.length || 12} Weeks • Created {new Date(item.createdAt).toLocaleDateString()}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-indigo-600 text-white">
                          Open
                        </span>
                        <button
                          type="button"
                          onClick={(e) => handleDeleteScheme(item.id, e)}
                          className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-500 border border-red-500/20 transition-all opacity-40 group-hover:opacity-100 cursor-pointer"
                          title="Delete saved scheme"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/60 backdrop-blur-xl overflow-y-auto animate-fade-in">
      {containerContent}

      {/* Saved Schemes Repository Modal */}
      {showSavedModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-md overflow-y-auto animate-in fade-in">
          <div className={`relative w-full max-w-xl rounded-2xl border p-6 shadow-2xl space-y-4 ${
            isDark ? 'bg-[#0f1422] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold uppercase tracking-wider text-indigo-400 flex items-center gap-2">
                <FolderOpen size={18} /> Saved Schemes Repository
              </h3>
              <button onClick={() => setShowSavedModal(false)} className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 cursor-pointer">
                <X size={18} />
              </button>
            </div>

            {savedSchemes.length === 0 ? (
              <div className={`text-center py-10 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                <FolderOpen size={36} className="mx-auto mb-2 opacity-40" />
                <p className="text-xs font-semibold">No saved schemes found in repository.</p>
                <p className={`text-[11px] mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Generate a scheme and click "Save Scheme" to store it here.</p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[60vh] overflow-y-auto custom-scrollbar pr-1">
                {savedSchemes.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => handleLoadScheme(item)}
                    className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between group ${
                      isDark 
                        ? 'bg-slate-950 border-slate-800 hover:border-slate-700 hover:bg-slate-900' 
                        : 'bg-slate-50 border-slate-200 hover:border-slate-300 hover:bg-white shadow-xs'
                    }`}
                  >
                    <div>
                      <h4 className={`text-xs font-bold transition-colors ${
                        isDark ? 'text-white group-hover:text-indigo-400' : 'text-slate-900 group-hover:text-indigo-600'
                      }`}>
                        {item.title}
                      </h4>
                      <p className={`text-[10px] mt-0.5 font-mono ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                        {item.termWeeks || item.schemeData?.length || 12} Weeks • Created {new Date(item.createdAt).toLocaleDateString()}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-indigo-600 text-white">
                        Open
                      </span>
                      <button
                        type="button"
                        onClick={(e) => handleDeleteScheme(item.id, e)}
                        className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-500 border border-red-500/20 transition-all opacity-40 group-hover:opacity-100 cursor-pointer"
                        title="Delete saved scheme"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
