/**
 * Official NaCCA / GES Standards-Based Curriculum (SBC & CCP) Alignment Engine
 * Provides intelligent strand, sub-strand, content standard, and indicator matching
 * across Ghana primary and junior high school core curriculum subjects.
 */

export interface CurriculumMatchResult {
  strand: string;
  subStrand: string;
  contentStandard: string;
  indicator: string;
  matched: boolean;
}

export const OFFICIAL_GES_CLASSES = [
  'KG 1',
  'KG 2',
  'Basic 1',
  'Basic 2',
  'Basic 3',
  'Basic 4',
  'Basic 5',
  'Basic 6',
  'Basic 7 (JHS 1)',
  'Basic 8 (JHS 2)',
  'Basic 9 (JHS 3)',
  'SHS 1',
  'SHS 2',
  'SHS 3'
];

/**
 * Standardizes any variant of class naming into official GES terminology:
 * e.g., "4th Grade", "Grade 4", "Class 4", "Basic 4 (Class 4)" -> "Basic 4"
 */
export const normalizeGESClassName = (grade: string = ''): string => {
  if (!grade) return 'Basic 4';
  const clean = grade.trim();
  if (/^kg\s*1/i.test(clean) || /kindergarten\s*1/i.test(clean)) return 'KG 1';
  if (/^kg\s*2/i.test(clean) || /kindergarten\s*2/i.test(clean) || /^kg$/i.test(clean)) return 'KG 2';
  if (/^(1st\s*grade|grade\s*1|class\s*1|primary\s*1|basic\s*1(\b|\s*\())/i.test(clean)) return 'Basic 1';
  if (/^(2nd\s*grade|grade\s*2|class\s*2|primary\s*2|basic\s*2(\b|\s*\())/i.test(clean)) return 'Basic 2';
  if (/^(3rd\s*grade|grade\s*3|class\s*3|primary\s*3|basic\s*3(\b|\s*\())/i.test(clean)) return 'Basic 3';
  if (/^(4th\s*grade|grade\s*4|class\s*4|primary\s*4|basic\s*4(\b|\s*\())/i.test(clean)) return 'Basic 4';
  if (/^(5th\s*grade|grade\s*5|class\s*5|primary\s*5|basic\s*5(\b|\s*\())/i.test(clean)) return 'Basic 5';
  if (/^(6th\s*grade|grade\s*6|class\s*6|primary\s*6|basic\s*6(\b|\s*\())/i.test(clean)) return 'Basic 6';
  if (/^(7th\s*grade|grade\s*7|jhs\s*1|basic\s*7(\b|\s*\())/i.test(clean)) return 'Basic 7 (JHS 1)';
  if (/^(8th\s*grade|grade\s*8|jhs\s*2|basic\s*8(\b|\s*\())/i.test(clean)) return 'Basic 8 (JHS 2)';
  if (/^(9th\s*grade|grade\s*9|jhs\s*3|basic\s*9(\b|\s*\())/i.test(clean)) return 'Basic 9 (JHS 3)';
  if (/^(10th\s*grade|grade\s*10|shs\s*1)/i.test(clean)) return 'SHS 1';
  if (/^(11th\s*grade|grade\s*11|shs\s*2)/i.test(clean)) return 'SHS 2';
  if (/^(12th\s*grade|grade\s*12|shs\s*3)/i.test(clean)) return 'SHS 3';
  return clean;
};

/**
 * Intelligent topic analysis to detect if the entered topic belongs to another subject
 */
export const detectProbableSubject = (topic: string): string | null => {
  if (!topic || topic.trim().length < 3) return null;
  const t = topic.toLowerCase();

  // Mathematics
  if (
    /\b(fraction|fractions|decimal|decimals|algebra|geometry|addition|subtraction|multiplication|division|multiples|factors|integers|percentage|ratio|proportion|perimeter|area|volume|triangle|circle|polygon|angles|coordinates|statistics|probability|even numbers|odd numbers|prime numbers|number operations|matrices|sets)\b/i.test(t)
  ) {
    return 'Mathematics';
  }

  // Science / Integrated Science
  if (
    /\b(photosynthesis|living things|non-living|cell|cells|organism|ecosystem|habitat|matter|states of matter|magnetism|gravity|electricity|energy|heat|light|sound|water cycle|respiration|digestion|skeleton|plants|animals|force|motion|pollution|acid|base|elements|atoms|molecules|reproductive system)\b/i.test(t)
  ) {
    return 'Science';
  }

  // Computing / ICT
  if (
    /\b(computer|hardware|software|keyboard|mouse|monitor|cpu|internet|email|algorithm|programming|coding|scratch|spreadsheet|excel|word processing|powerpoint|cybersecurity|network|digital|operating system|input device|output device)\b/i.test(t)
  ) {
    return 'Computing';
  }

  // English Language
  if (
    /\b(noun|nouns|verb|verbs|adjective|adverbs|pronoun|preposition|conjunction|tense|tenses|punctuation|phonics|rhyme|comprehension|summary|composition|letter writing|essay|dialogue|direct speech|reported speech|antonyms|synonyms)\b/i.test(t)
  ) {
    return 'English Language';
  }

  // Social Studies / History / OWOP
  if (
    /\b(constitution|1992 constitution|citizenship|democracy|government|parliament|judiciary|executive|independence|colonization|kwame nkrumah|ashanti kingdom|slave trade|culture|chieftaincy|migration|geography|map reading|rivers of ghana|mining|cocoa)\b/i.test(t)
  ) {
    return 'Social Studies';
  }

  // Religious and Moral Education (RME)
  if (
    /\b(god|creation|allah|prayer|christianity|islam|traditional religion|commandments|moral|morals|values|decency|worship|prophet|jesus|muhammad|parables|forgiveness|honesty|respect)\b/i.test(t)
  ) {
    return 'Religious and Moral Education (RME)';
  }

  // Creative Arts and Design
  if (
    /\b(drawing|painting|shading|weaving|pottery|colour wheel|carving|printmaking|sculpture|calligraphy|music|melody|rhythm|clef|dance|drama|costume|performing arts|visual arts)\b/i.test(t)
  ) {
    return 'Creative Arts and Design';
  }

  return null;
};

interface NaCCADatabaseEntry {
  keywords: string[];
  strand: string;
  subStrand: string;
  codePrefix: string;
  contentStandard: string;
  indicator: string;
}

const NACCA_CURRICULUM_DATABASE: Record<string, NaCCADatabaseEntry[]> = {
  Science: [
    {
      keywords: ['living', 'non-living', 'plants', 'animals', 'classification', 'organisms', 'features'],
      strand: 'Strand 1: Diversity of Matter',
      subStrand: 'Sub-strand 1: Living and Non-Living Things',
      codePrefix: '1.1.1',
      contentStandard: 'Demonstrate understanding of the physical features and characteristics of living and non-living things',
      indicator: 'Group materials and organisms into living and non-living things based on observable characteristics'
    },
    {
      keywords: ['matter', 'solid', 'liquid', 'gas', 'states of matter', 'materials', 'properties'],
      strand: 'Strand 1: Diversity of Matter',
      subStrand: 'Sub-strand 2: Materials and States of Matter',
      codePrefix: '1.2.1',
      contentStandard: 'Recognise that materials have different properties and exist in different states of matter',
      indicator: 'Demonstrate that matter occupies space, has mass, and undergoes reversible and irreversible changes'
    },
    {
      keywords: ['water cycle', 'weather', 'rain', 'evaporation', 'condensation', 'atmosphere', 'seasons'],
      strand: 'Strand 2: Cycles',
      subStrand: 'Sub-strand 1: Earth Science and Weather',
      codePrefix: '2.1.1',
      contentStandard: 'Demonstrate understanding of natural cycles including the water cycle and weather patterns',
      indicator: 'Explain how the processes of evaporation, condensation, and precipitation form the water cycle'
    },
    {
      keywords: ['life cycle', 'reproduction', 'germination', 'metamorphosis', 'flowering'],
      strand: 'Strand 2: Cycles',
      subStrand: 'Sub-strand 2: Life Cycles of Organisms',
      codePrefix: '2.2.1',
      contentStandard: 'Demonstrate understanding of the life cycles of plants and animals',
      indicator: 'Observe and document the stages of growth from seed germination to mature flowering plants'
    },
    {
      keywords: ['body', 'skeleton', 'digestive', 'circulatory', 'respiratory', 'sense organs', 'teeth'],
      strand: 'Strand 3: Systems',
      subStrand: 'Sub-strand 1: The Human Body Systems',
      codePrefix: '3.1.1',
      contentStandard: 'Demonstrate understanding of human body organs and body systems',
      indicator: 'Identify major internal organs and explain their basic physiological functions'
    },
    {
      keywords: ['solar system', 'planets', 'sun', 'moon', 'earth', 'stars', 'space'],
      strand: 'Strand 3: Systems',
      subStrand: 'Sub-strand 2: The Solar System',
      codePrefix: '3.2.1',
      contentStandard: 'Demonstrate understanding of the solar system and planetary movements',
      indicator: 'Describe the position and movement of planets in orbit around the Sun'
    },
    {
      keywords: ['energy', 'heat', 'light', 'sound', 'sources of energy', 'renewable', 'solar'],
      strand: 'Strand 4: Forces and Energy',
      subStrand: 'Sub-strand 1: Sources and Forms of Energy',
      codePrefix: '4.1.1',
      contentStandard: 'Demonstrate understanding of energy forms, energy conservation, and transformation',
      indicator: 'Identify renewable and non-renewable energy sources and demonstrate energy transformations'
    },
    {
      keywords: ['force', 'forces', 'friction', 'magnet', 'magnetism', 'gravity', 'motion'],
      strand: 'Strand 4: Forces and Energy',
      subStrand: 'Sub-strand 2: Forces and Movement',
      codePrefix: '4.2.1',
      contentStandard: 'Demonstrate understanding of magnetic, gravitational, and frictional forces',
      indicator: 'Investigate the attraction and repulsion of magnets and explore effects of friction'
    },
    {
      keywords: ['pollution', 'environment', 'hygiene', 'waste', 'recycling', 'climate', 'disease', 'sanitation'],
      strand: 'Strand 5: Humans and the Environment',
      subStrand: 'Sub-strand 1: Personal Hygiene and Environmental Care',
      codePrefix: '5.1.1',
      contentStandard: 'Demonstrate understanding of the interaction between human activities and environmental preservation',
      indicator: 'Analyze effects of human activities on water bodies, air quality, and soil conservation'
    }
  ],

  Mathematics: [
    {
      keywords: ['counting', 'place value', 'whole numbers', 'integers', 'order', 'even', 'odd', 'prime'],
      strand: 'Strand 1: Number',
      subStrand: 'Sub-strand 1: Number and Place Value',
      codePrefix: '1.1.1',
      contentStandard: 'Demonstrate understanding of quantity, place value, and representations of whole numbers',
      indicator: 'Read, write, count, and partition numbers up to 10,000 using standard place value notation'
    },
    {
      keywords: ['fraction', 'fractions', 'decimal', 'decimals', 'percentage', 'percentages', 'half', 'quarter'],
      strand: 'Strand 1: Number',
      subStrand: 'Sub-strand 2: Fractions and Decimals',
      codePrefix: '1.2.1',
      contentStandard: 'Develop conceptual understanding of fractions as equal shares and decimals',
      indicator: 'Identify, model, compare, and generate equivalent fractions and decimal representations'
    },
    {
      keywords: ['addition', 'subtraction', 'multiplication', 'division', 'word problem', 'operations'],
      strand: 'Strand 1: Number',
      subStrand: 'Sub-strand 3: Number Operations',
      codePrefix: '1.3.1',
      contentStandard: 'Demonstrate mastery of basic arithmetic operations and mental mathematics strategies',
      indicator: 'Solve multi-digit addition, subtraction, multiplication, and division problems with real-world contexts'
    },
    {
      keywords: ['pattern', 'patterns', 'algebra', 'relationship', 'variable', 'equation'],
      strand: 'Strand 2: Algebra',
      subStrand: 'Sub-strand 1: Patterns and Relationships',
      codePrefix: '2.1.1',
      contentStandard: 'Demonstrate ability to identify, extend, and describe geometric and numerical patterns',
      indicator: 'Determine missing terms in numerical sequences and write algebraic rules for repeating patterns'
    },
    {
      keywords: ['shape', 'shapes', '2d', '3d', 'triangle', 'rectangle', 'circle', 'angle', 'angles', 'symmetry'],
      strand: 'Strand 3: Geometry and Measurement',
      subStrand: 'Sub-strand 1: 2D and 3D Shapes',
      codePrefix: '3.1.1',
      contentStandard: 'Analyze the properties of two-dimensional and three-dimensional geometric figures',
      indicator: 'Classify polygons and polyhedra based on their sides, vertices, angles, and lines of symmetry'
    },
    {
      keywords: ['length', 'mass', 'capacity', 'perimeter', 'area', 'volume', 'time', 'money', 'measurement'],
      strand: 'Strand 3: Geometry and Measurement',
      subStrand: 'Sub-strand 2: Measurement',
      codePrefix: '3.2.1',
      contentStandard: 'Demonstrate understanding of standard units for measuring length, area, mass, and time',
      indicator: 'Estimate, measure, calculate, and solve word problems involving perimeter, area, and money'
    },
    {
      keywords: ['data', 'graph', 'chart', 'tally', 'bar graph', 'pictograph', 'statistics', 'probability'],
      strand: 'Strand 4: Data',
      subStrand: 'Sub-strand 1: Data Collection and Representation',
      codePrefix: '4.1.1',
      contentStandard: 'Demonstrate ability to collect, organise, display, and interpret discrete data',
      indicator: 'Construct and interpret frequency tables, pictographs, and bar charts to draw logical conclusions'
    }
  ],

  'English Language': [
    {
      keywords: ['listening', 'speaking', 'conversation', 'oral', 'dialogue', 'storytelling', 'pronunciation'],
      strand: 'Strand 1: Oral Language',
      subStrand: 'Sub-strand 1: Conversation and Oral Expression',
      codePrefix: '1.1.1',
      contentStandard: 'Demonstrate active listening comprehension and articulate speech in social dialogues',
      indicator: 'Express thoughts, opinions, and experiences clearly with correct tone, stress, and pronunciation'
    },
    {
      keywords: ['reading', 'phonics', 'comprehension', 'vocabulary', 'words', 'fluency', 'passage'],
      strand: 'Strand 2: Reading',
      subStrand: 'Sub-strand 1: Reading Comprehension and Vocabulary',
      codePrefix: '2.1.1',
      contentStandard: 'Demonstrate fluency, decoding accuracy, and deep comprehension of age-appropriate texts',
      indicator: 'Read narrative and expository texts fluently, locate key details, and infer authorial intent'
    },
    {
      keywords: ['grammar', 'noun', 'nouns', 'verb', 'verbs', 'adjective', 'tense', 'punctuation', 'sentence'],
      strand: 'Strand 3: Grammar',
      subStrand: 'Sub-strand 1: Grammatical Structures and Usage',
      codePrefix: '3.1.1',
      contentStandard: 'Apply conventions of standard English grammar and syntax in spoken and written contexts',
      indicator: 'Identify and correctly use parts of speech, correct verb tenses, and sentence punctuation'
    },
    {
      keywords: ['writing', 'composition', 'letter', 'essay', 'paragraph', 'creative writing', 'penmanship'],
      strand: 'Strand 4: Writing',
      subStrand: 'Sub-strand 1: Composition and Written Expression',
      codePrefix: '4.1.1',
      contentStandard: 'Plan, draft, revise, and publish coherent paragraphs, descriptive essays, and letters',
      indicator: 'Organise ideas sequentially with topic sentences, supporting details, and proper paragraphing'
    }
  ],

  Computing: [
    {
      keywords: ['computer', 'hardware', 'software', 'parts', 'keyboard', 'mouse', 'monitor', 'cpu', 'input', 'output'],
      strand: 'Strand 1: Introduction to Computing',
      subStrand: 'Sub-strand 1: Components of Computers',
      codePrefix: '1.1.1',
      contentStandard: 'Demonstrate understanding of basic computing hardware, peripheral devices, and system software',
      indicator: 'Identify and operate input, output, processing, and storage components of a computer workstation'
    },
    {
      keywords: ['word processing', 'typing', 'text', 'document', 'formatting', 'font', 'presentation', 'slides'],
      strand: 'Strand 2: Productivity Applications',
      subStrand: 'Sub-strand 1: Word Processing & Document Design',
      codePrefix: '2.1.1',
      contentStandard: 'Use word processing tools to compose, format, edit, and save digital documents',
      indicator: 'Create formatted documents using headings, alignment, text styles, and document tables'
    },
    {
      keywords: ['internet', 'web', 'browser', 'email', 'online', 'cyber', 'safety', 'digital'],
      strand: 'Strand 3: Communication Networks',
      subStrand: 'Sub-strand 1: Internet & Digital Ethics',
      codePrefix: '3.1.1',
      contentStandard: 'Understand the concept of computer networks, the Internet, and responsible digital citizenship',
      indicator: 'Navigate web pages using search engines and practice essential cybersecurity and password privacy'
    },
    {
      keywords: ['programming', 'coding', 'algorithm', 'scratch', 'block coding', 'flowchart', 'sequence'],
      strand: 'Strand 4: Computational Thinking',
      subStrand: 'Sub-strand 1: Algorithms and Visual Programming',
      codePrefix: '4.1.1',
      contentStandard: 'Develop algorithmic thinking and create sequential logic scripts using visual coding blocks',
      indicator: 'Design step-by-step algorithms and execute sprite animations using Scratch programming blocks'
    }
  ],

  'Social Studies': [
    {
      keywords: ['environment', 'sanitation', 'resources', 'water', 'forest', 'land', 'community'],
      strand: 'Strand 1: Environment',
      subStrand: 'Sub-strand 1: Environmental Management & Community Care',
      codePrefix: '1.1.1',
      contentStandard: 'Demonstrate understanding of the local environment and sustainable resource conservation',
      indicator: 'Examine environmental degradation issues and formulate community-driven preservation strategies'
    },
    {
      keywords: ['constitution', '1992 constitution', 'governance', 'democracy', 'rights', 'responsibilities', 'laws', 'citizenship'],
      strand: 'Strand 2: Governance, Politics & Stability',
      subStrand: 'Sub-strand 1: The 1992 Constitution & Civic Duties',
      codePrefix: '2.1.1',
      contentStandard: 'Demonstrate understanding of the 1992 Constitution, democratic governance, and civic rights',
      indicator: 'Analyze fundamental human rights, state institutions, and civic responsibilities of Ghanaian citizens'
    },
    {
      keywords: ['culture', 'identity', 'tradition', 'chieftaincy', 'festivals', 'values', 'customs'],
      strand: 'Strand 3: Socio-Economic Development',
      subStrand: 'Sub-strand 1: Ghanaian Culture and National Identity',
      codePrefix: '3.1.1',
      contentStandard: 'Appreciate the rich cultural heritage, ethnic diversity, and unifying national identity of Ghana',
      indicator: 'Investigate traditional rites, traditional governance, and the socio-economic roles of festivals'
    }
  ],

  'Religious and Moral Education (RME)': [
    {
      keywords: ['god', 'creation', 'nature', 'environment', 'allah', 'supreme being', 'attributes'],
      strand: 'Strand 1: God, His Creation and Attributes',
      subStrand: 'Sub-strand 1: The Creation of Humankind and Nature',
      codePrefix: '1.1.1',
      contentStandard: 'Demonstrate understanding of God as Creator and the sacredness of human life and nature',
      indicator: 'Discuss the accounts of creation across the major Ghanaian religions and state reasons to protect nature'
    },
    {
      keywords: ['worship', 'prayer', 'festivals', 'sacred', 'mosque', 'church', 'shrine', 'rituals'],
      strand: 'Strand 2: Religious Practices and Worship',
      subStrand: 'Sub-strand 1: Modes of Worship and Festivals',
      codePrefix: '2.1.1',
      contentStandard: 'Appreciate the importance of prayer, worship, and major religious celebrations in Ghana',
      indicator: 'Compare worship forms in Christianity, Islam, and African Traditional Religion'
    },
    {
      keywords: ['moral', 'morals', 'manners', 'honesty', 'respect', 'decency', 'discipline', 'values'],
      strand: 'Strand 3: Moral Teachings and Ethics',
      subStrand: 'Sub-strand 1: Virtues and Good Moral Behavior',
      codePrefix: '3.1.1',
      contentStandard: 'Demonstrate commitment to ethical values, honesty, respect, and responsible citizenship',
      indicator: 'Examine moral lessons from religious leaders and demonstrate respect for elders and peers'
    }
  ],

  'Creative Arts and Design': [
    {
      keywords: ['drawing', 'painting', 'shading', 'weaving', 'modelling', 'sculpture', 'colour', 'printmaking'],
      strand: 'Strand 1: Visual Arts',
      subStrand: 'Sub-strand 1: Drawing, Painting and Craftsmanship',
      codePrefix: '1.1.1',
      contentStandard: 'Demonstrate creative expression and mastery of visual art media, tools, and local materials',
      indicator: 'Produce original two-dimensional and three-dimensional artistic artifacts expressing cultural themes'
    },
    {
      keywords: ['music', 'dance', 'drama', 'theatre', 'singing', 'melody', 'rhythm', 'acting', 'performance'],
      strand: 'Strand 2: Performing Arts',
      subStrand: 'Sub-strand 1: Music, Dance and Dramatic Expression',
      codePrefix: '2.1.1',
      contentStandard: 'Demonstrate performance skills in indigenous and contemporary Ghanaian music, dance, and drama',
      indicator: 'Compose rhythmic beats, perform traditional choreographies, and stage short thematic plays'
    }
  ]
};

/**
 * Intelligent NaCCA Curriculum Matching Algorithm
 */
export const matchCurriculumAlignment = (
  topic: string,
  subject: string,
  grade: string
): CurriculumMatchResult => {
  const normGrade = normalizeGESClassName(grade);
  let gradeCode = 'B4';
  const numMatch = normGrade.match(/\d+/);
  if (numMatch) {
    gradeCode = `B${numMatch[0]}`;
  } else if (/kg\s*1/i.test(normGrade)) {
    gradeCode = 'KG1';
  } else if (/kg\s*2/i.test(normGrade)) {
    gradeCode = 'KG2';
  }

  // Normalize subject lookup key
  let dbSubjectKey = 'Science';
  const sLower = (subject || '').toLowerCase();
  if (sLower.includes('math')) dbSubjectKey = 'Mathematics';
  else if (sLower.includes('sci')) dbSubjectKey = 'Science';
  else if (sLower.includes('eng') || sLower.includes('lit')) dbSubjectKey = 'English Language';
  else if (sLower.includes('comp') || sLower.includes('ict')) dbSubjectKey = 'Computing';
  else if (sLower.includes('soc') || sLower.includes('hist') || sLower.includes('world') || sLower.includes('owop')) dbSubjectKey = 'Social Studies';
  else if (sLower.includes('rme') || sLower.includes('relig') || sLower.includes('moral')) dbSubjectKey = 'Religious and Moral Education (RME)';
  else if (sLower.includes('art') || sLower.includes('design') || sLower.includes('creat')) dbSubjectKey = 'Creative Arts and Design';

  const subjectEntries = NACCA_CURRICULUM_DATABASE[dbSubjectKey] || NACCA_CURRICULUM_DATABASE['Science'];

  if (!topic || topic.trim().length === 0) {
    const def = subjectEntries[0];
    return {
      strand: def.strand,
      subStrand: def.subStrand,
      contentStandard: `${gradeCode}.${def.codePrefix}: ${def.contentStandard}`,
      indicator: `${gradeCode}.${def.codePrefix}.1: ${def.indicator}`,
      matched: false
    };
  }

  const topicTokens = topic.toLowerCase().split(/[\s,–—\-+/]+/);

  let bestMatch: NaCCADatabaseEntry = subjectEntries[0];
  let highestScore = 0;

  for (const entry of subjectEntries) {
    let score = 0;
    for (const kw of entry.keywords) {
      if (topic.toLowerCase().includes(kw)) {
        score += 3;
      }
      for (const token of topicTokens) {
        if (token.length > 2 && kw.includes(token)) {
          score += 1;
        }
      }
    }
    if (score > highestScore) {
      highestScore = score;
      bestMatch = entry;
    }
  }

  return {
    strand: bestMatch.strand,
    subStrand: bestMatch.subStrand,
    contentStandard: `${gradeCode}.${bestMatch.codePrefix}: ${bestMatch.contentStandard}`,
    indicator: `${gradeCode}.${bestMatch.codePrefix}.1: ${bestMatch.indicator}`,
    matched: highestScore > 0
  };
};
