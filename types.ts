export interface ModuleResult {
  id?: string;
  moduleId: string;
  studentId: string;
  studentName: string;
  score: number;
  totalQuestions: number;
  completedAt: number;
  answers?: Record<string, string>;
  timeSpent?: number;
}

export type LessonPlanFormat = 'standard' | 'comprehensive';

export interface MainActivityStep {
  step: string;
  duration: string;
  teacherActivities: string;
  learnerActivities: string;
  resources: string;
}

export interface AssessmentQuestionItem {
  number: number;
  question: string;
  options?: string[];
  answer: string;
}

export interface DifferentiationMatrix {
  support: string;
  average: string;
  advanced: string;
}

export interface LessonRequest {
  topic: string;
  gradeLevel: string;
  subject: string;
  duration: string;
  standard?: string;
  differentiationProfile?: string;
  assessmentFocus?: string;
  customPrompt?: string;
  customModel?: string;
  planFormat?: LessonPlanFormat;
}

export interface RubricItem {
  criteria: string;
  excellent: string;
  good: string;
  fair: string;
  points: number;
}

export interface CustomSection {
  id: string;
  title: string;
  content: string;
}

export interface LessonPlan {
  subject: string;
  topic: string;
  gradeLevel: string;
  duration: string;
  planFormat?: LessonPlanFormat;

  // Header info for NaCCA Template
  school?: string;
  schoolLogoUrl?: string;
  schoolMotto?: string;
  date?: string;
  term?: string;
  week?: string;
  period?: string;
  strand?: string;
  classSize?: string;
  subStrand?: string;
  contentStandard?: string;
  indicator?: string;
  exemplars?: string;
  lessonNumber?: string;
  performanceIndicator?: string;
  coreCompetencies?: string;
  references?: string;
  keywords?: string[];
  crossCuttingIssues?: string;
  tlms?: string;

  // Phases for NaCCA Table — teacher and learner activities separated
  phases?: {
    starter: { teacherActivities: string, learnerActivities: string, resources: string };
    mainActivity: { teacherActivities: string, learnerActivities: string, resources: string };
    plenary: { teacherActivities: string, learnerActivities: string, resources: string };
  };

  // Comprehensive 2-Page Format fields
  mainActivitiesList?: MainActivityStep[];
  assessmentQuestions?: AssessmentQuestionItem[];
  differentiationMatrix?: DifferentiationMatrix;
  realLifeConnection?: string;
  homework?: string;

  // Teacher reflection
  teacherReflection?: {
    wentWell: string;
    challenges: string;
    extraSupport: string;
    nextLessonDifferently?: string;
  };

  // Original fields
  learningObjectives: string[];
  keyVocabulary: string[];
  resources: string[];
  introduction: string;
  introductionImageDescription?: string;
  introductionImageUrl?: string; // Persist generated image
  mainActivity: string;
  mainActivityImageDescription?: string;
  mainActivityImageUrl?: string; // Persist generated image
  differentiation: {
    low: string;
    medium: string;
    high: string;
  };
  assessment: string;
  plenary: string;
  crossCurriculaLinks: string;
  standards?: string[];
  rubric: RubricItem[];
  
  // New flexible structure fields
  customSections?: CustomSection[];
  sectionOrder?: string[]; // IDs of visible sections in order
  teacherNotes?: string;
  modifiedSections?: string[];
}

export interface WeeklyLesson {
  day: string;
  date?: string; // Added date field
  duration?: string;
  topic: string;
  learningObjectives: string[];
  introduction: string;
  mainActivity: string;
  differentiation: {
    support: string;
    core: string;
    challenge: string;
  };
  plenary: string;
  crossCurricular: string;
}

export interface WeeklyPlan {
  subject: string;
  gradeLevel: string;
  weekTopic: string;
  lessons: WeeklyLesson[];
}

export interface ScannedWeeklyPlan {
  week: string;
  gradeLevel: string;
  plans: LessonPlan[];
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctAnswer: string;
  explanation?: string;
  imageUrl?: string;
}

export interface Slide {
  title: string;
  content: string[];
  imageDescription: string;
  imageUrl?: string;
}

export interface SavedTemplate {
  id: string;
  name: string;
  date: string;
  data: {
    grade: string;
    subject: string;
    duration: string;
    standard: string;
    diffProfile: string;
    assessmentFocus: string;
  };
}

export interface PredefinedTemplate {
  id: string;
  name: string;
  category: string;
  description: string;
  data: {
    grade: string;
    subject: string;
    duration: string;
    standard: string;
    diffProfile: string;
    assessmentFocus: string;
  };
}

export type QuizDifficulty = 'Easy' | 'Medium' | 'Hard' | 'Mixed';

export enum GradeLevel {
  K = "Kindergarten",
  G1 = "1st Grade",
  G2 = "2nd Grade",
  G3 = "3rd Grade",
  G4 = "4th Grade",
  G5 = "5th Grade",
  G6 = "6th Grade",
  G7 = "7th Grade",
  G8 = "8th Grade",
  G9 = "9th Grade",
  G10 = "10th Grade",
  G11 = "11th Grade",
  G12 = "12th Grade"
}

export enum Duration {
  MIN_30 = "30 mins",
  MIN_45 = "45 mins",
  MIN_60 = "60 mins",
  MIN_90 = "90 mins"
}

export enum AppMode {
  DASHBOARD = 'dashboard',
  PLANNER = 'planner',
  WEEKLY = 'weekly',
  EXAM_BUILDER = 'exam_builder',
  RESOURCES = 'resources',
  SCANNED_PLAN = 'scanned_plan',
  TERMLY = 'termly',
  SETTINGS = 'settings',
  HISTORY = 'history',
  TIMETABLE = 'timetable',
  QUIZ_RESULT = 'quiz_result',
  CLASS_ANALYTICS = 'class_analytics',
  PUBLIC_LIBRARY = 'public_library',
  ACTIVE_ASSIGNMENTS = 'active_assignments',
  CLASS_MESSAGING = 'class_messaging',
  MODULE_LIBRARY = 'module_library',
  STUDENT_MANAGEMENT = 'student_management',
  BEHAVIOUR_TRACKER = 'behaviour_tracker'
}

export interface ChalkboardTable {
  title: string;
  headers: string[];
  rows: string[][];
}

export interface ChalkboardExitTicket {
  question: string;
  expectedAnswer?: string;
  timeLimitMinutes?: number;
}

export interface ChalkboardNotes {
  id?: string;
  subject: string;
  gradeLevel: string;
  topic: string;
  subTopic?: string;
  strand?: string;
  contentStandard?: string;
  indicator?: string;
  date?: string;
  learningGoal: string;
  keyDefinitions: { term: string; definition: string }[];
  coreConcepts: string[];
  workedExamples?: { question: string; stepByStepSolution: string[] }[];
  chalkboardSummary: string[];
  exerciseQuestions: { question: string; marks?: number; answerHint?: string }[];
  diagramPrompt?: string;
  chalkTable?: ChalkboardTable;
  exitTicketQuestions?: ChalkboardExitTicket[];
  homeworkPrompt?: string;
  pedagogicalFocus?: string;
  createdAt?: string;
}

export interface ExamObjectiveQuestion {
  id: string;
  questionNumber: number;
  question: string;
  options: { label: string; text: string }[];
  correctAnswer: string;
  explanation?: string;
  strand?: string;
  indicator?: string;
}

export interface ExamTheorySubQuestion {
  subLabel: string;
  text: string;
  marks: number;
  markingGuide: string;
}

export interface ExamTheoryQuestion {
  id: string;
  questionNumber: number;
  title?: string;
  passage?: string;
  diagramType?: 'mouse' | 'computer_hardware' | 'desktop_screen' | 'plant_cell' | 'science_apparatus' | 'electric_circuit' | 'food_web' | 'geometry' | 'bar_chart' | 'custom_image' | 'none';
  diagramUrl?: string;
  diagramPrompt?: string;
  diagramLabels?: { id: string; target: string; placeholder: string }[];
  subQuestions: ExamTheorySubQuestion[];
  totalMarks: number;
  strand?: string;
  indicator?: string;
}

export interface ExamPaper {
  id?: string;
  pin?: string;
  schoolName?: string;
  schoolLogoUrl?: string;
  examTitle: string;
  academicYear?: string;
  term?: string;
  subject: string;
  gradeLevel: string;
  duration: string;
  totalMarks: number;
  sectionAMarks?: number;
  sectionBMarks?: number;
  sectionBRule?: string;
  instructions: string;
  sectionAInstructions?: string;
  sectionBInstructions?: string;
  readingPassage?: { title: string; body: string };
  essayPrompts?: { title: string; options: string[] };
  objectiveQuestions: ExamObjectiveQuestion[];
  theoryQuestions: ExamTheoryQuestion[];
  setName?: string;
  isPublished?: boolean;
  createdAt?: number | string;
  createdBy?: string;
}

export interface TimetableEntry {
  id: string;
  dayOfWeek: string; // 'Monday', 'Tuesday', etc.
  startTime: string; // '08:00'
  endTime: string;   // '09:00'
  subject: string;
  gradeLevel: string;
  classSize?: string;
}

export interface HistoryEntry {
  id: string;
  type: 'lesson' | 'weekly' | 'scanned' | 'quiz' | 'quiz_result';
  date: string;
  topic: string;
  grade: string;
  data: any;
  timetableEntryId?: string; // Links a generated lesson to a specific slot in the timetable for the current week
  createdAt?: number; // Optional timestamp
  // Vetting / headteacher review fields (written by SchoolAdminPortal)
  vettingStatus?: 'submitted' | 'pending' | 'approved' | 'rejected';
  headteacherFeedback?: string;
  vettedBy?: string;
  vettedAt?: string;
  submittedPlanId?: string; // Firestore ID in schools/{id}/submitted_plans
}

export interface LessonSlot {
  id: string;
  date: string; // ISO string date for the specific slot
  status: 'empty' | 'draft' | 'complete';
  timetableEntryId: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  subject: string;
  gradeLevel: string;
  topic?: string;
  historyEntryId?: string;
}

export interface WeekOutline {
  week_number: string;
  topic: string;
  sub_topics: string[];
  objectives: string[];
}

export interface TermlyOutline {
  subject?: string;
  gradeLevel?: string;
  weeks: WeekOutline[];
}

export interface BlackoutDate {
  id?: string;
  date: string; // ISO format YYYY-MM-DD
  reason: string;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
  actionType?: string;
  link?: string;
  imageUrl?: string;
  planId?: string;
  historyId?: string;
}

export interface StudentProgress {
  name: string;
  realName?: string;
  avatar?: string;
  joinedAt: number;
  answers: Record<number, string>;
  points?: Record<number, number>;
  score?: number; // legacy correct count
  totalPoints?: number; // gamified score
  pointBalance?: number; // spendable score
  streak?: number; // consecutive correct answers
  reaction?: string; // latest emoji reaction
  reactionTs?: number; // timestamp of latest reaction
  completed: boolean;
  profileId?: string; // reference to persistent student_profiles collection
  retakeGranted?: boolean;
  retakeCount?: number;
  retakeNote?: string;
  previousScore?: number;
  previousTotalPoints?: number;
  scoreImprovement?: number;
}

export interface ActiveQuiz {
  id: string;
  teacherId: string;
  topic: string;
  subject?: string;
  questions: QuizQuestion[];
  status: 'waiting' | 'active' | 'completed';
  isPaused?: boolean;
  mode: 'student-paced' | 'teacher-paced';
  currentQuestionIndex?: number; // for teacher-paced
  questionStartedAt?: number; // for time-based scoring
  students: Record<string, StudentProgress>;
  maxStudents: number;
  createdAt: number;
  dueDate?: number; // timestamp in ms, when the assignment closes
}

export type ModulePageType = 'video' | 'slide' | 'flashcard' | 'mini_question';

export interface ModulePage {
  id: string;
  type: ModulePageType;
  
  // For 'video'
  videoUrl?: string;
  
  // For 'slide'
  title?: string;
  content?: string[];
  imageUrl?: string;
  
  // For 'flashcard'
  front?: string;
  back?: string;
  
  // For 'mini_question'
  question?: string;
  options?: string[];
  correctAnswer?: string;
  explanation?: string;
}

export interface InteractiveModule {
  id: string;
  teacherId: string;
  topic: string;
  subject?: string;
  gradeLevel?: string;
  category?: string;
  isPinned?: boolean;
  pages: ModulePage[];
  classIds?: string[]; // Array of class IDs assigned to this module
  createdAt: number;
  dueDate?: number;
}

export interface ModuleStudentProgress {
  studentId: string;
  completedPages: string[]; // Array of page IDs
  timeSpent: Record<string, number>; // Mapping of pageId to seconds spent
  miniQuestionAnswers: Record<string, string>; // Mapping of pageId to selected option
  score: number; // Total correct mini-questions
  totalQuestions: number;
  completedAt?: number;
}

export interface Flashcard {
  front: string; // term / question
  back: string;  // definition / answer
  hint?: string;
  imageUrl?: string;
}

export interface FlashcardSet {
  topic: string;
  subject?: string;
  cards: Flashcard[];
  colorTheme?: string;
}

export interface FlashcardDeck extends FlashcardSet {
  id?: string;
  teacherId?: string;
  createdAt?: number | string;
  updatedAt?: number | string;
}

export interface QuizHistoryEntry {
  quizId: string;
  topic: string;
  score: number;
  totalQuestions: number;
  points: number;
  completedAt: number;
  feedback?: string;
  questions?: QuizQuestion[];
  studentAnswers?: { [questionIndex: number]: string };
}

export interface Badge {
  id: string;
  name: string;
  icon: string;
  description: string;
  earnedAt: number;
}

export interface StudentProfileDoc {
  id: string;
  name: string;
  realName?: string;
  username?: string;
  avatar: string;
  totalPoints: number;
  pointBalance?: number;
  quizzesCompleted: number;
  history: QuizHistoryEntry[];
  badges?: Badge[];
  homework?: string[]; // Array of PINs
  teacherIds?: string[]; // Teachers managing this student
  classIds?: string[]; // Classes this student belongs to
  completedModules?: string[]; // IDs of interactive modules completed
  currentStreak?: number; // Activity streak in days
  lastLoginDate?: string; // YYYY-MM-DD
  unlockedAvatars?: string[];
  unlockedTitles?: string[];
  unlockedThemes?: string[];
  activeTheme?: string;
  activeTitle?: string;
  lastQuestDate?: string; // YYYY-MM-DD
  quests?: { id: string, title: string, target: number, progress: number, points: number, isCompleted: boolean }[];
}

export interface ClassDef {
  id: string;
  teacherId: string;
  name: string;
  gradeLevel: string;
  subject: string;
  studentIds: string[];
  joinCode?: string;
  createdAt: number;
}

export interface StudentNotification {
  id: string;
  title: string;
  body: string;
  type: 'assignment' | 'result' | 'message' | 'reminder' | 'system';
  read: boolean;
  createdAt: number;
}

export interface StudentMessage {
  id: string;
  teacherId?: string;
  senderName: string;
  senderRole?: 'teacher' | 'student';
  body: string;
  youtubeUrl?: string | null;
  imageUrl?: string | null;
  broadcastId?: string;
  flashcardDeck?: FlashcardDeck | null;
  sentAt: number;
  editedAt?: number;
  read: boolean;
}

export interface BroadcastMessage {
  id: string;
  body: string;
  youtubeUrl?: string | null;
  imageUrl?: string | null;
  sentAt: number;
  editedAt?: number;
  readCount: number;
  totalStudents: number;
}

export type ObservationAttendance = 'Present' | 'Absent' | 'Late' | 'Excused';
export type ObservationParticipation = 'Active' | 'Moderate' | 'Needs Encouragement' | 'Minimal / Withdrawn';
export type ObservationBehaviour = 'Excellent' | 'Cooperative' | 'Restless' | 'Inattentive' | 'Disruptive' | 'Aggressive' | 'Withdrawn';
export type ObservationAcademicProgress = 'Exceeding' | 'Meeting Expectations' | 'Approaching' | 'Needs Support';
export type ObservationIncident = 'None' | 'Tantrum' | 'Bullying' | 'Physical Conflict' | 'Property Damage' | 'Leaving Class' | 'Insubordination' | 'Safety / Injury' | 'Other';
export type ObservationIntervention = 'None' | 'Verbal Redirection' | 'Time-out / Calming Corner' | 'One-on-one Counseling' | 'Loss of Privilege' | 'Parent Contacted' | 'Referred to Headteacher';
export type ObservationParentEngagement = 'Not Required' | 'Note Sent Home' | 'Phone Call' | 'SMS / WhatsApp' | 'Meeting Scheduled';
export type ObservationFollowUp = 'No' | 'Yes' | 'Pending';
export type ObservationStatus = 'Open' | 'Reported' | 'Headteacher Reviewed' | 'In Progress' | 'Resolved' | 'Closed';
export type ObservationSeverity = 'Routine' | 'Low' | 'Medium' | 'High / Urgent';
export type RecognitionBadge = 'None' | 'Star of the Week' | 'Kindness Star' | 'Helper Star' | 'Most Improved' | 'Great Participation';

export interface LearnerObservationEntry {
  id?: string;
  schoolId?: string;
  schoolName?: string;
  teacherId: string;
  teacherName: string;
  teacherEmail: string;
  classId: string;
  className: string;
  date: string;               // YYYY-MM-DD
  term: string;               // e.g. "Term 1", "Term 2", "Term 3"
  academicYear: string;       // e.g. "2025/2026"
  
  // Class Roster
  studentId: string;          // Internal UID / profileId
  learnerId: string;          // Admission Number or Index (e.g. HDS-042)
  learnerName: string;
  gender: 'Male' | 'Female' | '';

  // Observation Metrics
  attendance: ObservationAttendance;
  participation: ObservationParticipation;
  behaviour: ObservationBehaviour;
  academicProgress: ObservationAcademicProgress;
  
  // Positive Behaviour & Recognition
  praisePoints?: number;
  recognitionBadge?: RecognitionBadge;
  learnerGoal?: string;
  goalStatus?: 'In Progress' | 'Achieved' | 'Needs Attention';

  // Incidents & Interventions
  incident: ObservationIncident;
  severity?: ObservationSeverity;
  incidentDetails?: string;
  incidentPersonsInvolved?: string;
  intervention: ObservationIntervention;
  interventionDueDate?: string;
  interventionOutcome?: 'Improved' | 'Pending Review' | 'Escalated' | 'Resolved' | '';
  parentEngagement: ObservationParentEngagement;
  parentContactLog?: string;
  
  // Follow-up & Admin Tracking
  teacherComment: string;
  followUp: ObservationFollowUp;
  status: ObservationStatus;
  
  // Headteacher Escalation & Two-Way Workflow
  headteacherNotified: boolean;
  headteacherRemarks?: string;
  headteacherDirective?: string;
  headteacherReviewedAt?: string;
  resolvedBy?: string;
  resolvedAt?: string;

  // Audit Trail & Accountability
  lastSavedBy?: string;
  lastSavedAt?: string;
  isConfidential?: boolean;

  createdAt: string;
  updatedAt?: string;
}

