
import { PredefinedTemplate, GradeLevel, Duration } from '../types';

export const PREDEFINED_TEMPLATES: PredefinedTemplate[] = [
  {
    id: 'nacca-sbc',
    name: 'SBC Framework (NaCCA)',
    category: 'General',
    description: 'The standard NaCCA Standards-Based 4-phase delivery cycle: Starter → New Learning → Activities/Application → Reflection. Designed for all GES primary subjects with Core Competency integration.',
    data: {
      subject: 'Any',
      grade: GradeLevel.G4,
      duration: Duration.MIN_60,
      standard: 'NaCCA GES Standard-Based Curriculum (SBC). Follow the approved 4-phase lesson delivery: Phase 1 (Starter – recall prior knowledge, 10 min), Phase 2 (New Learning – explicit instruction with TLMs, 20 min), Phase 3 (Activities/Application – hands-on practice, group work, 20 min), Phase 4 (Reflection – review learning, exit ticket, 10 min). Reference specific Content Standards (e.g., B4.x.x.x) and Indicators (e.g., B4.x.x.x.x). Include Core Competencies: Critical Thinking & Problem Solving (CP), Creativity & Innovation (CI), Communication & Collaboration (CC), Cultural Identity & Global Citizenship (CG), Personal Development & Leadership (PL), Digital Literacy (DL).',
      diffProfile: 'Mixed ability grouping with tiered support. Low ability: concrete manipulatives and guided practice with sentence starters. Medium ability: semi-guided practice with visual aids. High ability: open-ended extension tasks and peer tutoring roles. Address SEN learners with simplified instructions and one-on-one support. Use TLMs (Teaching and Learning Materials) appropriate to the Ghanaian classroom context.',
      assessmentFocus: 'Assessment for Learning (AfL): use oral questioning, think-pair-share, thumbs up/down for formative checks throughout all phases. Assessment as Learning (AaL): learner self-assessment using traffic-light cards. Assessment of Learning (AoL): evaluate using performance indicators and NaCCA exemplars/rubrics. Include at least one process-based and one product-based assessment task.'
    }
  },
  {
    id: 'nacca-science',
    name: 'Science (Inquiry-Based)',
    category: 'STEM',
    description: 'NaCCA Integrated/General Science framework using the 5E inquiry model (Engage, Explore, Explain, Elaborate, Evaluate) mapped to the SBC delivery phases.',
    data: {
      subject: 'Science',
      grade: GradeLevel.G4,
      duration: Duration.MIN_60,
      standard: 'NaCCA Integrated Science / General Science Curriculum. Map the 5E inquiry cycle to SBC phases: Engage (Starter – pose a driving question or demonstrate a phenomenon), Explore (New Learning – hands-on investigation using locally available materials), Explain (Activities – learners discuss findings, teacher clarifies misconceptions), Elaborate (Application – relate to real-life Ghanaian context), Evaluate (Reflection – assess understanding). Reference specific Science Content Standards (e.g., B4.1.1.1) and Indicators. Integrate Process Skills: observing, classifying, measuring, predicting, experimenting, communicating.',
      diffProfile: 'Diverse learner needs addressed through visual aids (charts, diagrams, realia from the local environment), tactile learning (specimens, models), and collaborative lab groups with assigned roles (materials manager, recorder, presenter). Support SEN learners with pre-teaching of key vocabulary and paired investigation partners. Use locally sourced materials from Ghanaian markets and environment as TLMs.',
      assessmentFocus: 'Observational checklist for scientific process skills during investigation phase. Learner science journals for recording hypotheses, observations, and conclusions. Oral questioning aligned to Bloom\'s taxonomy (recall → analysis → evaluation). Exit ticket: "What did you discover? What questions do you still have?" Performance indicator assessment using NaCCA exemplars.'
    }
  },
  {
    id: 'nacca-math',
    name: 'Mathematics Mastery (CPA)',
    category: 'STEM',
    description: 'Concrete-Pictorial-Abstract (CPA) progression for GES Mathematics, aligned with NaCCA strands: Number, Algebra, Geometry & Measurement, Data.',
    data: {
      subject: 'Mathematics',
      grade: GradeLevel.G3,
      duration: Duration.MIN_60,
      standard: 'NaCCA Mathematics Curriculum using Concrete-Pictorial-Abstract (CPA) approach. Structure: Phase 1 (Starter – mental math drill, number talk, or problem of the day, 10 min), Phase 2 (New Learning – introduce concept using concrete manipulatives, then represent pictorially, then move to abstract notation, 20 min), Phase 3 (Activities – guided and independent practice with differentiated worksheets, 20 min), Phase 4 (Reflection – learners explain strategies, error analysis, 10 min). Reference specific Math Content Standards (e.g., B3.1.2.1 – Number Operations) and Indicators. Emphasize mathematical reasoning and problem-solving strategies.',
      diffProfile: 'Low ability: extended use of concrete manipulatives (bottle caps, counters, abacus, pebbles, Dienes blocks), number lines, and place value charts with guided step-by-step worksheets. Medium ability: transition from pictorial representations to abstract with scaffolded examples. High ability: open-ended word problems, multi-step challenges, and mathematical reasoning tasks ("Explain why..."). Include mental math warm-ups differentiated by complexity level.',
      assessmentFocus: 'Formative: monitor CPA progression – can the learner move from concrete to abstract? Use mini-whiteboards for quick-check answers during instruction. Summative: problem-solving tasks requiring explanation of strategy (not just correct answer). Peer assessment: learners check each other\'s work using a marking guide. Include at least one real-world Ghanaian context word problem (e.g., market transactions, farming measurements).'
    }
  },
  {
    id: 'nacca-literacy',
    name: 'English Language Arts',
    category: 'Literacy',
    description: 'NaCCA English Language curriculum covering Oral Language, Reading, Grammar/Writing with the Gradual Release of Responsibility model (I Do, We Do, You Do).',
    data: {
      subject: 'English Language',
      grade: GradeLevel.G5,
      duration: Duration.MIN_45,
      standard: 'NaCCA English Language Curriculum. Apply Gradual Release of Responsibility: Phase 1 (Starter – vocabulary pre-teaching, picture walk, or read-aloud, 8 min), Phase 2 (New Learning / I Do – teacher models the skill: reading comprehension strategy, grammar rule, or writing technique, 12 min), Phase 3 (Activities / We Do & You Do – guided practice then independent application: shared reading, writing frames, grammar exercises, 18 min), Phase 4 (Reflection – sharing of work, peer feedback, self-correction, 7 min). Reference specific ELA Content Standards and Indicators. Cover Strands: Oral Language, Reading, Writing, Grammar & Usage, Literature.',
      diffProfile: 'Scaffolded writing frames and graphic organizers for struggling writers. Guided reading groups organized by reading level. Word wall with key vocabulary displayed in classroom. L1 (local language) bridging for ELL learners – allow code-switching during discussion. Sentence starters and cloze passages for SEN learners. High-ability: creative writing extensions, critical analysis questions, and literature circles.',
      assessmentFocus: 'Running records for reading fluency and accuracy assessment. Conferencing notes during guided reading/writing sessions. Oral presentation rubric for speaking and listening skills. Portfolio assessment of writing samples showing progression. Peer editing checklist for collaborative review. Exit slip: learners write one sentence using the target grammar structure or vocabulary word.'
    }
  },
  {
    id: 'nacca-owp',
    name: 'Our World & Our People',
    category: 'Humanities',
    description: 'NaCCA OWOP (Our World and Our People) integrated Social Studies framework focusing on Ghanaian citizenship, environment, culture, and governance.',
    data: {
      subject: 'Our World and Our People',
      grade: GradeLevel.G6,
      duration: Duration.MIN_60,
      standard: 'NaCCA Our World and Our People (OWOP) Curriculum. Strands include: All About Us, My Community, My Country Ghana, Our Beliefs & Values, My Global Community, and Our Natural Environment. Structure: Phase 1 (Starter – use storytelling, a local case study, or a picture discussion to activate prior knowledge, 10 min), Phase 2 (New Learning – present key concepts through discussion, video, or guest speaker, 15 min), Phase 3 (Activities – group research, role-play, debate, community mapping, or project work, 25 min), Phase 4 (Reflection – learners share perspectives, connect to personal experience, 10 min). Reference specific OWOP Content Standards and Indicators. Integrate values: respect, responsibility, honesty, national identity.',
      diffProfile: 'Case studies from local Ghanaian communities (e.g., chieftaincy, festivals, market systems, environmental challenges). Role-play and dramatization for kinesthetic learners. Picture discussion cards for visual learners. Group discussions with assigned roles (leader, scribe, presenter, timekeeper). SEN support: simplified reading passages with illustrations, buddy system for discussion activities. Community resource persons (elders, local leaders) invited where possible.',
      assessmentFocus: 'Reflective writing/journal on community values and personal connections. Group project assessment using collaborative work rubric. Debate or role-play observation checklist. Portfolio of learner reflections across the strand. Concept mapping to assess understanding of relationships between topics. Oral questioning using higher-order thinking: "What would happen if...?", "How does this affect our community?"'
    }
  },
  {
    id: 'nacca-ghanaian-lang',
    name: 'Ghanaian Language',
    category: 'Literacy',
    description: 'NaCCA Ghanaian Language curriculum for L1 instruction covering listening, speaking, reading, and writing in the local language.',
    data: {
      subject: 'Ghanaian Language',
      grade: GradeLevel.G4,
      duration: Duration.MIN_45,
      standard: 'NaCCA Ghanaian Language Curriculum. Strands: Oral Language (Listening & Speaking), Reading, Writing, and Grammar & Usage. Structure: Phase 1 (Starter – song, rhyme, or storytelling in the target Ghanaian language, 8 min), Phase 2 (New Learning – introduce new vocabulary, reading passage, or grammar structure using audio-lingual method and visual aids, 12 min), Phase 3 (Activities – paired conversations, reading aloud, dictation, or composition writing, 18 min), Phase 4 (Reflection – learners share sentences, read aloud, teacher feedback, 7 min). Reference specific Ghanaian Language Content Standards and Indicators. Support bilingual literacy development.',
      diffProfile: 'L1-dominant learners: extended oral practice before reading and writing tasks. L2-dominant (English) learners: use bilingual word cards and translation support. Visual vocabulary cards with illustrations for new words. Audio recordings of stories and passages for listening practice. SEN learners: simplified texts, tracing activities for writing, paired reading. High-ability: creative writing, poetry composition, and oral storytelling.',
      assessmentFocus: 'Oral fluency assessment through read-aloud and storytelling. Dictation for spelling and listening comprehension. Reading comprehension questions at literal and inferential levels. Writing portfolio showing progression in composition. Peer assessment: learners listen to each other\'s oral presentations and provide feedback. Cultural literacy: assess knowledge of proverbs, folktales, and cultural expressions.'
    }
  },
  {
    id: 'nacca-creative-arts',
    name: 'Creative Arts & Design',
    category: 'Humanities',
    description: 'NaCCA Creative Arts curriculum covering visual arts, performing arts (music, dance, drama), and design with Ghanaian cultural expression.',
    data: {
      subject: 'Creative Arts and Design',
      grade: GradeLevel.G5,
      duration: Duration.MIN_60,
      standard: 'NaCCA Creative Arts and Design Curriculum. Strands: Visual Arts (drawing, painting, weaving, pottery), Performing Arts (music, dance, drama), and Design (product design, textiles). Structure: Phase 1 (Starter – appreciation of artwork/performance, guided observation, or warm-up activity, 10 min), Phase 2 (New Learning – demonstrate technique, introduce cultural context, model process, 15 min), Phase 3 (Activities – hands-on creation, rehearsal, or design process using local materials, 25 min), Phase 4 (Reflection – display/perform, peer critique, self-reflection, 10 min). Reference specific Creative Arts Content Standards. Integrate Ghanaian cultural heritage: Adinkra symbols, Kente patterns, traditional music and dance forms.',
      diffProfile: 'Multiple entry points: learners choose medium or form of expression. Adapted tools for SEN learners (larger brushes, modified instruments, movement accommodations). Visual step-by-step guides for complex techniques. Collaborative projects with differentiated roles (designer, builder, presenter). Local materials emphasis: calabash, beads, clay, raffia, fabric, bamboo. High-ability: original composition, advanced techniques, mentoring peers.',
      assessmentFocus: 'Process portfolio documenting stages of creation (sketch → draft → final). Performance rubric for music, dance, and drama presentations. Peer critique using "Two Stars and a Wish" feedback format. Self-reflection journal: "What did I learn about Ghanaian art/culture?" Exhibition or showcase assessment with community audience. Product assessment rubric covering creativity, technique, cultural relevance, and craftsmanship.'
    }
  },
  {
    id: 'ell-support',
    name: 'ELL / ESL Support',
    category: 'Special Needs',
    description: 'Heavily scaffolded lesson structure for English Language Learners in the Ghanaian multilingual context, with L1 bridging and visual-heavy instruction.',
    data: {
      subject: 'English Language',
      grade: GradeLevel.G3,
      duration: Duration.MIN_45,
      standard: 'NaCCA English Language Development with ELL scaffolding. Apply sheltered instruction: Phase 1 (Starter – visual vocabulary introduction with picture cards, realia, and TPR (Total Physical Response), 10 min), Phase 2 (New Learning – teacher models with simplified language, heavy use of visuals, gestures, and demonstrations, 12 min), Phase 3 (Activities – structured oral practice: choral response, partner talk with sentence frames, guided writing with cloze passages, 18 min), Phase 4 (Reflection – learners demonstrate understanding through drawing, acting, or speaking with sentence starters, 5 min). Bridge L1 (Ghanaian language) to L2 (English) explicitly. Reference NaCCA ELA Content Standards with appropriate language level modifications.',
      diffProfile: 'Visual vocabulary wall updated daily with picture-word cards. L1 (local language) support: allow learners to discuss concepts in L1 before expressing in English. Sentence frames posted prominently: "I think ___ because ___", "First ___, then ___". Bilingual word cards (English + Ghanaian language). Simplified texts with illustrations and reduced sentence complexity. Paired/buddy system: ELL with stronger English speaker. TPR for action vocabulary. Audio support: teacher recordings of reading passages for home practice.',
      assessmentFocus: 'Oral language production: can the learner use the target vocabulary/structure in speech? Basic comprehension checks: picture-matching, sequencing, yes/no questions. Simplified writing assessment: cloze passages, copy-and-complete, dictation. Non-verbal demonstration of understanding (drawing, pointing, acting). Progress monitoring: track movement through language proficiency levels. Celebrate small wins to build learner confidence and motivation.'
    }
  }
];
