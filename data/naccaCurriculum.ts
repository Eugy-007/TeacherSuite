// Official Ghanaian NaCCA (National Council for Curriculum and Assessment) GES Curriculum Data
// Aligned with Standard-Based Curriculum (Kindergarten to Basic 6) & Common Core Programme (CCP) (Basic 7 to Basic 9 / JHS) and SHS

export interface SubjectGroup {
  group: string;
  subjects: string[];
}

export interface GradeGroup {
  group: string;
  grades: string[];
}

export interface TopicTemplate {
  strand: string;
  subStrand: string;
  topic: string;
  indicatorText: string;
  resources: string;
  assessment: string;
}

export const NACCA_GRADE_GROUPS: GradeGroup[] = [
  {
    group: "Kindergarten (KG)",
    grades: ["Kindergarten 1 (KG 1)", "Kindergarten 2 (KG 2)"]
  },
  {
    group: "Lower Primary",
    grades: ["Basic 1 (Class 1)", "Basic 2 (Class 2)", "Basic 3 (Class 3)"]
  },
  {
    group: "Upper Primary",
    grades: ["Basic 4 (Class 4)", "Basic 5 (Class 5)", "Basic 6 (Class 6)"]
  },
  {
    group: "Junior High School / CCP",
    grades: ["Basic 7 (JHS 1)", "Basic 8 (JHS 2)", "Basic 9 (JHS 3)"]
  },
  {
    group: "Senior High School (SHS)",
    grades: ["SHS 1 (Form 1)", "SHS 2 (Form 2)", "SHS 3 (Form 3)"]
  }
];

export const NACCA_SUBJECT_GROUPS: SubjectGroup[] = [
  {
    group: "Common Core Programme (JHS 1 - 3 / Basic 7 - 9)",
    subjects: [
      "Integrated Science",
      "Mathematics",
      "English Language",
      "Social Studies",
      "Computing",
      "Religious & Moral Education (RME)",
      "Career Technology",
      "Creative Arts and Design",
      "Physical and Health Education",
      "French",
      "Ghanaian Language and Culture",
      "Arabic"
    ]
  },
  {
    group: "Primary School (Basic 1 - Basic 6)",
    subjects: [
      "Science",
      "Mathematics (Primary)",
      "English Language (Primary)",
      "Our World and Our People (OWOP)",
      "Religious and Moral Education (RME)",
      "History of Ghana",
      "Creative Arts",
      "Ghanaian Language and Culture",
      "Physical and Health Education",
      "Computing / ICT",
      "French (Primary)"
    ]
  },
  {
    group: "Kindergarten (KG 1 - KG 2)",
    subjects: [
      "Language and Literacy",
      "Numeracy",
      "Our World and Our People (OWOP)",
      "Creative Arts (KG)",
      "Physical Development"
    ]
  },
  {
    group: "Ghanaian Languages (Specific)",
    subjects: [
      "Asante Twi",
      "Akuapem Twi",
      "Fante",
      "Ga",
      "Ewe",
      "Dangme",
      "Dagbani",
      "Nzema",
      "Kasem",
      "Gonja",
      "Dagaare"
    ]
  },
  {
    group: "Senior High School (SHS Core & Electives)",
    subjects: [
      "Core Mathematics",
      "Elective Mathematics",
      "English Language (SHS)",
      "Integrated Science (SHS)",
      "Social Studies (SHS)",
      "Biology",
      "Chemistry",
      "Physics",
      "General Agriculture",
      "Animal Husbandry",
      "Crop Husbandry & Horticulture",
      "Fisheries",
      "Economics",
      "Geography",
      "Government",
      "History (SHS)",
      "Literature-in-English",
      "Christian Religious Studies (CRS)",
      "Islamic Religious Studies (IRS)",
      "Financial Accounting",
      "Cost Accounting",
      "Business Management",
      "Principles of Costing",
      "Food and Nutrition",
      "Management in Living",
      "Clothing and Textiles",
      "General Knowledge in Art (GKA)",
      "Graphic Design",
      "Picture Making",
      "Textiles",
      "Ceramics",
      "Sculpture",
      "Woodwork",
      "Building Construction",
      "Metalwork",
      "Auto Mechanics",
      "Applied Electricity",
      "Electronics",
      "Technical Drawing"
    ]
  }
];

export const POPULAR_NACCA_SUBJECTS = [
  "Integrated Science",
  "Mathematics",
  "English Language",
  "Social Studies",
  "Computing",
  "Religious & Moral Education (RME)",
  "Career Technology",
  "Creative Arts and Design",
  "Our World and Our People (OWOP)",
  "History of Ghana",
  "French",
  "Ghanaian Language and Culture",
  "Physical and Health Education"
];

// Helper to determine accurate NaCCA Standard code prefix (e.g. B7 for JHS 1, KG1 for KG 1, etc.)
export const getNaCCAGradeCode = (grade: string): string => {
  if (!grade) return 'B7';
  const g = grade.trim();
  if (g.includes('KG 1') || g.includes('Kindergarten 1')) return 'KG1';
  if (g.includes('KG 2') || g.includes('Kindergarten 2')) return 'KG2';
  if (g.includes('SHS 1') || g.includes('Form 1')) return 'SHS1';
  if (g.includes('SHS 2') || g.includes('Form 2')) return 'SHS2';
  if (g.includes('SHS 3') || g.includes('Form 3')) return 'SHS3';
  if (g.includes('Basic 7') || g.includes('JHS 1')) return 'B7';
  if (g.includes('Basic 8') || g.includes('JHS 2')) return 'B8';
  if (g.includes('Basic 9') || g.includes('JHS 3')) return 'B9';
  if (g.includes('Basic 1') || g.includes('Class 1') || g.includes('Primary 1')) return 'B1';
  if (g.includes('Basic 2') || g.includes('Class 2') || g.includes('Primary 2')) return 'B2';
  if (g.includes('Basic 3') || g.includes('Class 3') || g.includes('Primary 3')) return 'B3';
  if (g.includes('Basic 4') || g.includes('Class 4') || g.includes('Primary 4')) return 'B4';
  if (g.includes('Basic 5') || g.includes('Class 5') || g.includes('Primary 5')) return 'B5';
  if (g.includes('Basic 6') || g.includes('Class 6') || g.includes('Primary 6')) return 'B6';
  return 'B7';
};

// Comprehensive offline syllabus data generator for all NaCCA GES subjects
export const getNaCCAFallbackTopics = (
  subject: string,
  gradeLevel: string,
  termWeeks: number
): TopicTemplate[] => {
  const isPrimary = gradeLevel.includes('Basic 1') || gradeLevel.includes('Basic 2') || 
                    gradeLevel.includes('Basic 3') || gradeLevel.includes('Basic 4') || 
                    gradeLevel.includes('Basic 5') || gradeLevel.includes('Basic 6') ||
                    gradeLevel.includes('Class') || gradeLevel.includes('Primary');
  const isKG = gradeLevel.includes('KG') || gradeLevel.includes('Kindergarten');
  const subLower = subject.toLowerCase();

  // 1. KINDERGARTEN
  if (isKG || subLower.includes('literacy') || subLower.includes('numeracy') || subLower.includes('physical development')) {
    const kgTopics: TopicTemplate[] = [
      { strand: "All About Me", subStrand: "My Body & Senses", topic: "Identifying head, eyes, ears, hands, and feet", indicatorText: "Point to and name external body parts through songs and games.", resources: "Mirror, large body chart, action song videos", assessment: "Body parts pointing game" },
      { strand: "All About Me", subStrand: "Keeping Clean & Healthy", topic: "Washing hands with soap and water, brushing teeth", indicatorText: "Demonstrate proper handwashing steps and hygienic habits.", resources: "Water basin, soap, toothbrush demo model", assessment: "Handwashing practical observation" },
      { strand: "Language and Literacy", subStrand: "Listening & Sound Games", topic: "Environmental sounds, animal sounds, and rhyming words", indicatorText: "Imitate familiar domestic animal sounds and identify rhyme endings.", resources: "Animal sound toys, picture flashcards", assessment: "Sound imitation game" },
      { strand: "Language and Literacy", subStrand: "Picture Reading & Story Time", topic: "Following pictures in big storybooks from left to right", indicatorText: "Turn pages gently and describe illustrations in children's storybooks.", resources: "Big storybooks with large color illustrations", assessment: "Picture talk participation check" },
      { strand: "Numeracy", subStrand: "Counting with Real Objects", topic: "Counting 1 to 5 using pebbles, bottle tops, and beads", indicatorText: "Count and match sets of real objects up to 5 with number cards.", resources: "Colored counting beads, bottle caps, numeral cards", assessment: "Object counting practical" },
      { strand: "Mid-Term Review", subStrand: "Fun Learning Check", topic: "Mid-Term Milestone Review & Fun Station Games", indicatorText: "Observe motor skills, phonemic curiosity, and numeracy games.", resources: "Learning station toys, sticker stars", assessment: "Milestone checklist review" },
      { strand: "Numeracy", subStrand: "Shapes and Colors", topic: "Circles, squares, triangles, and primary colors (Red, Blue, Yellow)", indicatorText: "Sort building blocks by color and match geometric shapes.", resources: "Shape sorting bucket, colorful foam blocks", assessment: "Shape sorting activity" },
      { strand: "Creative Arts", subStrand: "Scribbling, Painting & Tearing", topic: "Finger painting with safe colors and paper tearing collage", indicatorText: "Demonstrate fine motor grip using chunky crayons and finger paints.", resources: "Butcher paper, non-toxic finger paints, aprons", assessment: "Artwork display rubric" },
      { strand: "Creative Arts", subStrand: "Playdough & Clay Modeling", topic: "Rolling balls and coils with playdough to make fruits", indicatorText: "Manipulate dough using pinching and rolling hand movements.", resources: "Colorful non-toxic playdough, modeling mats", assessment: "Dough sculpture observation" },
      { strand: "Physical Development", subStrand: "Gross Motor Skills & Balance", topic: "Hopping on one foot, running through fun obstacles, jumping", indicatorText: "Jump over low foam hurdles and maintain balance on a straight tape line.", resources: "Floor tape, soft foam cones, bean bags", assessment: "Motor agility fun obstacle check" },
      { strand: "My Family and Friends", subStrand: "Sharing and Cooperative Play", topic: "Saying 'Please' and 'Thank You', taking turns with toys", indicatorText: "Engage in collaborative sandbox or block building with peers.", resources: "Toy kitchen sets, building blocks, sand table", assessment: "Social interaction observation log" },
      { strand: "End of Term", subStrand: "Celebration of Learning", topic: "End of Term Exhibition, Songs & Rhyme Recitals", indicatorText: "Recite class rhymes and proudly exhibit semester creative artwork.", resources: "Art display clothesline, certificates", assessment: "Kindergarten Milestone Portfolio" },
      { strand: "Post Review", subStrand: "Remedial & Reflection", topic: "Early years growth milestone check", indicatorText: "Consolidate phonemic and motor developmental milestones.", resources: "Milestone portfolio records", assessment: "Early childhood milestone record" }
    ];
    return kgTopics.slice(0, termWeeks);
  }

  // 2. CAREER TECHNOLOGY (CCP JHS 1-3)
  if (subLower.includes('career') || subLower.includes('technology') || subLower.includes('bdt') || subLower.includes('pre-tech')) {
    const ctTopics: TopicTemplate[] = [
      { strand: "Health & Safety", subStrand: "Workshop Safety Regulations", topic: "Personal protective equipment (PPE) and workshop hazards", indicatorText: "Demonstrate proper usage of workshop safety gear and emergency response.", resources: "Safety goggles, gloves, ear muffs, workshop chart", assessment: "Safety checklist & hazard identification quiz" },
      { strand: "Health & Safety", subStrand: "Personal & Environmental Hygiene", topic: "Food hygiene and waste management in catering/kitchen", indicatorText: "Explain personal hygiene and sanitation in food handling.", resources: "Food hygiene posters, apron, clean water, soap", assessment: "Kitchen hygiene practical checklist" },
      { strand: "Materials for Production", subStrand: "Compliant Materials & Papers", topic: "Types and properties of cardboards and papers", indicatorText: "Classify papers and boards according to thickness and weight.", resources: "Carton samples, Bristol board, tracing paper", assessment: "Cardboard folding and measurement exercise" },
      { strand: "Materials for Production", subStrand: "Wood, Metal & Plastics", topic: "Timber conversion and seasoning", indicatorText: "Distinguish between hardwood and softwood in Ghana.", resources: "Wood samples (Odum, Wawa, Mahogany), hand lens", assessment: "Timber classification test" },
      { strand: "Materials for Production", subStrand: "Food Commodities & Nutrition", topic: "Plant and animal food commodities", indicatorText: "Categorize local Ghanaian food commodities into nutrients.", resources: "Cassava, yam, beans, fish, food pyramid chart", assessment: "Food nutrient group classification" },
      { strand: "Mid-Term Review", subStrand: "Practical & Theory Assessment", topic: "Mid-Term Examination & Pacing Check", indicatorText: "Evaluate mastery of safety, materials, and processes.", resources: "Theory test papers, workshop rubric", assessment: "Mid-Term Written & Practical Exam" },
      { strand: "Tools and Equipment", subStrand: "Measuring & Marking Out Tools", topic: "Steel rules, calipers, try square, and marking gauges", indicatorText: "Use measuring tools accurately to 1mm precision.", resources: "Steel rules, try squares, engineer's calipers", assessment: "Measuring and marking practical exercise" },
      { strand: "Tools and Equipment", subStrand: "Cutting & Shaping Tools", topic: "Hand saws, chisels, files, and kitchen knives", indicatorText: "Demonstrate safe handling of cutting and shaping tools.", resources: "Tenon saw, wood chisel, chef knife, chopping board", assessment: "Cutting & tool manipulation observation" },
      { strand: "Technology & Design", subStrand: "Design Process", topic: "Identification of design problems and design brief", indicatorText: "Formulate a design brief to solve a community challenge.", resources: "Design portfolio sheets, drawing boards", assessment: "Design brief statement submission" },
      { strand: "Technology & Design", subStrand: "Freehand Sketching & Projection", topic: "Isometric and Oblique pictorial sketching", indicatorText: "Produce 3D freehand sketches of simple household artefacts.", resources: "Isometric grid sheets, pencils, erasers", assessment: "Pictorial sketching assignment" },
      { strand: "Entrepreneurial Skills", subStrand: "Costing & Pricing", topic: "Calculating cost of materials and pricing artefacts", indicatorText: "Calculate total production cost and selling price of items.", resources: "Sample cost sheet, calculator, receipt samples", assessment: "Product costing worksheet" },
      { strand: "End of Term", subStrand: "Project Evaluation & Exhibition", topic: "Terminal Practical Examination & Project Exhibition", indicatorText: "Assess completed career tech artefacts and theory mastery.", resources: "Exhibition display tables, rubric sheets", assessment: "Terminal Examination & Project Grade" },
      { strand: "Post Review", subStrand: "Remedial & Workshop Maintenance", topic: "Workshop tool maintenance and inventory cleanup", indicatorText: "Clean, oil, and properly store tools and equipment.", resources: "Oiling rags, tool cabinets, inventory list", assessment: "Workshop maintenance inspection" }
    ];
    return ctTopics.slice(0, termWeeks);
  }

  // 3. CREATIVE ARTS & DESIGN
  if (subLower.includes('creative') || subLower.includes('design') || subLower.includes('visual art') || subLower.includes('music')) {
    const cadTopics: TopicTemplate[] = [
      { strand: "Visual Arts", subStrand: "Media and Techniques", topic: "Pencil shading, tonal gradations and hatching", indicatorText: "Demonstrate tonal variations using cross-hatching and stippling.", resources: "2B/4B/6B pencils, drawing paper, still life objects", assessment: "Shading value scale exercise" },
      { strand: "Visual Arts", subStrand: "Drawing from Observation", topic: "Still-life drawing of traditional pots and fruits", indicatorText: "Draw and shade arranged three-dimensional objects in proportion.", resources: "Clay pots, calabashes, fruits, drawing boards", assessment: "Still-life drawing grading" },
      { strand: "Performing Arts", subStrand: "Ghanaian Music and Rhythm", topic: "Indigenous Ghanaian musical instruments (Atumpan, Gankogui)", indicatorText: "Identify and classify traditional Ghanaian percussion instruments.", resources: "Talking drums, bells, rattles, recorded audio clips", assessment: "Instrument identification and rhythm test" },
      { strand: "Performing Arts", subStrand: "Dance & Drama", topic: "Traditional Ghanaian dance movements (Adowa, Kpanlogo, Agbadza)", indicatorText: "Perform basic footwork and hand gestures of cultural dances.", resources: "Cultural drums, dance costumes, video clips", assessment: "Group cultural dance performance" },
      { strand: "Design", subStrand: "Elements of Design", topic: "Exploring Line, Shape, Texture, and Color harmony", indicatorText: "Apply complementary and warm/cool colors in creative compositions.", resources: "Color wheel charts, watercolor paints, brushes", assessment: "Color wheel and harmony painting" },
      { strand: "Mid-Term Review", subStrand: "Creative Studio Review", topic: "Mid-Term Practical Evaluation & Portfolio Assessment", indicatorText: "Consolidate visual and performing arts concepts.", resources: "Student portfolio folders, review rubric", assessment: "Mid-Term Studio Portfolio Review" },
      { strand: "Design", subStrand: "Pattern Making & Printmaking", topic: "Adinkra symbols and block printing on fabrics", indicatorText: "Design repeat patterns using Ghanaian Adinkra motifs (Gye Nyame, Sankofa).", resources: "Foam stamps, potato stamps, textile ink, plain cloth", assessment: "Fabric block printing project" },
      { strand: "Visual Arts", subStrand: "Modeling & Sculpture", topic: "Pinch pot and coil pottery methods using clay/playdough", indicatorText: "Model functional clay utensils using coil and slab construction.", resources: "Clay, modeling tools, water containers, aprons", assessment: "Clay modeling practical assessment" },
      { strand: "Visual Arts", subStrand: "Collage & Mosaic", topic: "Paper tearing, seed and fabric collage composition", indicatorText: "Create textured landscape pictures using recycled local materials.", resources: "Discarded magazines, seeds, PVA glue, cardboard", assessment: "Collage composition rating" },
      { strand: "Design", subStrand: "Lettering & Graphic Design", topic: "Block lettering, calligraphy, and event poster design", indicatorText: "Design an informative poster with balanced typography and illustration.", resources: "Poster colors, markers, ruler, T-square", assessment: "Poster design scoring" },
      { strand: "Performing Arts", subStrand: "Drama and Storytelling", topic: "Improvisation and dramatizing Ghanaian folklore (Ananse stories)", indicatorText: "Perform short skits depicting moral values and cultural ethics.", resources: "Simple props, script cards, stage area", assessment: "Dramatic role-play evaluation" },
      { strand: "Exhibition & Cultural Heritage", subStrand: "School Art Exhibition", topic: "Mounting, displaying and appraising creative works", indicatorText: "Organize an exhibition to present visual and performing arts projects.", resources: "Display boards, label tags, exhibition hall", assessment: "End of Term Exhibition & Appraisal" },
      { strand: "Post Review", subStrand: "Critique & Appreciation", topic: "Peer appraisal of displayed artworks", indicatorText: "Critique artworks using design principles terminology.", resources: "Critique forms, portfolio archives", assessment: "Art critique reflection essay" }
    ];
    return cadTopics.slice(0, termWeeks);
  }

  // 4. OUR WORLD AND OUR PEOPLE (OWOP)
  if (subLower.includes('world') || subLower.includes('owop') || subLower.includes('people')) {
    const owopTopics: TopicTemplate[] = [
      { strand: "All About Us", subStrand: "Nature of God", topic: "God as the Supreme Creator and Sustainer of Life", indicatorText: "Narrate attributes of God according to Ghanaian cultural perspectives.", resources: "Picture charts of nature, religious texts", assessment: "Attributes of God matching worksheet" },
      { strand: "All About Us", subStrand: "Myself and My Family", topic: "Personal identity, family roles, and mutual respect", indicatorText: "Explain the importance of nuclear and extended family structures.", resources: "Family tree charts, student family photos", assessment: "Family tree diagram exercise" },
      { strand: "All Around Us", subStrand: "Plants and Animals", topic: "Useful domestic plants and animals in our community", indicatorText: "Classify domestic animals and crops that support community livelihood.", resources: "Live potted plants, animal flashcards", assessment: "Plant/animal utility classification" },
      { strand: "All Around Us", subStrand: "Weather and Atmosphere", topic: "Rainy and dry seasons in Ghana (Harmattan)", indicatorText: "Describe the characteristics of Ghanaian seasons and their impact on farming.", resources: "Rain gauge model, weather charts", assessment: "Weather observation log check" },
      { strand: "Our Beliefs and Values", subStrand: "Worship and Sacred Places", topic: "Sacred places of worship (Church, Mosque, Shrine)", indicatorText: "Identify sacred objects and etiquette observed in places of worship.", resources: "Photos of Ghanaian mosques, cathedrals, sacred sites", assessment: "Sacred places etiquette quiz" },
      { strand: "Mid-Term Review", subStrand: "Revision", topic: "Mid-Term Assessment & Pacing Check", indicatorText: "Review lessons from Weeks 1-5.", resources: "Assessment sheets", assessment: "Mid-Term Examination" },
      { strand: "Our Beliefs and Values", subStrand: "Festivals in Ghana", topic: "Cultural festivals and their historical significance", indicatorText: "Explain reasons why traditional festivals are celebrated in Ghana.", resources: "Festival costumes, calendar of festivals", assessment: "Festival matching presentation" },
      { strand: "Our Nation Ghana", subStrand: "National Symbols", topic: "The Ghana National Flag, Coat of Arms and Currency", indicatorText: "Explain the symbolism of colors and emblems on the Ghana flag and Coat of Arms.", resources: "Ghana flag, Coat of Arms poster, Ghana cedi notes", assessment: "National symbols drawing and labeling" },
      { strand: "Our Nation Ghana", subStrand: "National Heroes and Heroines", topic: "Leaders who contributed to Ghana's development", indicatorText: "Relate the heroic acts of Ghanaian leaders (Yaa Asantewaa, Kwame Nkrumah).", resources: "Historical portraits, documentary excerpts", assessment: "Hero biography worksheet" },
      { strand: "My Global Community", subStrand: "Neighboring Countries", topic: "Countries bordering Ghana (Togo, Burkina Faso, Cote d'Ivoire)", indicatorText: "Locate Ghana and her immediate neighbors on the West African map.", resources: "Map of West Africa, compass, globe", assessment: "Bordering countries map labeling" },
      { strand: "My Global Community", subStrand: "Science and Technology", topic: "Useful technological gadgets in home and school", indicatorText: "Identify household appliances and ICT tools that simplify daily tasks.", resources: "Flashlight, telephone, radio, computer", assessment: "Technology in society review" },
      { strand: "End of Term", subStrand: "Evaluation", topic: "Terminal Assessment & Reporting", indicatorText: "Evaluate comprehensive OWOP syllabus understanding.", resources: "Terminal test papers", assessment: "Terminal Examination" },
      { strand: "Post Review", subStrand: "Civic Action Project", topic: "Community cleaning and hygiene practical project", indicatorText: "Demonstrate practical civic responsibility by tidying school grounds.", resources: "Brooms, dustbins, garden gloves", assessment: "Civic project participation log" }
    ];
    return owopTopics.slice(0, termWeeks);
  }

  // 5. HISTORY OF GHANA
  if (subLower.includes('history')) {
    const histTopics: TopicTemplate[] = [
      { strand: "History and Celebrations", subStrand: "The Peoples of Ghana", topic: "Migration traditions of the Akan, Mole-Dagbon and Ewe", indicatorText: "Narrate the migration stories of major ethnic groups to modern Ghana.", resources: "Migration route maps, ethnic costume cards", assessment: "Migration route mapping test" },
      { strand: "History and Celebrations", subStrand: "The Peoples of Ghana", topic: "Migration of Ga-Dangme and Guan peoples", indicatorText: "Explain the settlement patterns of Ga-Dangme and Guan communities.", resources: "Regional settlement charts, oral folklore records", assessment: "Ethnic settlement worksheet" },
      { strand: "My Country Ghana", subStrand: "Major Historical Locations", topic: "Ancient trade routes and major historical sites", indicatorText: "Identify ancient trading towns (Salaga, Bono Manso, Begho) in Ghana.", resources: "Historical trade route map of Ghana", assessment: "Ancient trade towns matching quiz" },
      { strand: "My Country Ghana", subStrand: "Indigenous Governance", topic: "Chieftaincy institutions and the Asante Kingdom", indicatorText: "Describe the governance structure of the Asante Confederacy and Dagbon Kingdom.", resources: "Golden Stool portrait, royal regalia charts", assessment: "Chieftaincy structure diagram" },
      { strand: "Europeans in Ghana", subStrand: "Early European Arrival", topic: "Portuguese landing in 1471 and trade at Elmina", indicatorText: "Trace the arrival of Don Diego d'Azambuja and building of Elmina Castle (1482).", resources: "Pictures of Elmina Castle and Cape Coast Castle", assessment: "Castle timeline worksheet" },
      { strand: "Mid-Term Review", subStrand: "Revision", topic: "Mid-Term Historical Assessment & Pacing Check", indicatorText: "Consolidate pre-colonial and early contact history.", resources: "Mid-term test papers", assessment: "Mid-Term Written Examination" },
      { strand: "Europeans in Ghana", subStrand: "Trans-Atlantic Slave Trade", topic: "The forts, castles and impact of the slave trade on Ghana", indicatorText: "Examine the social and economic consequences of the trans-Atlantic trade on families.", resources: "Forts and castles map, historical trade diagrams", assessment: "Historical impact essay" },
      { strand: "Colonization and Developments", subStrand: "The Bond of 1844", topic: "The signing of the Bond of 1844 and British colonial rule", indicatorText: "Explain the clauses and significance of the Bond of 1844 signed by coastal chiefs.", resources: "Facsimile copy of Bond of 1844, governor portraits", assessment: "Bond of 1844 comprehension test" },
      { strand: "Colonization and Developments", subStrand: "Christian Missions & Western Education", topic: "Basel and Wesleyan missionaries establishing schools in Ghana", indicatorText: "Assess the contributions of early Christian missions to education and healthcare.", resources: "Photos of early mission schools (Presby, Mfantsipim)", assessment: "Missionary impact table" },
      { strand: "Journey to Independence", subStrand: "Political Movements & 1948 Riots", topic: "The United Gold Coast Convention (UGCC) and Christiansborg Crossroads shooting", indicatorText: "Explain the events of February 28, 1948, and the arrest of the Big Six.", resources: "Big Six photograph, newspaper clipping prints", assessment: "1948 Riots sequence ordering" },
      { strand: "Journey to Independence", subStrand: "Kwame Nkrumah & 1957 Independence", topic: "Formation of CPP, Positive Action, and Ghana's Independence", indicatorText: "Describe the declaration of Independence on 6th March 1957 at the Old Polo Ground.", resources: "Independence declaration speech audio, Ghana coat of arms", assessment: "Independence day commemorative essay" },
      { strand: "End of Term", subStrand: "Terminal Evaluation", topic: "Comprehensive History Assessment", indicatorText: "Evaluate total term learning of Ghanaian historical developments.", resources: "Printed exam papers", assessment: "Terminal Examination" },
      { strand: "Post Review", subStrand: "Heritage Museum Day", topic: "Historical documentary viewing and debate", indicatorText: "Debate the positive and negative legacies of colonial rule in Ghana.", resources: "Historical video archives, debate cards", assessment: "Debate participation score" }
    ];
    return histTopics.slice(0, termWeeks);
  }

  // 6. RELIGIOUS AND MORAL EDUCATION (RME)
  if (subLower.includes('relig') || subLower.includes('rme') || subLower.includes('moral')) {
    const rmeTopics: TopicTemplate[] = [
      { strand: "God His Creation and Attributes", subStrand: "God the Creator", topic: "Purpose of creation in Christian, Islamic, and Traditional beliefs", indicatorText: "Compare creation stories and identify human duties as stewards of creation.", resources: "Bible, Quran, nature photos", assessment: "Creation story comparison table" },
      { strand: "Religious Practices", subStrand: "Prayer and Worship", topic: "Types and significance of prayer in Christianity, Islam, and ATR", indicatorText: "Explain the importance of personal and communal prayer in building faith.", resources: "Prayer mat, rosary, ablution kettle", assessment: "Prayer forms and rituals quiz" },
      { strand: "Religious Practices", subStrand: "Festivals", topic: "Christian, Islamic, and Traditional festivals celebrated in Ghana", indicatorText: "Relate the moral lessons derived from Easter, Eid-ul-Adha, and Homowo.", resources: "Festival calendar, ceremonial costume prints", assessment: "Festival significance worksheet" },
      { strand: "Religious Leaders", subStrand: "Exemplary Lives of Leaders", topic: "Virtues of Jesus Christ, Prophet Muhammad (SAW), and traditional priests", indicatorText: "Analyze virtues of patience, tolerance, and sacrifice shown by religious leaders.", resources: "Biographical charts of religious personalities", assessment: "Leader virtue case study" },
      { strand: "The Family and Community", subStrand: "Roles and Relationships", topic: "Roles of parents, children, and respect for community elders", indicatorText: "Examine biblical and Quranic teachings on honoring parents and elders.", resources: "Family scenario cards, scripture quote flashcards", assessment: "Family responsibility essay" },
      { strand: "Mid-Term Review", subStrand: "Revision", topic: "Mid-Term RME Examination", indicatorText: "Assess knowledge of creation, practices, and leadership.", resources: "Exam question sheets", assessment: "Mid-Term Written Examination" },
      { strand: "Moral Teachings", subStrand: "Basic Moral Values", topic: "Honesty, truthfulness, and integrity in school and community", indicatorText: "Explain the benefits of living an honest and upright life in Ghana.", resources: "Moral dilemma role-play scenario cards", assessment: "Moral decision making quiz" },
      { strand: "Moral Teachings", subStrand: "Decency and Modesty", topic: "Decency in dressing, speaking politely, and appropriate behavior", indicatorText: "Demonstrate decorum in dress codes and interpersonal communication.", resources: "Etiquette guidelines posters", assessment: "Personal conduct rubric" },
      { strand: "Moral Teachings", subStrand: "Bribery and Corruption", topic: "Causes, effects, and religious injunctions against bribery", indicatorText: "Analyze religious condemnations of greed and corrupt practices in society.", resources: "Anti-corruption posters, case studies", assessment: "Anti-corruption pledge & essay" },
      { strand: "Moral Teachings", subStrand: "Work and Enterprise", topic: "Religious attitudes toward hard work, self-reliance, and laziness", indicatorText: "Differentiate between legitimate hard work and illicit shortcuts to wealth.", resources: "Work ethic inspirational quote cards", assessment: "Work ethics reflection sheet" },
      { strand: "Religion and Social Cohesion", subStrand: "Religious Tolerance", topic: "Peaceful co-existence between Christians, Muslims, and Traditionalists in Ghana", indicatorText: "Identify practices that promote inter-religious harmony and dialogue in Ghana.", resources: "Peace council posters, joint celebration photos", assessment: "Tolerance & harmony project" },
      { strand: "End of Term", subStrand: "Evaluation", topic: "Terminal Examination in R.M.E", indicatorText: "Assess comprehensive moral and religious understanding.", resources: "Printed test papers", assessment: "Terminal Examination" },
      { strand: "Post Review", subStrand: "Remedial & Reflection", topic: "Personal character building and integrity pledge", indicatorText: "Compose personal moral commitment statements.", resources: "Journal sheets, certificates", assessment: "Moral journal review" }
    ];
    return rmeTopics.slice(0, termWeeks);
  }

  // 7. COMPUTING / ICT
  if (subLower.includes('comput') || subLower.includes('ict')) {
    const compTopics: TopicTemplate[] = [
      { strand: "Introduction to Computing", subStrand: "Components of a Computer System", topic: "Hardware, software, and firmware interaction", indicatorText: "Distinguish between hardware peripherals and system software.", resources: "System unit demo model, motherboard, RAM stick", assessment: "Computer components identification test" },
      { strand: "Introduction to Computing", subStrand: "Input and Output Peripherals", topic: "Specialized input devices and high-resolution output devices", indicatorText: "Demonstrate the proper connection and function of input/output devices.", resources: "Barcode scanner, projector, graphics tablet, webcam", assessment: "Peripheral matching quiz" },
      { strand: "Productivity Software", subStrand: "Word Processing", topic: "Document formatting, headers, tables, and page layout", indicatorText: "Format a multi-page document incorporating tables and styles.", resources: "Computer lab workstations, word processing software", assessment: "Hands-on document design task" },
      { strand: "Productivity Software", subStrand: "Presentation Software", topic: "Slide layouts, slide transitions, and animations", indicatorText: "Create an engaging 5-slide educational presentation with media.", resources: "Presentation software, slide deck templates", assessment: "Slide deck creation rubric" },
      { strand: "Productivity Software", subStrand: "Spreadsheets Basics", topic: "Entering data, cells, and basic formulas (SUM, AVERAGE, MIN)", indicatorText: "Apply arithmetic formulas to compute tabular student grade data.", resources: "Spreadsheet software, sample grade sheet", assessment: "Spreadsheet formula practical" },
      { strand: "Mid-Term Review", subStrand: "Practical & Theory Review", topic: "Mid-Term ICT Examination", indicatorText: "Evaluate computer theory and practical software manipulation.", resources: "Assessment test papers", assessment: "Mid-Term Examination" },
      { strand: "Communication Networks", subStrand: "Computer Networks & Internet", topic: "Types of networks (LAN, WAN) and network topology", indicatorText: "Illustrate star and bus topologies and explain internet connectivity.", resources: "Network router, Ethernet cables, topology charts", assessment: "Network topology diagram test" },
      { strand: "Communication Networks", subStrand: "Web Browsing & Search Techniques", topic: "Search engines, keywords, and evaluating web information validity", indicatorText: "Perform refined web searches using quotation marks and Boolean operators.", resources: "Web browser, search strategy handout", assessment: "Information retrieval task" },
      { strand: "Communication Networks", subStrand: "Cyber Safety & Ethics", topic: "Passwords, malware (viruses/worms), and cyberbullying prevention", indicatorText: "Formulate strong password strategies and recognize phishing threats.", resources: "Cybersecurity posters, case study cards", assessment: "Digital safety ethics quiz" },
      { strand: "Computational Thinking", subStrand: "Algorithms and Flowcharts", topic: "Step-by-step problem solving, decision making, and flowchart symbols", indicatorText: "Design a sequential flowchart to solve a mathematical calculation.", resources: "Flowchart stencils, algorithm worksheets", assessment: "Flowchart drawing exercise" },
      { strand: "Computational Thinking", subStrand: "Block-Based Programming / Scratch", topic: "Sprites, motion blocks, events, and repeat loops in Scratch", indicatorText: "Build an interactive Scratch animation where characters move and talk.", resources: "Scratch editor / online coding platform", assessment: "Scratch project grading" },
      { strand: "End of Term", subStrand: "Practical Examination", topic: "Terminal Computing Practical & Theory Examination", indicatorText: "Evaluate comprehensive digital literacy and coding competencies.", resources: "Computer lab, exam question sheets", assessment: "Terminal Practical Examination" },
      { strand: "Post Review", subStrand: "Code Debugging & Maintenance", topic: "Fixing syntax and logic errors in block codes", indicatorText: "Identify and resolve bugs in interactive computer scripts.", resources: "Debug task sheets, Scratch lab", assessment: "Code debugging practical" }
    ];
    return compTopics.slice(0, termWeeks);
  }

  // 8. MATHEMATICS
  if (subLower.includes('math')) {
    const mathTopics: TopicTemplate[] = [
      { strand: "Number", subStrand: "Counting, Representation & Place Value", topic: isPrimary ? "Whole numbers up to 100,000, place value and rounding" : "Standard form, indices, sets, and real number system", indicatorText: "Read, write, compare, and order numbers using standard notation.", resources: "Abacus, place value charts, base-ten blocks", assessment: "Place value & ordering worksheet" },
      { strand: "Number", subStrand: "Operations on Numbers", topic: "Multi-digit operations and estimation strategies", indicatorText: "Apply operations to solve multi-step real-world arithmetic problems.", resources: "Word problem cards, number line grids", assessment: "Timed arithmetic speed drill" },
      { strand: "Number", subStrand: "Fractions, Decimals & Percentages", topic: "Operations with fractions and percentage change", indicatorText: "Convert fluently between fractions, decimals, and percentages.", resources: "Fraction strips, decimal squares, hundred grids", assessment: "Fraction conversion exercise" },
      { strand: "Number", subStrand: "Ratios, Rates & Proportions", topic: "Ratio sharing, direct and inverse proportion in commerce", indicatorText: "Solve word problems involving ratio sharing and unitary rates.", resources: "Market scenario task cards, currency models", assessment: "Ratio word problem test" },
      { strand: "Algebra", subStrand: "Patterns and Relationships", topic: "Linear patterns, arithmetic sequences, and nth term formula", indicatorText: "Formulate algebraic rules for arithmetic progression sequences.", resources: "Pattern block tiles, sequence tables", assessment: "Pattern rule formulation worksheet" },
      { strand: "Mid-Term Review", subStrand: "Revision & Pacing Check", topic: "Mid-Term Mathematics Assessment", indicatorText: "Evaluate mastery of number concepts and algebraic patterns.", resources: "Assessment test booklets", assessment: "Mid-Term Examination" },
      { strand: "Algebra", subStrand: "Algebraic Expressions & Equations", topic: "Simplifying expressions and solving linear equations", indicatorText: "Solve linear equations with single variables and fractional terms.", resources: "Algebra balance scale, variable cards", assessment: "Equation solving test" },
      { strand: "Geometry and Measurement", subStrand: "2D and 3D Shapes", topic: "Properties of polygons, circles, and polyhedra solids", indicatorText: "Classify geometric figures according to angles, faces, edges, and symmetry.", resources: "Geoboards, geometric wooden solids, protractors", assessment: "Geometric property classification" },
      { strand: "Geometry and Measurement", subStrand: "Perimeter and Area", topic: "Area of composite plane shapes, triangles, and circles", indicatorText: "Derive and apply formulas for perimeters and areas of plane figures.", resources: "Grid paper, measuring tape, area tile kits", assessment: "Area calculation worksheet" },
      { strand: "Geometry and Measurement", subStrand: "Angles and Bearings", topic: "Angle properties of intersecting and parallel lines", indicatorText: "Calculate unknown angles using alternate, corresponding, and interior rules.", resources: "Protractors, angle compass, geometry set", assessment: "Angle measurement and calculation test" },
      { strand: "Handling Data", subStrand: "Data Collection & Presentation", topic: "Frequency tables, bar charts, and pie charts", indicatorText: "Collect statistical data and represent using frequency tables and bar graphs.", resources: "Graph paper, ruler, sample survey data sheets", assessment: "Graph drawing and data interpretation" },
      { strand: "End of Term", subStrand: "Evaluation", topic: "Terminal Examination & Review", indicatorText: "Comprehensive assessment of NaCCA mathematics learning areas.", resources: "Printed test papers", assessment: "Terminal Examination" },
      { strand: "Post Review", subStrand: "Problem Solving Clinic", topic: "Remedial clinic on challenging algebra and geometry items", indicatorText: "Correct common misconceptions in step-by-step mathematical working.", resources: "Item analysis review sheets", assessment: "Correction & remediation journal" }
    ];
    return mathTopics.slice(0, termWeeks);
  }

  // 9. ENGLISH LANGUAGE
  if (subLower.includes('english')) {
    const engTopics: TopicTemplate[] = [
      { strand: "Oral Language", subStrand: "Listening & Speaking", topic: "Informative speeches, formal dialogue, and pronunciation", indicatorText: "Demonstrate attentive listening and respond with appropriate register.", resources: "Audio dialogue clips, speaking prompt cards", assessment: "Oral presentation rubrics" },
      { strand: "Reading", subStrand: "Phonics & Word Acquisition", topic: "Root words, prefixes, suffixes, and contextual vocabulary", indicatorText: "Determine word meanings using structural analysis and contextual clues.", resources: "Vocabulary flashcards, dictionary, word wall", assessment: "Vocabulary comprehension quiz" },
      { strand: "Grammar / Conventions", subStrand: "Nouns and Pronouns", topic: "Collective, abstract nouns and relative pronoun usage", indicatorText: "Identify and use types of nouns and pronouns correctly in sentences.", resources: "Sentence structure charts, grammar flashcards", assessment: "Grammar fill-in exercise" },
      { strand: "Reading", subStrand: "Reading Comprehension", topic: "Main idea, supporting details, and drawing inferences", indicatorText: "Analyze narrative texts and infer character motivations.", resources: "Short story printed extracts, reading comprehension sheets", assessment: "Written comprehension test" },
      { strand: "Writing", subStrand: "Descriptive Composition", topic: "Descriptive essay on a memorable Ghanaian event or place", indicatorText: "Write a coherent multi-paragraph descriptive essay with vivid imagery.", resources: "Descriptive phrase bank, graphic organizer", assessment: "Descriptive composition draft scoring" },
      { strand: "Mid-Term Review", subStrand: "Revision & Evaluation", topic: "Mid-Term English Assessment", indicatorText: "Review grammar, comprehension, and vocabulary taught.", resources: "Past question sheets", assessment: "Mid-Term Examination" },
      { strand: "Grammar / Conventions", subStrand: "Verbs and Tenses", topic: "Simple present, continuous, and perfect tenses", indicatorText: "Construct sentences using past perfect and future continuous tenses accurately.", resources: "Verb conjugation wheels, tense timeline chart", assessment: "Verb tense transformation test" },
      { strand: "Writing", subStrand: "Letter Writing (Formal & Informal)", topic: "Features and formats of formal business and friendly letters", indicatorText: "Compose a formal letter of application or inquiry with proper layout.", resources: "Sample letter templates, address guides", assessment: "Formal letter writing assignment" },
      { strand: "Grammar / Conventions", subStrand: "Subject-Verb Agreement (Concord)", topic: "Rules of grammatical concord with singular/plural subjects", indicatorText: "Apply rules of concord in complex sentence constructions.", resources: "Concord rule summary cards, error correction strips", assessment: "Concord error identification test" },
      { strand: "Literature", subStrand: "Ghanaian Poetry and Prose", topic: "Figures of speech (Metaphor, Simile, Personification) in poems", indicatorText: "Identify and interpret figurative language in assigned poems.", resources: "Anthology of Ghanaian poems, audio recitations", assessment: "Poetic device analysis quiz" },
      { strand: "Writing", subStrand: "Summary Writing", topic: "Techniques of summarizing paragraphs into key bullet points", indicatorText: "Extract salient points from a 300-word text without distortion.", resources: "Summary practice handouts, highlighter pens", assessment: "Summary writing exercise" },
      { strand: "End of Term", subStrand: "Evaluation", topic: "Comprehensive Terminal Examination", indicatorText: "Assess total English language receptive and productive skills.", resources: "Printed test papers", assessment: "Terminal Examination" },
      { strand: "Post Review", subStrand: "Debate & Reading Club", topic: "Classroom parliamentary debate on national development", indicatorText: "Articulate persuasive arguments respecting opponent viewpoints.", resources: "Debate motion cards, bell", assessment: "Debate argumentation scoring" }
    ];
    return engTopics.slice(0, termWeeks);
  }

  // 10. SOCIAL STUDIES
  if (subLower.includes('social')) {
    const socTopics: TopicTemplate[] = [
      { strand: "Environment", subStrand: "Physical Environment of Ghana", topic: "Relief, drainage systems, and vegetation belts in Ghana", indicatorText: "Describe major relief features (highlands, plains) and river basins in Ghana.", resources: "Physical relief map of Ghana, topographical models", assessment: "Ghana relief features map test" },
      { strand: "Environment", subStrand: "Environmental Degradation", topic: "Illegal mining (Galamsey), deforestation, and water pollution", indicatorText: "Analyze socio-environmental impacts of illegal small-scale mining.", resources: "Galamsey case study photos, documentary clips", assessment: "Environmental conservation essay" },
      { strand: "Family Life", subStrand: "The Family and Socialisation", topic: "Functions of the Ghanaian family and peer group influences", indicatorText: "Assess the role of the family in instilling moral and civic values.", resources: "Family scenario role-play cards", assessment: "Socialisation case analysis" },
      { strand: "Family Life", subStrand: "Adolescence & Reproductive Health", topic: "Physical and emotional changes in puberty, STI prevention", indicatorText: "Explain managing pubertal changes and avoiding teenage pregnancy.", resources: "Adolescent health pamphlets, anatomical diagrams", assessment: "Reproductive health quiz" },
      { strand: "Sense of Purpose", subStrand: "Culture & National Identity", topic: "Elements of Ghanaian culture, cultural assimilation, and patriotism", indicatorText: "Demonstrate pride in Ghanaian cultural heritage and national unity.", resources: "Cultural artefacts, national anthem prints", assessment: "Cultural heritage assignment" },
      { strand: "Mid-Term Review", subStrand: "Revision & Assessment", topic: "Mid-Term Social Studies Examination", indicatorText: "Consolidate environment and citizenship learning areas.", resources: "Exam question papers", assessment: "Mid-Term Written Examination" },
      { strand: "Law and Order", subStrand: "Citizenship, Rights and Duties", topic: "Fundamental human rights and responsibilities under the 1992 Constitution", indicatorText: "Distinguish between civic rights and responsibilities of Ghanaian citizens.", resources: "Abridged 1992 Constitution booklet", assessment: "Civic rights and duties table" },
      { strand: "Law and Order", subStrand: "Democratic Governance in Ghana", topic: "The three arms of government (Executive, Legislature, Judiciary)", indicatorText: "Explain the separation of powers and checks and balances in Ghana.", resources: "Parliamentary photos, governance chart", assessment: "Governance structure diagram quiz" },
      { strand: "Law and Order", subStrand: "Conflict Prevention & Resolution", topic: "Causes of communal and ethnic conflicts, peacebuilding mechanisms", indicatorText: "Propose effective non-violent strategies for managing community disputes.", resources: "Conflict case study scenario sheets", assessment: "Peacebuilding proposal review" },
      { strand: "Socio-Economic Development", subStrand: "Resources and Economic Activities", topic: "Primary, secondary, and tertiary sectors of the Ghanaian economy", indicatorText: "Examine economic contributions of agriculture, mining, and service sectors.", resources: "Economic sector charts, commodity trade graphs", assessment: "Economic activity analysis test" },
      { strand: "Socio-Economic Development", subStrand: "Financial Literacy & Enterprise", topic: "Savings, banking, entrepreneurship, and tax payment culture", indicatorText: "Explain importance of paying taxes (GRA) and developing enterprise skills.", resources: "Tax invoice samples, financial planning charts", assessment: "Financial literacy worksheet" },
      { strand: "End of Term", subStrand: "Evaluation", topic: "Terminal Examination & Review", indicatorText: "Comprehensive evaluation of NaCCA social studies syllabus.", resources: "Printed test papers", assessment: "Terminal Examination" },
      { strand: "Post Review", subStrand: "Civic Forum", topic: "Student governance and youth leadership summit", indicatorText: "Model constitutional democratic decision-making in student assemblies.", resources: "Youth assembly agenda cards", assessment: "Civic participation report" }
    ];
    return socTopics.slice(0, termWeeks);
  }

  // 11. PHYSICAL AND HEALTH EDUCATION (PHE)
  if (subLower.includes('physical') || subLower.includes('phe') || subLower.includes('p.e')) {
    const pheTopics: TopicTemplate[] = [
      { strand: "Motor Skills", subStrand: "Fundamental Locomotor Skills", topic: "Sprinting techniques, starting blocks, and running posture", indicatorText: "Demonstrate proper sprint arm drive and leg stride mechanics.", resources: "Running track, cones, stopwatches", assessment: "Sprint mechanics practical grade" },
      { strand: "Motor Skills", subStrand: "Relays and Baton Exchange", topic: "Visual and non-visual baton exchange in 4x100m relays", indicatorText: "Execute legal baton exchanges inside the designated changeover box.", resources: "Relay batons, lane markers, whistle", assessment: "Baton exchange practical test" },
      { strand: "Motor Skills", subStrand: "Field Events (Jumps & Throws)", topic: "Long jump approach, take-off, and flight techniques", indicatorText: "Demonstrate sail or hang technique in long jump landing safely.", resources: "Sand pit, measuring tape, take-off board", assessment: "Long jump distance & form scoring" },
      { strand: "Physical Fitness", subStrand: "Components of Fitness", topic: "Cardiovascular endurance, muscular strength, and flexibility", indicatorText: "Perform standardized fitness tests (beep test, sit-and-reach, push-ups).", resources: "Mats, audio beep test, tape measure", assessment: "Fitness profile score card" },
      { strand: "Games and Sports", subStrand: "Football (Soccer) Skills", topic: "Ball control, dribbling, passing, and instep shooting", indicatorText: "Execute push passes and lofted passes accurately under mild pressure.", resources: "Footballs, training cones, bibs, goal posts", assessment: "Football skill circuit practical" },
      { strand: "Mid-Term Review", subStrand: "Practical & Theory Assessment", topic: "Mid-Term Fitness & Sport Examination", indicatorText: "Assess sports rules and fitness metrics.", resources: "Theory sheets & stopwatch", assessment: "Mid-Term Examination" },
      { strand: "Games and Sports", subStrand: "Volleyball Skills", topic: "Overhead volley, underarm dig (bump), and serving techniques", indicatorText: "Demonstrate proper forearm platform when digging a spiked ball.", resources: "Volleyballs, court net, antennas", assessment: "Volleyball rally practical" },
      { strand: "Games and Sports", subStrand: "Traditional Ghanaian Games", topic: "Rules and tactics of Ampe, Oware, and Pilolo", indicatorText: "Demonstrate strategic thinking and fair play in indigenous Ghanaian games.", resources: "Oware boards, marble seeds, open court", assessment: "Traditional game tournament rating" },
      { strand: "Health & Healthy Living", subStrand: "Nutrition and Athletic Performance", topic: "Balanced diets, hydration, and meal timing for physical activities", indicatorText: "Plan an energy-rich pre-match diet using local Ghanaian food commodities.", resources: "Food pyramid charts, water bottles", assessment: "Meal plan assignment" },
      { strand: "Health & Healthy Living", subStrand: "Safety and First Aid in Sports", topic: "Managing sprains, cramps, cuts, and the R.I.C.E protocol", indicatorText: "Apply Rest, Ice, Compression, Elevation for sports soft tissue injuries.", resources: "First aid box, crepe bandages, ice packs", assessment: "First aid simulation drill" },
      { strand: "Health & Healthy Living", subStrand: "Substance Abuse Prevention", topic: "Dangers of performance-enhancing drugs and alcohol in sport", indicatorText: "Explain health hazards and ethical penalties of doping in athletics.", resources: "Anti-doping posters, case study leaflets", assessment: "Substance abuse awareness quiz" },
      { strand: "End of Term", subStrand: "Terminal Evaluation", topic: "Comprehensive Practical and Theory Examination", indicatorText: "Assess full PHE syllabus competency and fitness progression.", resources: "Score sheets and exam papers", assessment: "Terminal Examination" },
      { strand: "Post Review", subStrand: "Inter-House Sports Festival", topic: "School sports day and athletics trials", indicatorText: "Apply rules of competition with high sportsmanship standards.", resources: "Sports field markers, medals, flags", assessment: "Sportsmanship & event score" }
    ];
    return pheTopics.slice(0, termWeeks);
  }

  // 12. FRENCH
  if (subLower.includes('french') || subLower.includes('français')) {
    const frTopics: TopicTemplate[] = [
      { strand: "Salutations et Présentations", subStrand: "Les Salutations", topic: "Saluer et prendre congé (Bonjour, Bonsoir, Au revoir)", indicatorText: "Saluer poliment selon le moment de la journée.", resources: "Flashcards de salutations, enregistrements audio", assessment: "Dialogue oral de salutation" },
      { strand: "Salutations et Présentations", subStrand: "Se Présenter", topic: "Nom, prénom, âge, et nationalité (Je m'appelle, J'ai... ans)", indicatorText: "Présenter son identité complète en français.", resources: "Cartes d'identité factices, fiches de présentation", assessment: "Fiche d'identité écrite et orale" },
      { strand: "Ma Famille et Mes Amis", subStrand: "Les Membres de la Famille", topic: "Le père, la mère, le frère, la sœur, les grands-parents", indicatorText: "Identifier et nommer les membres de sa famille en français.", resources: "Arbre généalogique illustré, photos", assessment: "Description de l'arbre généalogique" },
      { strand: "Ma Famille et Mes Amis", subStrand: "La Description Physique", topic: "Les adjectifs qualificatifs (grand, petit, mince, gentil)", indicatorText: "Décrire un ami ou une amie en utilisant des phrases simples.", resources: "Planches illustrées de personnages", assessment: "Exercice de description écrite" },
      { strand: "L'École et La Classe", subStrand: "Les Objets de la Classe", topic: "Le stylo, le livre, le cahier, la table, le tableau", indicatorText: "Nommer les fournitures scolaires avec les articles définis/indéfinis.", resources: "Objets réels de la classe, étiquettes", assessment: "Jeu d'identification des objets" },
      { strand: "Mid-Term Review", subStrand: "Révision et Évaluation", topic: "Évaluation de Mi-Trimestre (Oral et Écrit)", indicatorText: "Vérifier l'acquisition du vocabulaire de base.", resources: "Feuilles d'examen", assessment: "Examen de Mi-Trimestre" },
      { strand: "L'École et La Classe", subStrand: "Les Matières Scolaires et L'Heure", topic: "Les matières préférées et demander l'heure (Quelle heure est-il?)", indicatorText: "Exprimer ses préférences scolaires et lire l'heure simple.", resources: "Horloge pédagogique, emploi du temps en français", assessment: "Test de lecture de l'heure" },
      { strand: "Les Activités Quotidiennes", subStrand: "La Routine Journalière", topic: "Se réveiller, se laver, manger, aller à l'école", indicatorText: "Raconter sa journée à l'aide des verbes pronominaux usuels.", resources: "Bandes dessinées séquentielles", assessment: "Production de texte court sur la routine" },
      { strand: "La Nourriture et Les Achats", subStrand: "Les Aliments et Boissons", topic: "Les fruits, les légumes, le riz, le pain, l'eau", indicatorText: "Commander un repas simple et demander un prix (Combien coûte...?).", resources: "Menu de restaurant fictif, fausse monnaie", assessment: "Jeu de rôle au marché/restaurant" },
      { strand: "Les Loisirs et Les Sports", subStrand: "Les Jeux et Les Sports", topic: "Jouer au football, écouter de la musique, regarder la télévision", indicatorText: "Parler de ses loisirs préférés avec 'faire de' et 'jouer à'.", resources: "Images d'activités sportives", assessment: "Mini-sondage sur les loisirs" },
      { strand: "L'Environnement et La Ville", subStrand: "Demander Son Chemin", topic: "Tourner à gauche, à droite, tout droit, la maison, le marché", indicatorText: "Donner et suivre des directions simples dans la ville.", resources: "Plan de ville simplifié", assessment: "Orientation sur le plan de ville" },
      { strand: "End of Term", subStrand: "Évaluation Finale", topic: "Examen de Fin de Trimestre (Compréhension et Expression)", indicatorText: "Évaluer la compétence globale en français langue étrangère.", resources: "Copies d'examen imprimées", assessment: "Examen Terminal" },
      { strand: "Post Review", subStrand: "Atelier Théâtre", topic: "Saynètes et chansons françaises", indicatorText: "Jouer de courtes scènes de la vie quotidienne en français.", resources: "Accessoires simples de théâtre", assessment: "Performance théâtrale" }
    ];
    return frTopics.slice(0, termWeeks);
  }

  // 13. GHANAIAN LANGUAGE AND CULTURE
  if (subLower.includes('ghanaian') || subLower.includes('twi') || subLower.includes('fante') || 
      subLower.includes('ga') || subLower.includes('ewe') || subLower.includes('dagbani') || 
      subLower.includes('nzema') || subLower.includes('kasem') || subLower.includes('dagaare')) {
    const ghTopics: TopicTemplate[] = [
      { strand: "Oral Language", subStrand: "Listening & Speaking", topic: "Kasa Mmɔdenbɔ / Polite greetings and responses across times of day", indicatorText: "Demonstrate culturally appropriate traditional greetings and gestures.", resources: "Cultural picture charts, audio recordings", assessment: "Oral greeting role-play" },
      { strand: "Oral Language", subStrand: "Storytelling / Anansesɛm", topic: "Ananse folklore, riddles (Agyerekɔ), and traditional proverbs (Abɛbuo)", indicatorText: "Interpret moral values conveyed in Ghanaian folktales and proverbs.", resources: "Traditional folktale storybooks, drumming", assessment: "Folktale moral reflection test" },
      { strand: "Reading and Literature", subStrand: "Fluency & Comprehension", topic: "Reading indigenous prose passages with correct tonal accents", indicatorText: "Read fluently and answer comprehension questions accurately.", resources: "Printed Ghanaian language reading passages", assessment: "Reading fluency and comprehension quiz" },
      { strand: "Writing & Grammar", subStrand: "Orthography & Spelling", topic: "Vowels (nnyegyeɛ), consonants, and spelling rules in the language", indicatorText: "Apply correct vowel harmony and diacritic marks in word formation.", resources: "Alphabet charts, vowel harmony wheels", assessment: "Spelling and dictation exercise" },
      { strand: "Writing & Grammar", subStrand: "Nouns and Pronouns (Edin ne Edinhyɛnanmu)", topic: "Classes of nouns, pluralization, and pronoun agreement", indicatorText: "Identify noun classes and form plurals accurately in writing.", resources: "Noun flashcards, pluralization tables", assessment: "Grammar transformation worksheet" },
      { strand: "Mid-Term Review", subStrand: "Revision & Evaluation", topic: "Mid-Term Ghanaian Language Assessment", indicatorText: "Assess vocabulary, orthography, and oral cultural comprehension.", resources: "Test question papers", assessment: "Mid-Term Examination" },
      { strand: "Writing", subStrand: "Composition (Atwerɛ)", topic: "Writing descriptive paragraphs about our community festival", indicatorText: "Write an organized 3-paragraph composition adhering to language conventions.", resources: "Composition outline guides, vocabulary banks", assessment: "Composition draft review" },
      { strand: "Customs & Institutions", subStrand: "Naming Ceremonies (Ababadro / Dintoɔ)", topic: "Procedures, significance of items (water, alcohol), and Day Names", indicatorText: "Explain the cultural significance of traditional Ghanaian naming rituals.", resources: "Calabash, water, ceremonial cloth photos", assessment: "Naming ceremony procedure quiz" },
      { strand: "Customs & Institutions", subStrand: "Chieftaincy (Ahemanmu / Nhenfo)", topic: "Regalia, symbols of authority (Palaver, Stool, Linguist Staff)", indicatorText: "Describe the role of chiefs and queen mothers in community development.", resources: "Chieftaincy regalia charts, linguist staff pictures", assessment: "Chieftaincy institution essay" },
      { strand: "Customs & Institutions", subStrand: "Taboos & Totems (Akyiwadeɛ ne Akyeneboa)", topic: "Cultural preservation, environmental conservation through taboos", indicatorText: "Analyze how traditional taboos protected water bodies and sacred groves.", resources: "Sacred grove and river protection charts", assessment: "Taboos & environmental protection test" },
      { strand: "Literature", subStrand: "Traditional Poetry & Dirges (Akwadwum / Ayinwoma)", topic: "Appreciating appellations and rhythmic patterns in cultural poetry", indicatorText: "Recite and interpret poetic appellations of prominent figures.", resources: "Audio recordings of fontomfrom & appellations", assessment: "Poetry recitation performance" },
      { strand: "End of Term", subStrand: "Evaluation", topic: "Comprehensive Terminal Examination in Ghanaian Language", indicatorText: "Assess full term curriculum mastery in language and culture.", resources: "Printed test papers", assessment: "Terminal Examination" },
      { strand: "Post Review", subStrand: "Cultural Day Exhibition", topic: "Traditional proverbs and cultural wear display", indicatorText: "Exhibit cultural attire and explain meanings of traditional cloths.", resources: "Kente, Adinkra cloths, beads", assessment: "Cultural exhibition appraisal" }
    ];
    return ghTopics.slice(0, termWeeks);
  }

  // 14. SCIENCE / INTEGRATED SCIENCE (DEFAULT FOR SCIENCE)
  if (subLower.includes('sci')) {
    if (isPrimary) {
      const sciPrimary: TopicTemplate[] = [
        { strand: "Diversity of Matter", subStrand: "Living & Non-Living Things", topic: "Grouping materials and organisms", indicatorText: "Classify familiar objects and living organisms.", resources: "Plant specimens, picture flashcards, hand lenses", assessment: "Classification worksheet" },
        { strand: "Diversity of Matter", subStrand: "Materials & Mixtures", topic: "Solids, liquids and gases", indicatorText: "Demonstrate states of matter and reversible changes.", resources: "Water, ice, burner, plastic containers", assessment: "States of matter observation quiz" },
        { strand: "Cycles", subStrand: "Earth Science & Weather", topic: "Water cycle and rain formation", indicatorText: "Describe evaporation, condensation and precipitation.", resources: "Glass jar, warm water, ice cubes model", assessment: "Water cycle diagram labeling" },
        { strand: "Cycles", subStrand: "Life Cycle of Plants", topic: "Seed germination and seedling growth", indicatorText: "Observe and record seed germination stages.", resources: "Bean seeds, cotton wool, petri dishes", assessment: "Germination journal review" },
        { strand: "Systems", subStrand: "The Human Body", topic: "External parts and sense organs", indicatorText: "Identify functions of major human sensory organs.", resources: "Anatomy charts, mirror, sensory objects", assessment: "Sense organ matching test" },
        { strand: "Mid-Term Review", subStrand: "Revision", topic: "Mid-Term Assessment & Pacing Check", indicatorText: "Consolidate learning from Weeks 1-5.", resources: "Past exam sheets", assessment: "Mid-Term Written Examination" },
        { strand: "Systems", subStrand: "Solar System", topic: "Sun, Earth and Moon", indicatorText: "Describe the relationship between Earth and Sun.", resources: "Globe, flashlight, orbital model", assessment: "Day/night simulation practical" },
        { strand: "Energy", subStrand: "Sources of Energy", topic: "Renewable vs non-renewable energy", indicatorText: "Identify common energy sources in the community.", resources: "Solar torch, battery cells, firewood samples", assessment: "Energy sources table" },
        { strand: "Energy", subStrand: "Electricity & Circuits", topic: "Simple electrical circuits and bulbs", indicatorText: "Construct a functioning series circuit.", resources: "Connecting wires, dry cells, switch, LED", assessment: "Circuit assembly practical" },
        { strand: "Forces & Movement", subStrand: "Types of Forces", topic: "Pushes, pulls, friction and gravity", indicatorText: "Demonstrate effects of friction on rough surfaces.", resources: "Toy cars, ramps, sandpaper, smooth tiles", assessment: "Friction measurement exercise" },
        { strand: "Humans & Environment", subStrand: "Personal Hygiene & Sanitation", topic: "Preventing diseases and hand hygiene", indicatorText: "Demonstrate proper handwashing and water safety.", resources: "Soap, clean water, hygiene posters", assessment: "Hygiene checklist practical" },
        { strand: "End of Term", subStrand: "Evaluation", topic: "Terminal Examination & Reporting", indicatorText: "Assess full term science mastery.", resources: "Printed test papers", assessment: "Terminal Examination" },
        { strand: "Post Review", subStrand: "Science Fair & Discovery", topic: "Junior science project discovery clinic", indicatorText: "Demonstrate curiosity through simple science models.", resources: "Science fair project materials", assessment: "Science project badge" }
      ];
      return sciPrimary.slice(0, termWeeks);
    } else {
      const sciJHS: TopicTemplate[] = [
        { strand: "Diversity of Matter", subStrand: "Elements, Compounds & Mixtures", topic: "Atomic structure and chemical symbols", indicatorText: "Distinguish between pure substances and mixtures.", resources: "Periodic table chart, molecular model kit", assessment: "Chemical formula quiz" },
        { strand: "Diversity of Matter", subStrand: "Acids, Bases & Salts", topic: "pH scale, neutralization and indicators", indicatorText: "Test household substances using litmus paper.", resources: "Litmus paper, lemon juice, soap, vinegar", assessment: "pH lab practical report" },
        { strand: "Cycles", subStrand: "Biogeochemical Cycles", topic: "Carbon and Nitrogen cycles", indicatorText: "Explain role of decomposers in nutrient cycles.", resources: "Nutrient cycle wall charts", assessment: "Cycle flowchart exercise" },
        { strand: "Cycles", subStrand: "Life Cycle of Vectors", topic: "Mosquito and housefly life cycles", indicatorText: "Propose control measures for vector diseases.", resources: "Vector life cycle diagrams, specimen jars", assessment: "Vector control plan proposal" },
        { strand: "Systems", subStrand: "Human Reproductive & Digestive Systems", topic: "Organ systems and health maintenance", indicatorText: "Identify organs of digestive and reproductive systems.", resources: "Anatomical models, video slides", assessment: "System organ matching quiz" },
        { strand: "Mid-Term Review", subStrand: "Revision", topic: "Mid-Term Assessment & Pacing Check", indicatorText: "Consolidate learning from Weeks 1-5.", resources: "Past exam sheets", assessment: "Mid-Term Written Examination" },
        { strand: "Systems", subStrand: "Ecosystems & Biodiversity", topic: "Food chains, webs and energy pyramids", indicatorText: "Construct food webs for terrestrial and aquatic ecosystems.", resources: "Organism cards, yarn web model", assessment: "Food web design project" },
        { strand: "Energy", subStrand: "Energy Transformations", topic: "Law of conservation of energy & renewable energy", indicatorText: "Calculate potential and kinetic energy in simple setups.", resources: "Pendulum, ramp, solar cell demo", assessment: "Energy calculation worksheet" },
        { strand: "Energy", subStrand: "Electricity & Magnetism", topic: "Ohm's law, magnetism and electric motors", indicatorText: "Investigate magnetic fields and electric circuit laws.", resources: "Bar magnets, iron filings, ammeter, voltmeter", assessment: "Circuit measurement test" },
        { strand: "Humans & Environment", subStrand: "Climate Change & Sanitation", topic: "Global warming, deforestation and waste recycling", indicatorText: "Analyze impacts of human activities on climate.", resources: "Climate charts, case study articles", assessment: "Environmental essay & plan" },
        { strand: "End of Term", subStrand: "Evaluation", topic: "Terminal Examination & Assessment", indicatorText: "Assess full GES NaCCA syllabus mastery.", resources: "Printed test papers", assessment: "Terminal Examination" },
        { strand: "Post Exam", subStrand: "Remedial & Script Review", topic: "Item analysis of terminal exam", indicatorText: "Remediate areas with low performance.", resources: "Exam item analysis sheets", assessment: "Remedial assignment" }
      ];
      return sciJHS.slice(0, termWeeks);
    }
  }

  // 15. SENIOR HIGH SCHOOL (SHS) OR SPECIALIZED ELECTIVES FALLBACK
  const genericTopics: TopicTemplate[] = [
    { strand: `${subject} Foundations`, subStrand: "Core Principles & Overview", topic: `Fundamental theories and concepts in ${subject}`, indicatorText: `Explain introductory framework and scope of ${subject}.`, resources: "Curriculum guide, charts, reference textbooks", assessment: "Diagnostic worksheet & discussion" },
    { strand: `${subject} Foundations`, subStrand: "Methodologies & Tools", topic: `Essential techniques and tools of ${subject}`, indicatorText: "Apply analytical techniques to resolve introductory scenarios.", resources: "Activity cards, standard reference notes", assessment: "Structured practice exercise" },
    { strand: "Applied Concepts", subStrand: "Analytical Frameworks", topic: `In-depth examination of core themes in ${subject}`, indicatorText: "Analyze case scenarios and categorize key elements accurately.", resources: "Case study prints, graphic organizers", assessment: "Case study presentation" },
    { strand: "Applied Concepts", subStrand: "Empirical Studies", topic: `Data collection and practical observations in ${subject}`, indicatorText: "Synthesize findings using standard disciplinary models.", resources: "Data tables, reference handouts", assessment: "Data synthesis task" },
    { strand: "Core Processes", subStrand: "Operational Mechanisms", topic: `Step-by-step processes and dynamics in ${subject}`, indicatorText: "Demonstrate command of core procedures and systems.", resources: "Process flowcharts, demonstration kits", assessment: "Process workflow quiz" },
    { strand: "Mid-Term Review", subStrand: "Revision & Progress Check", topic: "Mid-Term Syllabus Assessment & Pacing Check", indicatorText: "Consolidate learning competencies from Weeks 1-5.", resources: "Mid-term question sheets", assessment: "Mid-Term Examination" },
    { strand: "Advanced Principles", subStrand: "Higher Order Applications", topic: `Complex problem solving and critical analysis in ${subject}`, indicatorText: "Formulate strategic solutions for multi-faceted problems.", resources: "Problem set worksheets", assessment: "Timed analytical test" },
    { strand: "Advanced Principles", subStrand: "Policy & Contemporary Trends", topic: `Contemporary Ghanaian and global developments in ${subject}`, indicatorText: "Evaluate local implications and propose modern best practices.", resources: "Current periodicals, case reports", assessment: "Policy analysis write-up" },
    { strand: "Integration", subStrand: "Cross-Curricular Synthesis", topic: `Connecting ${subject} to sustainable national development in Ghana`, indicatorText: "Articulate societal value and sustainable development impact.", resources: "Ghana SDG charts, project templates", assessment: "Reflective essay & rubric" },
    { strand: "Practical Application", subStrand: "Applied Project Work", topic: `Collaborative research or practical execution in ${subject}`, indicatorText: "Execute group project following standardized rubric.", resources: "Project materials, digital resources", assessment: "Group project presentation" },
    { strand: "Review & Revision", subStrand: "Curriculum Consolidation", topic: "Comprehensive term review and examination techniques", indicatorText: "Demonstrate holistic mastery across all syllabus strands.", resources: "Comprehensive past questions", assessment: "Mock practice test" },
    { strand: "End of Term", subStrand: "Evaluation", topic: "Terminal Examination & Assessment", indicatorText: `Assess complete term syllabus competencies in ${subject}.`, resources: "Standardized test papers", assessment: "Terminal Examination" },
    { strand: "Post Review", subStrand: "Remedial & Guidance", topic: "Item analysis and remedial interventions", indicatorText: "Consolidate areas of academic growth for the next term.", resources: "Performance item charts", assessment: "Personal improvement plan" }
  ];

  return genericTopics.slice(0, termWeeks);
};
