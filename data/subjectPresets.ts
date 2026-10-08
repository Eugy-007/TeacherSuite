// Official NaCCA Education Stages & Grade-Adaptive Subject Catalog
// Supports Kindergarten, Lower Primary, Upper Primary, JHS (Common Core Programme), and SHS

export type EducationStage = 'kg' | 'lower_primary' | 'upper_primary' | 'jhs' | 'shs';

export interface StageInfo {
  id: EducationStage;
  label: string;
  shortLabel: string;
  grades: string[];
}

export const EDUCATION_STAGES: StageInfo[] = [
  {
    id: 'kg',
    label: 'Kindergarten',
    shortLabel: 'KG',
    grades: ['KG 1', 'KG 2']
  },
  {
    id: 'lower_primary',
    label: 'Lower Primary',
    shortLabel: 'Lower Pri',
    grades: ['Primary 1', 'Primary 2', 'Primary 3']
  },
  {
    id: 'upper_primary',
    label: 'Upper Primary',
    shortLabel: 'Upper Pri',
    grades: ['Primary 4', 'Primary 5', 'Primary 6']
  },
  {
    id: 'jhs',
    label: 'Junior High School (CCP)',
    shortLabel: 'JHS / CCP',
    grades: ['JHS 1', 'JHS 2', 'JHS 3']
  },
  {
    id: 'shs',
    label: 'Senior High School',
    shortLabel: 'SHS',
    grades: ['SHS 1', 'SHS 2', 'SHS 3']
  }
];

export const GHANAIAN_LANGUAGES = [
  'Asante Twi',
  'Akuapem Twi',
  'Fante',
  'Ga',
  'Ewe',
  'Dangme',
  'Dagbani',
  'Nzema',
  'Kasem',
  'Gonja',
  'Dagaare'
] as const;

export const STAGE_SUBJECTS: Record<EducationStage, string[]> = {
  kg: [
    'Language and Literacy',
    'Numeracy',
    'Our World and Our People (OWOP)',
    'Creative Arts (KG)',
    'Physical Development'
  ],
  lower_primary: [
    'Mathematics',
    'English Language',
    'Science',
    'Our World and Our People (OWOP)',
    'Religious and Moral Education (RME)',
    'History of Ghana',
    'Creative Arts',
    'Ghanaian Language',
    'Physical and Health Education',
    'Computing / ICT'
  ],
  upper_primary: [
    'Mathematics',
    'English Language',
    'Science',
    'Our World and Our People (OWOP)',
    'Religious and Moral Education (RME)',
    'History of Ghana',
    'Creative Arts',
    'Ghanaian Language',
    'Physical and Health Education',
    'Computing / ICT',
    'French'
  ],
  jhs: [
    'Mathematics',
    'English Language',
    'Integrated Science',
    'Social Studies',
    'Computing / ICT',
    'Religious and Moral Education (RME)',
    'Career Technology',
    'Creative Arts and Design',
    'Physical and Health Education',
    'French',
    'Ghanaian Language',
    'Arabic'
  ],
  shs: [
    'Core Mathematics',
    'English Language (SHS)',
    'Integrated Science (SHS)',
    'Social Studies (SHS)',
    'Elective Mathematics',
    'Biology',
    'Chemistry',
    'Physics',
    'Economics',
    'Geography',
    'Government',
    'History (SHS)',
    'Literature-in-English',
    'Christian Religious Studies (CRS)',
    'Islamic Religious Studies (IRS)',
    'Financial Accounting',
    'Cost Accounting',
    'Business Management',
    'Food and Nutrition',
    'General Knowledge in Art (GKA)',
    'General Agriculture',
    'Computing / ICT'
  ]
};

// Determine the education stage from any grade string
export function getStageForGrade(grade: string): EducationStage {
  const g = (grade || '').toLowerCase();
  if (g.includes('kg') || g.includes('kindergarten')) return 'kg';
  if (g.includes('1') || g.includes('2') || g.includes('3')) {
    if (g.includes('jhs') || g.includes('basic 7') || g.includes('basic 8') || g.includes('basic 9')) return 'jhs';
    if (g.includes('shs') || g.includes('form')) return 'shs';
    if (g.includes('primary') || g.includes('basic') || g.includes('grade') || g.includes('class')) return 'lower_primary';
  }
  if (g.includes('4') || g.includes('5') || g.includes('6')) {
    return 'upper_primary';
  }
  if (g.includes('7') || g.includes('8') || g.includes('9') || g.includes('jhs')) {
    return 'jhs';
  }
  if (g.includes('10') || g.includes('11') || g.includes('12') || g.includes('shs')) {
    return 'shs';
  }
  return 'jhs'; // default
}

// Get subjects specifically adapted for a given grade
export function getSubjectsForGrade(grade: string): string[] {
  const stage = getStageForGrade(grade);
  return STAGE_SUBJECTS[stage] || STAGE_SUBJECTS.jhs;
}

// Recent Class & Subject Pairings Helper (Stored in localStorage)
export interface RecentClassSubject {
  grade: string;
  subject: string;
  timestamp: number;
}

const RECENT_KEY = 'teacher_recent_classes_subjects';

export function getRecentClassSubjects(): RecentClassSubject[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.slice(0, 5);
  } catch (e) {
    console.error('Failed to load recent classes/subjects', e);
  }
  return [];
}

export function saveRecentClassSubject(grade: string, subject: string): RecentClassSubject[] {
  if (!grade || !subject) return getRecentClassSubjects();
  try {
    const recents = getRecentClassSubjects().filter(
      r => !(r.grade.toLowerCase() === grade.toLowerCase() && r.subject.toLowerCase() === subject.toLowerCase())
    );
    const updated: RecentClassSubject[] = [
      { grade, subject, timestamp: Date.now() },
      ...recents
    ].slice(0, 5);
    localStorage.setItem(RECENT_KEY, JSON.stringify(updated));
    return updated;
  } catch (e) {
    console.error('Failed to save recent class/subject', e);
    return getRecentClassSubjects();
  }
}
