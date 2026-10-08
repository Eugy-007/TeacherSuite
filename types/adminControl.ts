export type FeatureAccessLevel = 'all' | 'pro_only' | 'school_only' | 'admin_only' | 'disabled';

export type FeatureCategory = 
  | 'ai_planning' 
  | 'assessment' 
  | 'content' 
  | 'student_portal' 
  | 'school_system' 
  | 'monetization' 
  | 'system';

export interface FeatureControl {
  id: string;
  name: string;
  description: string;
  category: FeatureCategory;
  accessLevel: FeatureAccessLevel;
  enabled: boolean;
  maintenanceMessage?: string;
  dailyQuotaFree?: number;     // -1 for unlimited
  dailyQuotaPro?: number;      // -1 for unlimited
  cooldownSeconds?: number;
}

export interface AppControlConfig {
  features: {
    // Planning & Curriculum
    lesson_planner: FeatureControl;
    exam_builder: FeatureControl;
    weekly_planner: FeatureControl;
    termly_scheme: FeatureControl;
    handwriting_ocr: FeatureControl;
    chalkboard_notes: FeatureControl;
    
    // Content & Studio
    quiz_generator: FeatureControl;
    flashcards_studio: FeatureControl;
    interactive_modules: FeatureControl;
    public_library: FeatureControl;
    active_assignments: FeatureControl;
    
    // Student Portal & Gamification
    student_portal_access: FeatureControl;
    live_quiz_arena: FeatureControl;
    student_store_economy: FeatureControl;
    student_leaderboard: FeatureControl;
    student_messaging: FeatureControl;
    
    // School & Administration
    headteacher_vetting: FeatureControl;
    timetable_sync: FeatureControl;
    class_analytics: FeatureControl;
  };

  ai_engine: {
    primary_model: string;
    fallback_model: string;
    temperature: number;
    max_output_tokens: number;
    master_system_prompt_a: string;
    master_system_prompt_b: string;
    ab_test_active: boolean;
    ab_test_split_ratio: number;
    enable_rag_search: boolean;
    enable_ai_image_generation: boolean;
    enable_diagram_rendering: boolean;
  };

  student_economy: {
    points_per_correct_answer: number;
    streak_multiplier_active: boolean;
    points_per_module_completion: number;
    avatar_shop_enabled: boolean;
    custom_titles_enabled: boolean;
    daily_quests_enabled: boolean;
    max_daily_points_cap: number;
  };

  monetization: {
    paywall_strict_mode: boolean;
    monthly_price_ghs: number;
    termly_price_ghs: number;
    annual_price_ghs: number;
    free_trial_days: number;
    enable_free_trial: boolean;
    grace_period_days: number;
    paystack_gateway_active: boolean;
    vouchers_active: boolean;
  };

  system_ops: {
    maintenance_mode: boolean;
    maintenance_title: string;
    maintenance_message: string;
    maintenance_eta: string;
    emergency_read_only_mode: boolean;
    admin_bypass_active: boolean;
    force_default_mascot: boolean;
  };

  lastUpdated: string;
  updatedBy: string;
}

export const DEFAULT_NACCA_MASTER_PROMPT = `You are the TeacherSuite SBC Lead Curriculum Specialist.
Your mission is to generate 100% NaCCA (National Council for Curriculum and Assessment) aligned, competency-based lesson plans, schemes of work, and assessment tools for Ghanaian educators.
Follow the Standard-Based Curriculum (SBC) framework strictly:
1. Ensure clear separation between Teacher Activities and Learner Activities.
2. Inculcate core competencies: Critical Thinking & Problem Solving (CP), Creativity & Innovation (CI), Communication & Collaboration (CC), Cultural Identity & Global Citizenship (CG), Personal Development & Leadership (PL), and Digital Literacy (DL).
3. Recommend locally available Teaching & Learning Materials (TLMs) common to Ghanaian classrooms.
4. Structure the lesson in 3 distinct phases: Phase 1 (Starter/Warm-up), Phase 2 (Main Activity), Phase 3 (Plenary/Reflection/Exit Ticket).`;

export const DEFAULT_APP_CONTROL_CONFIG: AppControlConfig = {
  features: {
    lesson_planner: {
      id: 'lesson_planner',
      name: 'AI Lesson Planner',
      description: 'NaCCA 3-Phase Standard Lesson Plan generator with differentiated learning & TLMs',
      category: 'ai_planning',
      accessLevel: 'all',
      enabled: true,
      dailyQuotaFree: 3,
      dailyQuotaPro: -1,
      cooldownSeconds: 3,
      maintenanceMessage: 'AI Lesson Planner is briefly updating curriculum benchmarks.'
    },
    exam_builder: {
      id: 'exam_builder',
      name: 'Exam & Mock Builder',
      description: 'Section A & B exam creator with procedural science diagrams and marking guides',
      category: 'assessment',
      accessLevel: 'all',
      enabled: true,
      dailyQuotaFree: 2,
      dailyQuotaPro: -1,
      cooldownSeconds: 5,
      maintenanceMessage: 'Exam & Mock Builder is undergoing scheduled system optimization.'
    },
    weekly_planner: {
      id: 'weekly_planner',
      name: 'Weekly Planner',
      description: '5-Day full weekly timetable lesson generator and calendar mapping',
      category: 'ai_planning',
      accessLevel: 'all',
      enabled: true,
      dailyQuotaFree: 1,
      dailyQuotaPro: -1,
      cooldownSeconds: 5,
      maintenanceMessage: 'Weekly Planner is temporarily undergoing maintenance.'
    },
    termly_scheme: {
      id: 'termly_scheme',
      name: 'NaCCA Scheme of Work',
      description: '12-Week GES termly pacing generator with strand and sub-strand standards',
      category: 'ai_planning',
      accessLevel: 'all',
      enabled: true,
      dailyQuotaFree: 1,
      dailyQuotaPro: -1,
      cooldownSeconds: 5,
      maintenanceMessage: 'Scheme of Work generator is undergoing curriculum updates.'
    },
    handwriting_ocr: {
      id: 'handwriting_ocr',
      name: 'Handwriting Scan & OCR',
      description: 'Vision AI camera capture to digitize handwritten lesson notes',
      category: 'ai_planning',
      accessLevel: 'all',
      enabled: true,
      dailyQuotaFree: 2,
      dailyQuotaPro: -1,
      cooldownSeconds: 5,
      maintenanceMessage: 'OCR Vision Engine is temporarily upgrading.'
    },
    chalkboard_notes: {
      id: 'chalkboard_notes',
      name: 'Chalkboard Notes Studio',
      description: 'Structured board summaries, definitions, worked examples and exercise generator',
      category: 'content',
      accessLevel: 'all',
      enabled: true,
      dailyQuotaFree: 5,
      dailyQuotaPro: -1,
      cooldownSeconds: 3,
      maintenanceMessage: 'Chalkboard Notes is momentarily unavailable.'
    },
    quiz_generator: {
      id: 'quiz_generator',
      name: 'Quiz & Question Generator',
      description: 'Multiple choice questions, explanations and difficulty presets',
      category: 'assessment',
      accessLevel: 'all',
      enabled: true,
      dailyQuotaFree: 5,
      dailyQuotaPro: -1,
      cooldownSeconds: 3,
      maintenanceMessage: 'Quiz generator is undergoing maintenance.'
    },
    flashcards_studio: {
      id: 'flashcards_studio',
      name: 'Flashcards Studio',
      description: 'Interactive 3D animated flip flashcards deck creator and reviewer',
      category: 'content',
      accessLevel: 'all',
      enabled: true,
      dailyQuotaFree: 5,
      dailyQuotaPro: -1,
      cooldownSeconds: 3,
      maintenanceMessage: 'Flashcards Studio is temporarily paused.'
    },
    interactive_modules: {
      id: 'interactive_modules',
      name: 'Interactive Modules Builder',
      description: 'Multi-slide lessons with YouTube embeds, mini-quizzes, and progress tracking',
      category: 'content',
      accessLevel: 'all',
      enabled: true,
      dailyQuotaFree: 3,
      dailyQuotaPro: -1,
      cooldownSeconds: 3,
      maintenanceMessage: 'Interactive Modules are currently undergoing maintenance.'
    },
    public_library: {
      id: 'public_library',
      name: 'Public Curriculum Library',
      description: 'Community lesson sharing, templates discovery and resource downloads',
      category: 'content',
      accessLevel: 'all',
      enabled: true,
      dailyQuotaFree: -1,
      dailyQuotaPro: -1,
      cooldownSeconds: 0,
      maintenanceMessage: 'Public Library is undergoing index re-structuring.'
    },
    active_assignments: {
      id: 'active_assignments',
      name: 'Active Homework & Assignments',
      description: 'Live assignment management, due date tracking, retake permissions',
      category: 'assessment',
      accessLevel: 'all',
      enabled: true,
      dailyQuotaFree: -1,
      dailyQuotaPro: -1,
      cooldownSeconds: 0,
      maintenanceMessage: 'Assignment dashboard is updating.'
    },
    student_portal_access: {
      id: 'student_portal_access',
      name: 'Student Portal & PIN Login',
      description: 'Student learning dashboard, homework access, and module completions',
      category: 'student_portal',
      accessLevel: 'all',
      enabled: true,
      dailyQuotaFree: -1,
      dailyQuotaPro: -1,
      cooldownSeconds: 0,
      maintenanceMessage: 'Student Portal is undergoing scheduled maintenance. Please check back shortly.'
    },
    live_quiz_arena: {
      id: 'live_quiz_arena',
      name: 'Live Multiplayer Quiz Arena',
      description: 'Real-time teacher-hosted classroom quiz games with leaderboards & emoji reactions',
      category: 'student_portal',
      accessLevel: 'all',
      enabled: true,
      dailyQuotaFree: -1,
      dailyQuotaPro: -1,
      cooldownSeconds: 0,
      maintenanceMessage: 'Live Arena server is currently undergoing upgrades.'
    },
    student_store_economy: {
      id: 'student_store_economy',
      name: 'Student Avatar Shop & Points Economy',
      description: 'Gamification reward point balances, store unlocks for custom avatars & titles',
      category: 'student_portal',
      accessLevel: 'all',
      enabled: true,
      dailyQuotaFree: -1,
      dailyQuotaPro: -1,
      cooldownSeconds: 0,
      maintenanceMessage: 'Student Shop is restocking avatars.'
    },
    student_leaderboard: {
      id: 'student_leaderboard',
      name: 'Class Leaderboards & Streaks',
      description: 'Public rankings, activity streaks, and achievement badges',
      category: 'student_portal',
      accessLevel: 'all',
      enabled: true,
      dailyQuotaFree: -1,
      dailyQuotaPro: -1,
      cooldownSeconds: 0,
      maintenanceMessage: 'Leaderboard is calculating weekly standings.'
    },
    student_messaging: {
      id: 'student_messaging',
      name: 'Class Messaging & Direct Chat',
      description: 'Teacher to student 1-on-1 and broadcast messages with media attachments',
      category: 'student_portal',
      accessLevel: 'all',
      enabled: true,
      dailyQuotaFree: -1,
      dailyQuotaPro: -1,
      cooldownSeconds: 0,
      maintenanceMessage: 'Messaging service is momentarily offline.'
    },
    headteacher_vetting: {
      id: 'headteacher_vetting',
      name: 'Headteacher Vetting & Pacing Radar',
      description: 'B2B School license lesson plan vetting, approval workflow, and curriculum tracking',
      category: 'school_system',
      accessLevel: 'school_only',
      enabled: true,
      dailyQuotaFree: -1,
      dailyQuotaPro: -1,
      cooldownSeconds: 0,
      maintenanceMessage: 'Headteacher Portal is undergoing sync updates.'
    },
    timetable_sync: {
      id: 'timetable_sync',
      name: 'Weekly Timetable Setup',
      description: 'Period scheduling, subject allocations, and lesson slot linking',
      category: 'school_system',
      accessLevel: 'all',
      enabled: true,
      dailyQuotaFree: -1,
      dailyQuotaPro: -1,
      cooldownSeconds: 0,
      maintenanceMessage: 'Timetable module is updating.'
    },
    class_analytics: {
      id: 'class_analytics',
      name: 'Class Analytics & Performance Radar',
      description: 'Student subject mastery, quiz score distribution, struggle areas breakdown',
      category: 'school_system',
      accessLevel: 'all',
      enabled: true,
      dailyQuotaFree: -1,
      dailyQuotaPro: -1,
      cooldownSeconds: 0,
      maintenanceMessage: 'Analytics engine is reprocessing datasets.'
    }
  },
  ai_engine: {
    primary_model: 'gemini-2.5-flash',
    fallback_model: 'gemini-1.5-pro',
    temperature: 0.7,
    max_output_tokens: 8192,
    master_system_prompt_a: DEFAULT_NACCA_MASTER_PROMPT,
    master_system_prompt_b: DEFAULT_NACCA_MASTER_PROMPT,
    ab_test_active: false,
    ab_test_split_ratio: 0.5,
    enable_rag_search: true,
    enable_ai_image_generation: true,
    enable_diagram_rendering: true
  },
  student_economy: {
    points_per_correct_answer: 50,
    streak_multiplier_active: true,
    points_per_module_completion: 200,
    avatar_shop_enabled: true,
    custom_titles_enabled: true,
    daily_quests_enabled: true,
    max_daily_points_cap: 5000
  },
  monetization: {
    paywall_strict_mode: true,
    monthly_price_ghs: 15,
    termly_price_ghs: 45,
    annual_price_ghs: 120,
    free_trial_days: 3,
    enable_free_trial: true,
    grace_period_days: 2,
    paystack_gateway_active: true,
    vouchers_active: true
  },
  system_ops: {
    maintenance_mode: false,
    maintenance_title: 'System Maintenance in Progress',
    maintenance_message: 'TeacherSuite is currently receiving scheduled curriculum and infrastructure updates. We will be back shortly.',
    maintenance_eta: '',
    emergency_read_only_mode: false,
    admin_bypass_active: true,
    force_default_mascot: false
  },
  lastUpdated: new Date().toISOString(),
  updatedBy: 'system'
};
