import { TermlyOutline } from '../types';

// ─────────────────────────────────────────────────────
// Official NaCCA / GES National Pre-loaded Schemes of Work
// Standards-Based Curriculum (SBC) for KG & Primary (Basic 1–6)
// Common Core Programme (CCP) for Junior High School (Basic 7–9 / JHS 1–3)
// Covering Terms 1, 2, and 3 across all core national subjects.
// ─────────────────────────────────────────────────────

export const NACCA_SCHEMES: Record<string, TermlyOutline> = {

  // ═══════════════════════════════════════════════════
  //  KINDERGARTEN (KG 1 & KG 2)
  // ═══════════════════════════════════════════════════

  "English_KG1_Term1": {
    weeks: [
      { week_number: "Week 1", topic: "Oral Language: All About Me", sub_topics: ["My name and identity", "Parts of my body", "Greetings & polite words"], objectives: ["Say and recognise own name", "Identify basic body parts", "Use simple greetings"] },
      { week_number: "Week 2", topic: "Oral Language: My Family", sub_topics: ["Family members", "Roles of father, mother, and children"], objectives: ["Name immediate family members", "Describe roles in the home"] },
      { week_number: "Week 3", topic: "Oral Language: My School Environment", sub_topics: ["Classroom objects", "People who work in our school"], objectives: ["Identify school objects (pencil, book, desk)", "Identify teacher and classmates"] },
      { week_number: "Week 4", topic: "Phonics & Pre-Reading: Environmental Sounds", sub_topics: ["Loud and soft sounds", "Animal and vehicle sounds"], objectives: ["Distinguish between loud and quiet sounds", "Imitate sounds from the environment"] },
      { week_number: "Week 5", topic: "Phonics: Rhymes and Letter Sounds (a, b, c)", sub_topics: ["Action rhymes", "Initial sounds /a/ and /b/"], objectives: ["Recite rhymes with actions", "Identify objects starting with /a/ and /b/"] },
      { week_number: "Week 6", topic: "Colours and Shapes Around Us", sub_topics: ["Primary colours (Red, Yellow, Blue)", "Circle and Square"], objectives: ["Identify primary colours", "Identify circle and square shapes"] },
      { week_number: "Week 7", topic: "Storytelling: Listening & Picture Talk", sub_topics: ["Looking at picture books", "Predicting what happens next"], objectives: ["Listen attentively to stories", "Talk about pictures in a book"] },
      { week_number: "Week 8", topic: "Pre-Writing Skills: Scribbling and Tracing", sub_topics: ["Holding pencil with tripod grip", "Tracing straight and wavy lines"], objectives: ["Develop fine motor grip", "Trace lines from left to right"] },
      { week_number: "Week 9", topic: "Healthy Habits & Cleanliness", sub_topics: ["Washing hands", "Brushing teeth", "Dressing neatly"], objectives: ["Demonstrate proper handwashing", "State reasons for personal hygiene"] },
      { week_number: "Week 10", topic: "Revision, Practical Assessment & Showcase", sub_topics: ["Review songs, rhymes, and vocabulary", "Show and tell"], objectives: ["Demonstrate oral expression and vocabulary recall"] }
    ]
  },

  "English_KG1_Term2": {
    weeks: [
      { week_number: "Week 1", topic: "Oral Language: Domestic Animals & Pets", sub_topics: ["Dogs, cats, goats, fowls", "Care for animals"], objectives: ["Name common domestic animals", "Describe how we care for pets"] },
      { week_number: "Week 2", topic: "Oral Language: Wild Animals & Birds", sub_topics: ["Lions, elephants, birds", "Animal sounds & habitats"], objectives: ["Identify wild animals and birds", "Imitate animal movements and sounds"] },
      { week_number: "Week 3", topic: "Phonics: Letter Sounds (d, e, f, g)", sub_topics: ["Sound identification", "Matching sounds to picture cards"], objectives: ["Produce sounds /d/, /e/, /f/, /g/", "Match sounds to pictures"] },
      { week_number: "Week 4", topic: "Phonics: Letter Sounds (h, i, j, k)", sub_topics: ["Sound recognition", "Singing phonics songs"], objectives: ["Recognise letters h to k", "Pronounce initial sounds correctly"] },
      { week_number: "Week 5", topic: "Pre-Reading: Identifying Common Signs", sub_topics: ["Traffic light colours", "School and hospital signs"], objectives: ["Explain meanings of red, yellow, and green lights", "Identify familiar signs"] },
      { week_number: "Week 6", topic: "Writing Skills: Tracing Curves & Circles", sub_topics: ["Tracing circles and loops", "Forming letters a, c, d"], objectives: ["Draw anti-clockwise circles", "Trace simple letter shapes"] },
      { week_number: "Week 7", topic: "Story Time: Traditional Ghanaian Tales", sub_topics: ["Ananse stories", "Moral lessons in stories"], objectives: ["Listen and retell simple events in Ananse stories", "State simple moral lessons"] },
      { week_number: "Week 8", topic: "Oral Language: Food We Eat", sub_topics: ["Healthy fruits and vegetables", "Local Ghanaian dishes"], objectives: ["Name fruits (mango, banana, orange)", "Identify healthy food choices"] },
      { week_number: "Week 9", topic: "Speaking: Asking for Permission & Saying Thank You", sub_topics: ["Please, Thank You, Excuse Me, Sorry", "Polite classroom manners"], objectives: ["Use polite words in daily communication"] },
      { week_number: "Week 10", topic: "Revision & Termly Exhibition", sub_topics: ["Review phonics cards", "Story presentation"], objectives: ["Demonstrate speaking and pre-writing milestones"] }
    ]
  },

  "English_KG1_Term3": {
    weeks: [
      { week_number: "Week 1", topic: "Oral Language: Plants & Flowers in Our Community", sub_topics: ["Trees, grass, and flowering plants", "Watering plants"], objectives: ["Identify plants around the school", "Explain why plants need water"] },
      { week_number: "Week 2", topic: "Phonics: Letter Sounds (l, m, n, o, p)", sub_topics: ["Sound blending", "Initial sound matching"], objectives: ["Pronounce sounds /l/, /m/, /n/, /o/, /p/", "Find objects starting with target sounds"] },
      { week_number: "Week 3", topic: "Phonics: Letter Sounds (q, r, s, t, u)", sub_topics: ["Alphabet train song", "Tracing letters in sand tray"], objectives: ["Recognise letters q to u", "Trace letters using tactile materials"] },
      { week_number: "Week 4", topic: "Phonics: Letter Sounds (v, w, x, y, z)", sub_topics: ["Completing alphabet sounds", "A-Z phonics chart"], objectives: ["Recite full letter sounds a–z", "Identify letter symbols"] },
      { week_number: "Week 5", topic: "Writing: Writing First Name", sub_topics: ["Recognising name card", "Tracing and copying own name"], objectives: ["Identify own name card", "Write first name legibly"] },
      { week_number: "Week 6", topic: "Oral Language: Vehicles & Transportation", sub_topics: ["Cars, buses, aeroplanes, boats", "Road safety for children"], objectives: ["Name modes of transport", "Demonstrate safe road crossing"] },
      { week_number: "Week 7", topic: "Reading Readiness: Simple CVC Word Reading", sub_topics: ["Two-letter words (at, in, on)", "Three-letter words (cat, mat, pin)"], objectives: ["Blend two and three letter sounds to read words"] },
      { week_number: "Week 8", topic: "Speaking & Listening: Role Play & Drama", sub_topics: ["Doctor and patient", "Teacher and pupils", "Market seller"], objectives: ["Participate in dramatic play using spoken language"] },
      { week_number: "Week 9", topic: "Rhymes, Songs & Poetry Recitation", sub_topics: ["Reciting simple poems", "Singing patriotic school songs"], objectives: ["Recite nursery rhymes with rhythmic clapping"] },
      { week_number: "Week 10", topic: "End of Year Review & Transition Assessment", sub_topics: ["Comprehensive phonics and vocabulary review", "KG2 readiness check"], objectives: ["Demonstrate foundational literacy readiness for KG2"] }
    ]
  },

  "Mathematics_KG1_Term1": {
    weeks: [
      { week_number: "Week 1", topic: "Pre-Number: Sorting by Colour & Size", sub_topics: ["Grouping red, blue, and yellow items", "Big and small objects"], objectives: ["Sort physical objects by colour", "Classify objects by size"] },
      { week_number: "Week 2", topic: "Matching and One-to-One Correspondence", sub_topics: ["Pairing cups and saucers", "Matching equal sets"], objectives: ["Match objects that go together", "Establish one-to-one correspondence"] },
      { week_number: "Week 3", topic: "Comparing Quantities: More, Less, Same", sub_topics: ["Comparing heaps of counters", "Equal collections"], objectives: ["Identify groups with more, less, or same objects"] },
      { week_number: "Week 4", topic: "Counting Quantities 1 to 5", sub_topics: ["Rote counting 1–5", "Counting bottle tops, blocks, fingers"], objectives: ["Count orally from 1 to 5", "Count up to 5 physical objects"] },
      { week_number: "Week 5", topic: "Number Recognition & Writing (1, 2, 3)", sub_topics: ["Sandpaper numeral tracing", "Forming numerals 1, 2, 3"], objectives: ["Recognise numerals 1, 2, 3", "Trace and write numerals 1, 2, 3"] },
      { week_number: "Week 6", topic: "Number Recognition & Writing (4, 5)", sub_topics: ["Matching numeral cards to object sets", "Writing 4 and 5"], objectives: ["Recognise numerals 4 and 5", "Write numerals 4 and 5"] },
      { week_number: "Week 7", topic: "2D Shapes: Circle and Square", sub_topics: ["Identifying circles (wheels, clock)", "Identifying squares (boxes)"], objectives: ["Identify and name circles and squares in the classroom"] },
      { week_number: "Week 8", topic: "2D Shapes: Triangle and Rectangle", sub_topics: ["Identifying triangles and doors (rectangles)", "Shape collage"], objectives: ["Distinguish triangles from rectangles"] },
      { week_number: "Week 9", topic: "Measurement: Length (Long vs Short)", sub_topics: ["Comparing lengths of pencils and sticks", "Tall and short children"], objectives: ["Use vocabulary: long, short, tall"] },
      { week_number: "Week 10", topic: "Revision & Practical Assessment", sub_topics: ["Counting games", "Shape sorting assessment"], objectives: ["Demonstrate mastery of early number and spatial concepts"] }
    ]
  },

  "Mathematics_KG1_Term2": {
    weeks: [
      { week_number: "Week 1", topic: "Counting Numbers 1 to 10", sub_topics: ["Rote counting to 10", "Counting concrete objects up to 10"], objectives: ["Count fluently from 1 to 10", "Count 10 objects accurately"] },
      { week_number: "Week 2", topic: "Numeral Writing (6, 7, 8)", sub_topics: ["Tracing and copying numerals 6, 7, 8", "Number-quantity matching"], objectives: ["Write numerals 6, 7, 8 correctly", "Match numerals to quantities"] },
      { week_number: "Week 3", topic: "Numeral Writing (9, 10)", sub_topics: ["Writing 9 and 10", "Representing ten as a full frame"], objectives: ["Write 9 and 10", "Understand that 10 is 1 ten and 0 ones"] },
      { week_number: "Week 4", topic: "Number Bonds up to 5", sub_topics: ["Splitting 5 counters into 2 groups", "3 and 2 makes 5; 4 and 1 makes 5"], objectives: ["Find number combinations that make 5 using concrete objects"] },
      { week_number: "Week 5", topic: "Concept of Zero (0)", sub_topics: ["Empty basket / empty set", "Writing numeral 0"], objectives: ["Understand zero means none or empty", "Write numeral 0"] },
      { week_number: "Week 6", topic: "Patterns and Sequences (AB and AAB)", sub_topics: ["Colour patterns (Red-Blue-Red-Blue)", "Shape patterns"], objectives: ["Identify and extend simple repeating patterns"] },
      { week_number: "Week 7", topic: "Measurement: Weight (Heavy vs Light)", sub_topics: ["Lifting heavy and light objects", "Using a simple seesaw / balance"], objectives: ["Compare objects by weight using heavy and light"] },
      { week_number: "Week 8", topic: "Measurement: Capacity (Full vs Empty)", sub_topics: ["Filling cups with water / sand", "Full, half-full, empty"], objectives: ["Describe containers as full, half-full, or empty"] },
      { week_number: "Week 9", topic: "Positional Language: Inside, Outside, On, Under", sub_topics: ["In front of, behind, under the table", "Following movement directions"], objectives: ["Use spatial words accurately in classroom games"] },
      { week_number: "Week 10", topic: "Term 2 Review & Practical Assessment", sub_topics: ["Counting 1–10 challenge", "Pattern creation"], objectives: ["Demonstrate Term 2 numeracy skills"] }
    ]
  },

  "Mathematics_KG1_Term3": {
    weeks: [
      { week_number: "Week 1", topic: "Counting Numbers 1 to 20", sub_topics: ["Rote counting to 20", "Counting sets of up to 20 objects"], objectives: ["Count aloud from 1 to 20", "Count 20 items with one-to-one touch"] },
      { week_number: "Week 2", topic: "Simple Addition: Combining Sets within 5", sub_topics: ["Putting two groups together", "Using real fruits and blocks"], objectives: ["Combine two groups of objects and count total (up to 5)"] },
      { week_number: "Week 3", topic: "Simple Subtraction: Taking Away within 5", sub_topics: ["Taking away objects from a set", "'How many are left?'"], objectives: ["Remove objects from a set and determine remainder"] },
      { week_number: "Week 4", topic: "Ordinal Numbers (1st, 2nd, 3rd)", sub_topics: ["Running race positions", "First, second, third in line"], objectives: ["Identify positions of objects up to 3rd"] },
      { week_number: "Week 5", topic: "3D Shapes: Sphere and Cube", sub_topics: ["Balls (spheres) and boxes/dice (cubes)", "Rolling vs stacking"], objectives: ["Identify spheres and cubes in the environment", "Test which shapes roll and slide"] },
      { week_number: "Week 6", topic: "Measurement: Time & Daily Routines", sub_topics: ["Day and night", "Morning, afternoon, bedtime"], objectives: ["Associate activities with morning, afternoon, and night"] },
      { week_number: "Week 7", topic: "Money: Identifying Ghanaian Coins", sub_topics: ["10 pesewas, 20 pesewas, 50 pesewas, 1 Cedi coin", "Shopping role play"], objectives: ["Recognise Ghanaian coins", "Simulate buying and selling in class shop"] },
      { week_number: "Week 8", topic: "Data: Simple Pictorial Charting", sub_topics: ["Counting favourite fruits of boys and girls", "Picture graphs"], objectives: ["Represent simple data using object pictures"] },
      { week_number: "Week 9", topic: "Problem Solving with Concrete Materials", sub_topics: ["Story sums using fingers and counters"], objectives: ["Solve real-life early math problems"] },
      { week_number: "Week 10", topic: "End of Year Assessment & KG2 Readiness", sub_topics: ["Comprehensive math skills check", "Numeracy game contest"], objectives: ["Demonstrate foundation mastery for KG2 mathematics"] }
    ]
  },

  // ═══════════════════════════════════════════════════
  //  PRIMARY 1 (BASIC 1)
  // ═══════════════════════════════════════════════════

  "Computing_P1_Term1": {
    weeks: [
      { week_number: "Week 1", topic: "Introduction to Technology Around Us", sub_topics: ["What is a machine?", "Simple tools in the home (scissors, clock, phone)"], objectives: ["Explain what a tool or machine does", "Identify machines used at home and school"] },
      { week_number: "Week 2", topic: "What is a Computer?", sub_topics: ["Definition of a computer as an electronic machine", "Uses of computers in daily life"], objectives: ["Define a computer in simple words", "State 3 places where computers are used (school, hospital, bank)"] },
      { week_number: "Week 3", topic: "Basic Parts of a Desktop Computer", sub_topics: ["Monitor, System Unit, Keyboard, Mouse"], objectives: ["Point to and name the 4 basic parts of a computer"] },
      { week_number: "Week 4", topic: "The Monitor (Screen)", sub_topics: ["Function of monitor as a display screen", "Turning monitor on/off"], objectives: ["State the function of the monitor", "Identify power button on monitor"] },
      { week_number: "Week 5", topic: "The System Unit (CPU Box)", sub_topics: ["The brain/heart of the computer", "Power switch on system unit"], objectives: ["Identify system unit", "Locate power button"] },
      { week_number: "Week 6", topic: "The Computer Keyboard", sub_topics: ["What is a keyboard used for?", "Alphabet keys and Number keys"], objectives: ["Explain that keyboard is used for typing", "Locate letters and numbers on keyboard"] },
      { week_number: "Week 7", topic: "The Computer Mouse", sub_topics: ["Parts of a mouse (Left button, Right button, Wire/Body)", "Holding the mouse"], objectives: ["Demonstrate correct hand grip on a mouse", "Identify left and right buttons"] },
      { week_number: "Week 8", topic: "Mouse Actions: Clicking and Moving Pointer", sub_topics: ["Moving mouse on pad", "Single clicking and double clicking"], objectives: ["Move mouse pointer on screen", "Perform single click"] },
      { week_number: "Week 9", topic: "Computer Lab Rules & Safety", sub_topics: ["No food or water near computers", "Sitting upright", "Walking quietly"], objectives: ["State 3 safety rules in the ICT laboratory"] },
      { week_number: "Week 10", topic: "Revision & Practical Hands-on Assessment", sub_topics: ["Identifying parts on live computer", "Mouse movement games"], objectives: ["Demonstrate practical identification of computer parts"] }
    ]
  },

  "Computing_P1_Term2": {
    weeks: [
      { week_number: "Week 1", topic: "Starting and Shutting Down a Computer", sub_topics: ["Steps to turn on a computer", "Steps to turn off safely"], objectives: ["Follow steps to boot a computer", "Follow proper shutdown procedure"] },
      { week_number: "Week 2", topic: "The Desktop Environment", sub_topics: ["Desktop screen, wallpaper, icons", "Taskbar at the bottom"], objectives: ["Identify desktop icons and taskbar"] },
      { week_number: "Week 3", topic: "Keyboard Skills: The Spacebar & Enter Key", sub_topics: ["Function of Spacebar (leaving spaces)", "Function of Enter Key (new line)"], objectives: ["Use Spacebar to separate words", "Use Enter key to move to next line"] },
      { week_number: "Week 4", topic: "Keyboard Skills: Backspace & Delete Keys", sub_topics: ["Correcting mistakes while typing", "Backspace vs Delete"], objectives: ["Use Backspace to erase typed characters"] },
      { week_number: "Week 5", topic: "Introduction to Typing: WordPad / Notepad", sub_topics: ["Opening a simple text editor", "Typing own name and age"], objectives: ["Open a text program", "Type letters and numbers legibly"] },
      { week_number: "Week 6", topic: "Introduction to MS Paint: The Canvas & Brushes", sub_topics: ["Opening MS Paint", "Selecting brush tools and colours"], objectives: ["Launch drawing program", "Select brush tool and draw freely"] },
      { week_number: "Week 7", topic: "Drawing Basic Shapes in Paint", sub_topics: ["Rectangle tool, Oval/Circle tool, Line tool", "Filling shapes with colour"], objectives: ["Draw shapes in Paint", "Use Paint Bucket tool to fill colours"] },
      { week_number: "Week 8", topic: "Connecting Peripherals: Speakers & Headphones", sub_topics: ["Sound output devices", "Listening to educational audio safely"], objectives: ["Identify speakers and headphones", "Explain why we do not use loud volumes"] },
      { week_number: "Week 9", topic: "Taking Care of Computers", sub_topics: ["Covering with dust covers", "Cleaning with dry cloth", "No magnets"], objectives: ["Demonstrate proper cleaning and care of computer equipment"] },
      { week_number: "Week 10", topic: "Term 2 Practical Project & Exam Review", sub_topics: ["Draw a house in MS Paint", "Type a 2-line sentence"], objectives: ["Demonstrate basic typing and drawing skills"] }
    ]
  },

  "Computing_P1_Term3": {
    weeks: [
      { week_number: "Week 1", topic: "Storage Devices: Saving Our Work", sub_topics: ["What is saving?", "Pen drive / USB Flash drive and Hard disk"], objectives: ["Explain why we save files", "Identify a USB flash drive"] },
      { week_number: "Week 2", topic: "Laptops vs Desktop Computers", sub_topics: ["Differences between laptops and desktops", "Touchpad on laptop"], objectives: ["Compare portable laptops with desktop computers"] },
      { week_number: "Week 3", topic: "Smartphones & Tablets as Computers", sub_topics: ["Touchscreen controls (tap, swipe)", "Educational apps on tablets"], objectives: ["Identify tablets and smartphones as computing devices"] },
      { week_number: "Week 4", topic: "Printers: Turning Softcopy to Hardcopy", sub_topics: ["What is a printer?", "Difference between screen picture and printed paper"], objectives: ["Explain the function of a printer", "Define paper printout (hardcopy)"] },
      { week_number: "Week 5", topic: "Educational Games for Learning", sub_topics: ["Math and spelling puzzle games", "Hand-eye coordination"], objectives: ["Navigate an educational game using keyboard and mouse"] },
      { week_number: "Week 6", topic: "Introduction to Internet Concepts", sub_topics: ["What is the Internet (connecting people globally)", "Watching learning videos"], objectives: ["Understand that internet connects computers worldwide"] },
      { week_number: "Week 7", topic: "Cyber Safety for Young Learners", sub_topics: ["Asking parent/teacher before going online", "Not sharing personal photos with strangers"], objectives: ["State 2 safety rules when using connected devices"] },
      { week_number: "Week 8", topic: "Creating a Digital Greeting Card in Paint", sub_topics: ["Combining text and shapes", "Adding cheerful colours"], objectives: ["Create and save a simple greeting card"] },
      { week_number: "Week 9", topic: "Typing Numbers & Capital Letters (Shift & Caps Lock)", sub_topics: ["Using Caps Lock for UPPERCASE", "Typing phone numbers"], objectives: ["Type uppercase and lowercase letters accurately"] },
      { week_number: "Week 10", topic: "End of Year Review & Practical Assessment", sub_topics: ["Full computer skills review", "Practical test"], objectives: ["Demonstrate Primary 1 computing mastery"] }
    ]
  },

  // ═══════════════════════════════════════════════════
  //  PRIMARY 3 (BASIC 3) — DIRECT MATCH TO USER EXAM
  // ═══════════════════════════════════════════════════

  "Computing_P3_Term1": {
    weeks: [
      { week_number: "Week 1", topic: "Components of a Computer System", sub_topics: ["Hardware vs Software definitions", "System unit, Monitor, Keyboard, Mouse"], objectives: ["Distinguish between computer hardware and software", "List the 4 primary hardware components"] },
      { week_number: "Week 2", topic: "Input Devices: The Computer Mouse in Detail", sub_topics: ["Parts of a mouse (Left button, Right button, Scroll wheel, Body)", "Single click, Double click, Right click, Drag and Drop"], objectives: ["Identify and label parts of a computer mouse", "Demonstrate right-click and drag-and-drop operations"] },
      { week_number: "Week 3", topic: "Input Devices: Advanced Keyboard Keys", sub_topics: ["Alphanumeric keys", "Modifier keys (Shift, Ctrl, Alt)", "Function keys (F1–F12)", "Arrow/Navigation keys"], objectives: ["Locate and explain functions of Shift, Enter, Caps Lock, and Arrow keys"] },
      { week_number: "Week 4", topic: "Output Devices: Monitors and Printers", sub_topics: ["Types of monitors (LCD, LED)", "Types of printers (Laser, Inkjet, Dot Matrix)", "Softcopy vs Hardcopy"], objectives: ["Differentiate softcopy on monitor from hardcopy on paper", "Identify printer types"] },
      { week_number: "Week 5", topic: "Output Devices: Audio (Speakers & Headphones)", sub_topics: ["Functions of speakers", "Safe listening volumes", "Projectors"], objectives: ["Explain how audio output works", "State safety precautions with headphones"] },
      { week_number: "Week 6", topic: "Storage Devices: Primary and Secondary Storage", sub_topics: ["Hard disk drive (HDD / SSD)", "Removable storage: USB Flash Drive, CD/DVD, Memory Card"], objectives: ["Classify internal vs external storage media", "Explain storage capacity in simple terms"] },
      { week_number: "Week 7", topic: "Health and Safety in Using ICT Tools", sub_topics: ["Ergonomic sitting posture", "Preventing eye strain", "Managing electrical cables in the lab"], objectives: ["Demonstrate correct ergonomic sitting posture", "State 3 health risks of prolonged computer use"] },
      { week_number: "Week 8", topic: "The Operating System & Desktop Interface", sub_topics: ["Role of OS (Windows)", "Desktop icons, Start Menu, Taskbar, Notification Area"], objectives: ["Explain the role of the Operating System", "Navigate the Start Menu and Taskbar"] },
      { week_number: "Week 9", topic: "File & Folder Management Basics", sub_topics: ["What is a file?", "What is a folder?", "Creating a new folder on the Desktop"], objectives: ["Create and name a new folder", "Understand how folders organise files"] },
      { week_number: "Week 10", topic: "Revision & End of Term Examination", sub_topics: ["Section A Objective test review", "Section B Theory & Diagram labeling exam"], objectives: ["Demonstrate comprehensive mastery of Basic 3 Term 1 computing curriculum"] }
    ]
  },

  "Computing_P3_Term2": {
    weeks: [
      { week_number: "Week 1", topic: "Introduction to Word Processing (MS Word)", sub_topics: ["What is word processing?", "Launching Microsoft Word / WordPad", "The Word window layout (Title bar, Ribbon, Document area)"], objectives: ["Define word processing", "Identify parts of the MS Word window"] },
      { week_number: "Week 2", topic: "Creating, Typing & Saving a Document", sub_topics: ["Typing a short paragraph", "Saving a document with a filename using 'Save As'"], objectives: ["Create a new document", "Save a file in a specific folder"] },
      { week_number: "Week 3", topic: "Text Editing & Formatting: Font Styles", sub_topics: ["Highlighting / selecting text", "Font family, Font size, Font colour"], objectives: ["Change font type, increase font size, apply font colour"] },
      { week_number: "Week 4", topic: "Text Formatting: Bold, Italic, and Underline", sub_topics: ["Applying Bold (Ctrl+B)", "Italic (Ctrl+I)", "Underline (Ctrl+U)"], objectives: ["Apply Bold, Italic, and Underline formatting to headings"] },
      { week_number: "Week 5", topic: "Text Alignment & Bullet Points", sub_topics: ["Align Left, Center, Align Right, Justify", "Creating numbered and bulleted lists"], objectives: ["Center an essay title", "Create a bulleted list of computer items"] },
      { week_number: "Week 6", topic: "Inserting & Formatting Images in Word", sub_topics: ["Insert Picture tool", "Resizing and moving images in a document"], objectives: ["Insert an illustration into a document", "Resize picture proportionally"] },
      { week_number: "Week 7", topic: "Drawing & Graphics in Word (Shapes & SmartArt)", sub_topics: ["Inserting rectangles, callouts, arrows", "Adding text inside shapes"], objectives: ["Draw shapes to create a simple diagram", "Type labels inside shape boxes"] },
      { week_number: "Week 8", topic: "Spell Check & Document Proofreading", sub_topics: ["Red squiggly underline (Spelling)", "Blue/Green underline (Grammar)", "Correcting errors"], objectives: ["Identify and correct spelling errors using Spell Check"] },
      { week_number: "Week 9", topic: "Printing a Document: Print Preview & Printer Settings", sub_topics: ["Using Print Preview", "Selecting number of copies", "Printing page 1"], objectives: ["Preview a document before printing", "Execute print command (Ctrl+P)"] },
      { week_number: "Week 10", topic: "Term 2 Review & Word Processing Practical Project", sub_topics: ["Create a formatted 1-page school timetable or essay", "Term 2 exam review"], objectives: ["Demonstrate word processing proficiency"] }
    ]
  },

  "Computing_P3_Term3": {
    weeks: [
      { week_number: "Week 1", topic: "Introduction to the World Wide Web & Internet", sub_topics: ["What is the Internet?", "What is a Website and a Webpage?", "Examples of educational websites"], objectives: ["Define Internet and World Wide Web", "Differentiate between a website and a webpage"] },
      { week_number: "Week 2", topic: "Web Browsers & Navigation", sub_topics: ["Popular browsers (Chrome, Edge, Firefox)", "Address bar, URL, Back, Forward, Refresh buttons"], objectives: ["Identify browser icons", "Enter a URL into the address bar to visit a page"] },
      { week_number: "Week 3", topic: "Using Search Engines for Learning", sub_topics: ["What is a Search Engine (Google, Bing)?", "Searching with keywords for school research"], objectives: ["Perform basic keyword searches to find information on science topics"] },
      { week_number: "Week 4", topic: "Electronic Mail (Email) Basics", sub_topics: ["What is Email?", "Parts of an email address (username@domain.com)", "Inbox, Compose, Send"], objectives: ["Explain the purpose of email compared to postal letters", "Identify parts of an email address"] },
      { week_number: "Week 5", topic: "Cyber Safety & Online Ethics", sub_topics: ["Protecting passwords", "Cyberbullying awareness", "Rules for talking to strangers online"], objectives: ["State why passwords must be kept secret", "Identify safe online behaviour"] },
      { week_number: "Week 6", topic: "Introduction to Computational Thinking: Algorithms", sub_topics: ["What is an algorithm (step-by-step instructions)?", "Daily algorithms (Making tea, Brushing teeth)"], objectives: ["Define an algorithm", "Write a 4-step algorithm for a daily activity"] },
      { week_number: "Week 7", topic: "Visual Programming Basics: Scratch Introduction", sub_topics: ["What is Scratch?", "The Sprite (Cat), Stage, Blocks palette, Script area"], objectives: ["Identify parts of the Scratch interface", "Understand blocks as code instructions"] },
      { week_number: "Week 8", topic: "Moving a Sprite in Scratch", sub_topics: ["'Move 10 steps' block", "'Turn 15 degrees' block", "Green Flag (Start) & Red Stop button"], objectives: ["Create a simple script that moves and turns a sprite"] },
      { week_number: "Week 9", topic: "Digital Citizenship & Technology in Society", sub_topics: ["How technology improves farming, medicine, education, and transport in Ghana"], objectives: ["Discuss real-world benefits of computing tools in Ghana"] },
      { week_number: "Week 10", topic: "End of Year Examination & Scratch Showcase", sub_topics: ["Comprehensive end-of-third-term examination", "Practical programming review"], objectives: ["Demonstrate full Primary 3 computing curriculum mastery"] }
    ]
  },

  // ═══════════════════════════════════════════════════
  //  PRIMARY 4 (BASIC 4)
  // ═══════════════════════════════════════════════════

  "Computing_P4_Term1": {
    weeks: [
      { week_number: "Week 1", topic: "Generations of Computers & Technology Evolution", sub_topics: ["Early computing tools (Abacus, Pascaline)", "Modern electronic computers"], objectives: ["Trace the history of computing devices", "Explain how technology has evolved"] },
      { week_number: "Week 2", topic: "Computer Hardware: Internal Components", sub_topics: ["Motherboard, Processor (CPU), RAM, Power Supply Unit (PSU)"], objectives: ["Identify key components inside the system unit", "Explain the role of the CPU"] },
      { week_number: "Week 3", topic: "Input Devices in Detail: Specialized Input", sub_topics: ["Barcode scanner, Optical Mark Reader (OMR), Microphone, Webcam"], objectives: ["Identify specialized input devices and their real-world uses"] },
      { week_number: "Week 4", topic: "Output Devices in Detail: Plotters & Projectors", sub_topics: ["Multimedia projectors in classrooms", "Plotters for large architectural prints"], objectives: ["Explain how projectors and plotters operate"] },
      { week_number: "Week 5", topic: "Storage Hierarchy & Data Units", sub_topics: ["Bits, Bytes, Kilobytes (KB), Megabytes (MB), Gigabytes (GB), Terabytes (TB)"], objectives: ["Explain bits and bytes", "Order storage units from smallest to largest"] },
      { week_number: "Week 6", topic: "System Software vs Application Software", sub_topics: ["Operating Systems (Windows, macOS, Android)", "Application packages (Word, Excel, Games)"], objectives: ["Differentiate system software from application software"] },
      { week_number: "Week 7", topic: "Computer Virus & Security Awareness", sub_topics: ["What is a computer virus?", "How viruses spread (infected flash drives, suspicious downloads)", "Antivirus software"], objectives: ["Define a computer virus", "List 2 ways to protect computers using antivirus software"] },
      { week_number: "Week 8", topic: "Managing Windows & Personalising the Desktop", sub_topics: ["Minimise, Maximise, Close buttons", "Changing desktop background and screensaver"], objectives: ["Manipulate window controls", "Personalise desktop wallpaper safely"] },
      { week_number: "Week 9", topic: "Recycle Bin & Restoring Deleted Files", sub_topics: ["Deleting files to Recycle Bin", "Restoring files vs Emptying Recycle Bin"], objectives: ["Delete and restore files safely in Windows"] },
      { week_number: "Week 10", topic: "Revision & Term 1 Examination", sub_topics: ["Review hardware, software, and storage concepts", "Written and practical exam"], objectives: ["Demonstrate mastery of Primary 4 Term 1 computing standards"] }
    ]
  },

  "Computing_P4_Term2": {
    weeks: [
      { week_number: "Week 1", topic: "Intermediate Word Processing: Paragraph Formatting", sub_topics: ["Line spacing (1.0, 1.5, 2.0)", "Paragraph indents and margins"], objectives: ["Adjust line spacing and margins in a document"] },
      { week_number: "Week 2", topic: "Tables in Word: Inserting & Formatting Tables", sub_topics: ["Rows, Columns, Cells", "Creating a student class roster or timetable"], objectives: ["Insert a table with specified rows and columns", "Enter data into table cells"] },
      { week_number: "Week 3", topic: "Header, Footer & Page Numbers", sub_topics: ["Adding school name in Header", "Inserting automatic Page Numbers in Footer"], objectives: ["Insert headers, footers, and page numbers into multi-page documents"] },
      { week_number: "Week 4", topic: "Page Orientation & Borders", sub_topics: ["Portrait vs Landscape orientation", "Adding decorative page borders"], objectives: ["Switch between Portrait and Landscape orientation", "Apply page borders"] },
      { week_number: "Week 5", topic: "Introduction to Presentation Software (MS PowerPoint)", sub_topics: ["What is a presentation?", "Slides, Placeholders, Title slide, Blank slide"], objectives: ["Define presentation software", "Create a new slide in PowerPoint"] },
      { week_number: "Week 6", topic: "Adding Text & Images to Slides", sub_topics: ["Typing slide titles and bullet points", "Inserting images onto slides"], objectives: ["Format slide text and insert pictures"] },
      { week_number: "Week 7", topic: "Slide Themes & Background Styles", sub_topics: ["Applying pre-designed presentation themes", "Colour palettes"], objectives: ["Apply a consistent design theme to all slides"] },
      { week_number: "Week 8", topic: "Slide Transitions & Slide Show Mode", sub_topics: ["Adding transition effects (Fade, Push, Wipe)", "Running Slide Show (F5 key)"], objectives: ["Apply slide transitions", "Present a 3-slide presentation to the class"] },
      { week_number: "Week 9", topic: "Presentation Delivery Skills", sub_topics: ["Speaking clearly with slides", "Using Next/Previous arrow keys"], objectives: ["Deliver a short oral presentation using slides"] },
      { week_number: "Week 10", topic: "Term 2 Project & Assessment", sub_topics: ["Create a 4-slide presentation on 'My Favourite Subject'", "Term 2 exam review"], objectives: ["Demonstrate presentation and word processing proficiency"] }
    ]
  },

  "Computing_P4_Term3": {
    weeks: [
      { week_number: "Week 1", topic: "Computer Networks: LAN and WAN", sub_topics: ["What is a network?", "Local Area Network (LAN) vs Wide Area Network (WAN)"], objectives: ["Define computer network", "Differentiate between school LAN and global WAN"] },
      { week_number: "Week 2", topic: "Network Cables, Wi-Fi & Routers", sub_topics: ["Wired connection (Ethernet cables)", "Wireless connection (Wi-Fi)", "Role of a Router"], objectives: ["Identify ethernet cables and Wi-Fi symbols", "Explain what a router does"] },
      { week_number: "Week 3", topic: "Internet Services: E-Learning & Video Conferencing", sub_topics: ["Online classrooms (Zoom, Google Meet)", "Educational portals in Ghana"], objectives: ["Describe how online learning platforms operate"] },
      { week_number: "Week 4", topic: "Search Strategies: Filtering Search Results", sub_topics: ["Searching for Images vs News vs Videos", "Using exact phrase quotes"], objectives: ["Filter Google search results by Images, Videos, and Text"] },
      { week_number: "Week 5", topic: "Evaluating Online Information", sub_topics: ["Not everything online is true", "Checking educational websites vs advertisements"], objectives: ["Identify reliable information sources online"] },
      { week_number: "Week 6", topic: "Block-Based Coding in Scratch: Events & Motion", sub_topics: ["'When Green Flag Clicked'", "'Point in direction'", "'If on edge, bounce'"], objectives: ["Create an animated bouncing ball sprite in Scratch"] },
      { week_number: "Week 7", topic: "Scratch: Looks & Sound Blocks", sub_topics: ["'Say Hello!' speech bubbles", "'Play sound Meow'", "'Next costume' animation"], objectives: ["Animate a sprite to speak and play audio effects"] },
      { week_number: "Week 8", topic: "Scratch: Loops (Repeat & Forever Blocks)", sub_topics: ["What is a loop?", "Using 'Repeat 10' and 'Forever' to automate actions"], objectives: ["Explain the concept of loops in programming", "Build a repeating animation loop"] },
      { week_number: "Week 9", topic: "Digital Safety: Strong Passwords & Privacy", sub_topics: ["Creating strong passwords (Letters, Numbers, Symbols)", "Why we never share passwords"], objectives: ["Create a strong password formula", "Explain online identity privacy"] },
      { week_number: "Week 10", topic: "End of Year Review & Practical Assessment", sub_topics: ["Comprehensive written and practical coding exam"], objectives: ["Demonstrate full Primary 4 computing mastery"] }
    ]
  },

  // ═══════════════════════════════════════════════════
  //  PRIMARY 5 (BASIC 5)
  // ═══════════════════════════════════════════════════

  "Computing_P5_Term1": {
    weeks: [
      { week_number: "Week 1", topic: "Data vs Information & Data Processing Cycle", sub_topics: ["Input -> Process -> Output -> Storage", "Converting raw data into meaningful info"], objectives: ["Differentiate data from information", "Illustrate the Information Processing Cycle"] },
      { week_number: "Week 2", topic: "Central Processing Unit (CPU) Architecture", sub_topics: ["Control Unit (CU)", "Arithmetic and Logic Unit (ALU)", "Registers & Cache"], objectives: ["Explain functions of CU and ALU in the processor"] },
      { week_number: "Week 3", topic: "Memory Types: RAM vs ROM", sub_topics: ["Random Access Memory (Volatile)", "Read Only Memory (Non-volatile, BIOS)"], objectives: ["Compare RAM and ROM characteristics and functions"] },
      { week_number: "Week 4", topic: "Secondary Storage Technologies", sub_topics: ["Magnetic disks (HDD)", "Solid State Drives (SSD)", "Optical media (DVD/Blu-ray)", "Cloud storage"], objectives: ["Evaluate speed, durability, and capacity of HDDs vs SSDs and Cloud"] },
      { week_number: "Week 5", topic: "Computer Ports & Interface Cables", sub_topics: ["USB ports, HDMI ports, VGA ports, Audio jacks, Ethernet RJ45"], objectives: ["Identify computer ports and match with corresponding cables"] },
      { week_number: "Week 6", topic: "Operating System Functions: File Systems", sub_topics: ["Drive letters (C:, D:)", "File paths, File extensions (.docx, .jpg, .mp3, .pdf)"], objectives: ["Explain common file extensions and their associated file types"] },
      { week_number: "Week 7", topic: "File Compression & Archiving", sub_topics: ["Why compress files (ZIP)?", "Extracting and zipping files"], objectives: ["Compress folders into ZIP archives to save storage space"] },
      { week_number: "Week 8", topic: "Malware Types: Viruses, Worms, Trojan Horses", sub_topics: ["How malware infects systems", "Symptoms of infected computers", "Firewalls"], objectives: ["Identify types of malware and preventative measures"] },
      { week_number: "Week 9", topic: "Green Computing & E-Waste Management", sub_topics: ["Energy saving modes", "Safe disposal and recycling of electronic waste in Ghana"], objectives: ["Discuss environmental impact of improper electronic waste disposal"] },
      { week_number: "Week 10", topic: "Revision & Term 1 Examination", sub_topics: ["Written examination and practical lab assessment"], objectives: ["Demonstrate mastery of Primary 5 Term 1 computing"] }
    ]
  },

  "Computing_P5_Term2": {
    weeks: [
      { week_number: "Week 1", topic: "Introduction to Spreadsheets (MS Excel)", sub_topics: ["What is a spreadsheet?", "Workbook vs Worksheet", "Rows, Columns, Cells, Cell Addresses (e.g. B4)"], objectives: ["Define spreadsheet software", "Identify rows, columns, and active cell address"] },
      { week_number: "Week 2", topic: "Entering & Formatting Data in Excel", sub_topics: ["Entering text, numbers, and dates", "Formatting currency (GHS), bold, cell borders"], objectives: ["Enter structured data and apply cell borders"] },
      { week_number: "Week 3", topic: "Basic Formulas: Addition, Subtraction, Multiplication", sub_topics: ["Starting with '=' sign", "Formula syntax (=A1+B1, =C1*D1)"], objectives: ["Write basic mathematical formulas in Excel"] },
      { week_number: "Week 4", topic: "Built-in Functions: SUM and AVERAGE", sub_topics: ["Using =SUM(range)", "Using =AVERAGE(range) for student exam marks"], objectives: ["Calculate totals and class averages using SUM and AVERAGE"] },
      { week_number: "Week 5", topic: "Built-in Functions: MIN, MAX, and COUNT", sub_topics: ["Finding highest score (=MAX)", "Finding lowest score (=MIN)", "Counting entries"], objectives: ["Apply MIN, MAX, and COUNT functions to datasets"] },
      { week_number: "Week 6", topic: "Creating Charts & Graphs in Excel", sub_topics: ["Column charts, Bar charts, Pie charts", "Selecting data range and inserting charts"], objectives: ["Generate a bar chart representing student test performance"] },
      { week_number: "Week 7", topic: "Sorting & Filtering Data", sub_topics: ["Sorting A to Z / Largest to Smallest", "AutoFilter for specific records"], objectives: ["Sort and filter data records in a worksheet"] },
      { week_number: "Week 8", topic: "Advanced Presentation Skills in PowerPoint", sub_topics: ["Adding animations to objects (Fly in, Zoom)", "Setting animation triggers & timings"], objectives: ["Apply custom animations to text and pictures"] },
      { week_number: "Week 9", topic: "Embedding Audio & Video in Presentations", sub_topics: ["Inserting short video clips and background music into slides"], objectives: ["Embed multimedia media into PowerPoint slides"] },
      { week_number: "Week 10", topic: "Term 2 Practical Project & Exam Review", sub_topics: ["Build a student gradebook with charts", "Term 2 exam review"], objectives: ["Demonstrate spreadsheet and presentation mastery"] }
    ]
  },

  "Computing_P5_Term3": {
    weeks: [
      { week_number: "Week 1", topic: "Internet Architecture & Protocols", sub_topics: ["Internet Service Providers (ISPs in Ghana: MTN, Telecel, AT)", "IP Addresses & Domain Names (.com, .org, .edu.gh)"], objectives: ["Explain the role of ISPs and domain extensions in Ghana"] },
      { week_number: "Week 2", topic: "Sending & Receiving Emails with Attachments", sub_topics: ["Composing emails", "Attaching Word documents and images", "CC and BCC fields"], objectives: ["Compose a formal email and attach a document"] },
      { week_number: "Week 3", topic: "Cloud Storage & Collaborative Tools", sub_topics: ["Google Drive / OneDrive", "Uploading files and sharing links with classmates"], objectives: ["Upload files to cloud storage and share view permissions"] },
      { week_number: "Week 4", topic: "Social Media: Benefits & Risks", sub_topics: ["Communication and learning on social networks", "Online footprint & reputation"], objectives: ["Evaluate positive and negative impacts of social media"] },
      { week_number: "Week 5", topic: "Cyber Ethics, Copyright & Plagiarism", sub_topics: ["Respecting intellectual property", "What is plagiarism?", "Citing online sources"], objectives: ["Define plagiarism and explain ethical use of online information"] },
      { week_number: "Week 6", topic: "Scratch Programming: Variables & Scoring", sub_topics: ["Creating a Variable (Score, Lives)", "'Change Score by 1'", "Scoreboard logic"], objectives: ["Create variables in Scratch and track points in a game"] },
      { week_number: "Week 7", topic: "Scratch: Conditional Statements ('If-Then')", sub_topics: ["Decision making in code", "'If touching Sprite, then change score'"], objectives: ["Implement conditional logic in game development"] },
      { week_number: "Week 8", topic: "Scratch Project: Catching Game", sub_topics: ["Falling apples sprite", "Bowl controlled by arrow keys", "Score counter"], objectives: ["Build a complete interactive catching game in Scratch"] },
      { week_number: "Week 9", topic: "Emerging Technologies in Ghana: Mobile Money & AI", sub_topics: ["Fintech (MoMo systems)", "Artificial Intelligence in healthcare and farming"], objectives: ["Explain how digital technology transforms the Ghanaian economy"] },
      { week_number: "Week 10", topic: "End of Year Review & Final Examination", sub_topics: ["Comprehensive exam covering hardware, Excel, internet, and coding"], objectives: ["Demonstrate complete Primary 5 computing mastery"] }
    ]
  },

  // ═══════════════════════════════════════════════════
  //  PRIMARY 6 (BASIC 6)
  // ═══════════════════════════════════════════════════

  "Computing_P6_Term1": {
    weeks: [
      { week_number: "Week 1", topic: "Computer Systems Classification", sub_topics: ["Supercomputers, Mainframes, Minicomputers, Microcomputers (PCs)", "Embedded computers in cars & appliances"], objectives: ["Classify computers by size, power, and purpose"] },
      { week_number: "Week 2", topic: "Operating Systems Architecture & Utilities", sub_topics: ["Disk defragmentation, Disk cleanup, Device manager, Task manager"], objectives: ["Explain administrative OS utilities for system performance"] },
      { week_number: "Week 3", topic: "Computer Hardware Maintenance & Troubleshooting", sub_topics: ["Troubleshooting loose cables, frozen screen, unresponsive mouse", "Safe rebooting"], objectives: ["Diagnose and resolve common hardware faults"] },
      { week_number: "Week 4", topic: "Advanced Word Processing: Mail Merge", sub_topics: ["What is Mail Merge?", "Creating a main invitation letter and recipient data list"], objectives: ["Execute Mail Merge to create personalized letters for multiple recipients"] },
      { week_number: "Week 5", topic: "Document Layout: Columns & Watermarks", sub_topics: ["Creating newspaper multi-column layouts", "Inserting confidential watermarks"], objectives: ["Format documents with two/three columns and watermarks"] },
      { week_number: "Week 6", topic: "Introduction to Desktop Publishing (DTP)", sub_topics: ["Difference between Word Processor and DTP (MS Publisher)", "Frames, text boxes, flyer design"], objectives: ["Explain desktop publishing", "Design a school event flyer"] },
      { week_number: "Week 7", topic: "Computer Security: Encryption & Firewalls", sub_topics: ["Data encryption concepts", "Hardware and software firewalls", "Phishing awareness"], objectives: ["Explain encryption and identify phishing email scams"] },
      { week_number: "Week 8", topic: "Ergonomics & ICT Health Policies in Schools", sub_topics: ["Repetitive Strain Injury (RSI)", "Blue light filters", "Classroom posture audit"], objectives: ["Conduct an ergonomic safety audit of the computer laboratory"] },
      { week_number: "Week 9", topic: "Data Representation: Binary System (0s and 1s)", sub_topics: ["How computers understand binary digits", "Converting simple numbers to binary"], objectives: ["Explain binary digit representation in computers"] },
      { week_number: "Week 10", topic: "Revision & Term 1 Examination", sub_topics: ["Comprehensive theory and practical exam"], objectives: ["Demonstrate mastery of Primary 6 Term 1 computing standards"] }
    ]
  },

  "Computing_P6_Term2": {
    weeks: [
      { week_number: "Week 1", topic: "Intermediate Spreadsheets: Logical IF Function", sub_topics: ["Structure of IF function (=IF(logical_test, value_if_true, value_if_false))", "Determining 'Pass' or 'Fail'"], objectives: ["Apply logical IF statements to grading sheets"] },
      { week_number: "Week 2", topic: "Spreadsheets: Absolute vs Relative Cell Referencing", sub_topics: ["Relative referencing (A1)", "Absolute referencing ($A$1) for VAT or fixed tax rates"], objectives: ["Use dollar signs ($) for absolute cell references in calculations"] },
      { week_number: "Week 3", topic: "Spreadsheet Data Visualisation & Dashboard", sub_topics: ["Combining multiple charts", "Formatting data tables with conditional formatting (Colour scales)"], objectives: ["Create an automated financial or academic dashboard in Excel"] },
      { week_number: "Week 4", topic: "Introduction to Database Concepts", sub_topics: ["What is a Database?", "Tables, Records (Rows), Fields (Columns), Primary Keys"], objectives: ["Define database terminology", "Differentiate database from spreadsheet"] },
      { week_number: "Week 5", topic: "Database Management: MS Access / Simple DB", sub_topics: ["Creating a Student Database table", "Defining Field Data Types (Text, Number, Date)"], objectives: ["Create a structured database table with field properties"] },
      { week_number: "Week 6", topic: "Web Development Concepts: Introduction to HTML", sub_topics: ["What is HTML (HyperText Markup Language)?", "HTML Tags (<html>, <head>, <title>, <body>, <h1>, <p>)"], objectives: ["Explain the role of HTML in creating webpages", "Write simple HTML code in Notepad"] },
      { week_number: "Week 7", topic: "HTML: Adding Headings, Paragraphs & Links", sub_topics: ["Creating hyperlinks with <a href=''>", "Inserting images with <img src=''>"], objectives: ["Build a simple 1-page HTML profile page with text and image"] },
      { week_number: "Week 8", topic: "Internet Communication: Forums, Blogs & Wikis", sub_topics: ["Characteristics of educational blogs and Wikipedia", "Contributing constructively online"], objectives: ["Explain how collaborative web platforms function"] },
      { week_number: "Week 9", topic: "Cyber Law & Computer Crime in Ghana", sub_topics: ["Cybersecurity Act in Ghana", "Hacking, identity theft, unauthorized access"], objectives: ["Discuss legal consequences of cybercrime in Ghana"] },
      { week_number: "Week 10", topic: "Term 2 Review & Practical Web/Excel Project", sub_topics: ["Build an interactive spreadsheet and HTML page", "Term 2 exam review"], objectives: ["Demonstrate advanced primary computing competency"] }
    ]
  },

  "Computing_P6_Term3": {
    weeks: [
      { week_number: "Week 1", topic: "Network Topologies & Data Transmission", sub_topics: ["Star, Bus, and Ring topologies", "Data transmission media (Fiber optics, Radio waves, Copper)"], objectives: ["Diagram and compare Star vs Bus network topologies"] },
      { week_number: "Week 2", topic: "Cloud Computing & Modern Storage Services", sub_topics: ["Software as a Service (SaaS)", "Benefits of Cloud Computing for schools"], objectives: ["Explain cloud infrastructure and data synchronization"] },
      { week_number: "Week 3", topic: "Advanced Scratch: Sensing & Broadcasting", sub_topics: ["'Ask and Wait' user input block", "'Broadcast Message' between sprites"], objectives: ["Create interactive quiz game that asks questions and checks user answers"] },
      { week_number: "Week 4", topic: "Introduction to Python / Text-based Coding", sub_topics: ["What is Python?", "The print() function", "Variables and string inputs in Python"], objectives: ["Write basic Python code: print('Hello World') and variable assignments"] },
      { week_number: "Week 5", topic: "Robotics & Artificial Intelligence Fundamentals", sub_topics: ["What is a Robot?", "Sensors, Actuators, Microcontrollers", "AI applications in daily life"], objectives: ["Explain basic components of robotic systems"] },
      { week_number: "Week 6", topic: "Digital Portfolios & Project Documentation", sub_topics: ["Organising files into a showcase portfolio for JHS transition"], objectives: ["Compile digital artifacts into an organized portfolio folder"] },
      { week_number: "Week 7", topic: "ICT Careers in Ghana & Globally", sub_topics: ["Software Developer, Network Engineer, Data Analyst, Graphic Designer, Cybersecurity Specialist"], objectives: ["Identify career paths in the computing and technology industry"] },
      { week_number: "Week 8", topic: "Preparation for Basic 7 / JHS 1 Common Core Computing", sub_topics: ["Overview of JHS Common Core Programme computing strands"], objectives: ["Review key bridge concepts for Junior High School"] },
      { week_number: "Week 9", topic: "Mock Examination & Practical Assessment", sub_topics: ["Full standard primary school leaving mock test"], objectives: ["Demonstrate complete Primary 6 computing syllabus mastery"] },
      { week_number: "Week 10", topic: "End of Year Review & Graduation Showcase", sub_topics: ["Presentation of student Scratch games and web pages"], objectives: ["Celebrate computing achievements and transition to JHS 1"] }
    ]
  },

  // ═══════════════════════════════════════════════════
  //  JUNIOR HIGH SCHOOL 1 (BASIC 7) — COMMON CORE
  // ═══════════════════════════════════════════════════

  "Computing_JHS1_Term1": {
    weeks: [
      { week_number: "Week 1", topic: "Components of Computers & Computer Generation", sub_topics: ["Evolution from 1st to 5th generation (Vacuum tubes to AI)", "Von Neumann architecture"], objectives: ["Trace the 5 generations of computers with their core technologies", "Explain the input-process-output-storage cycle"] },
      { week_number: "Week 2", topic: "Hardware Architecture: The Motherboard & CPU", sub_topics: ["Internal system unit layout", "Registers, Clock speed (GHz), Multicore processors"], objectives: ["Describe internal motherboard components and CPU processing cycles"] },
      { week_number: "Week 3", topic: "Input & Output Devices Technology", sub_topics: ["Direct data entry (RFID, Biometric scanners, OMR)", "Display technologies (OLED, IPS, Laser printers)"], objectives: ["Evaluate performance and industrial applications of modern I/O devices"] },
      { week_number: "Week 4", topic: "Storage Technologies: Secondary & Tertiary Storage", sub_topics: ["Magnetic, Optical, and Solid-State flash memory", "Cloud data centers and RAID systems"], objectives: ["Compare speed, volatility, and durability of storage technologies"] },
      { week_number: "Week 5", topic: "Operating Systems Management & File Architecture", sub_topics: ["Functions of Operating Systems (Memory, Process, File, Device management)", "Command Line Interface (CLI) vs GUI"], objectives: ["Differentiate CLI from GUI and outline key OS responsibilities"] },
      { week_number: "Week 6", topic: "Health, Safety & Ergonomics in the Computer Lab", sub_topics: ["Ergonomic standards", "Repetitive Strain Injury (RSI), Computer Vision Syndrome (CVS)", "Lab electrical safety rules"], objectives: ["Formulate health and safety guidelines for an institutional computer lab"] },
      { week_number: "Week 7", topic: "Word Processing: Advanced Document Formatting", sub_topics: ["Tabs, Indentations, Page breaks, Section breaks", "Styles and Themes"], objectives: ["Apply paragraph styles, section breaks, and multi-level lists in MS Word"] },
      { week_number: "Week 8", topic: "Word Processing: Tables, Headers & Footers", sub_topics: ["Complex tables with merged cells", "Different headers for first and odd/even pages"], objectives: ["Design professional tables and custom multi-section headers"] },
      { week_number: "Week 9", topic: "Introduction to Desktop Publishing (DTP)", sub_topics: ["DTP tools vs Word Processors", "Master pages, Grid systems, Creating brochures"], objectives: ["Design an informational 3-fold brochure using desktop publishing tools"] },
      { week_number: "Week 10", topic: "Revision & Term 1 Examination", sub_topics: ["Comprehensive B7 Term 1 assessment"], objectives: ["Demonstrate mastery of Basic 7 Term 1 computing standards"] }
    ]
  },

  "Computing_JHS1_Term2": {
    weeks: [
      { week_number: "Week 1", topic: "Spreadsheets: Interface & Cell Navigation", sub_topics: ["Workbooks, Worksheets, Ribbon, Formula bar", "Cell ranges and naming ranges"], objectives: ["Navigate spreadsheet workbooks and define named ranges"] },
      { week_number: "Week 2", topic: "Spreadsheets: Mathematical Formulas & Operators", sub_topics: ["Order of operations (BODMAS in Excel)", "Writing formulas with cell references"], objectives: ["Construct complex mathematical formulas adhering to operator precedence"] },
      { week_number: "Week 3", topic: "Spreadsheets: Statistical Functions (SUM, AVERAGE, COUNT)", sub_topics: ["SUM, AVERAGE, MIN, MAX, COUNTA, COUNTBLANK functions"], objectives: ["Analyze school and business datasets using statistical functions"] },
      { week_number: "Week 4", topic: "Spreadsheets: Logical IF & Conditional Formatting", sub_topics: ["Single IF conditions", "Highlighting cells rules (Greater than, Top 10%)"], objectives: ["Apply IF statements for grading and conditional formatting for visual trends"] },
      { week_number: "Week 5", topic: "Spreadsheet Data Visualisation: Charts & Graphs", sub_topics: ["Bar charts, Column charts, Line charts, Pie charts", "Chart titles, Legends, Data labels"], objectives: ["Create and customize charts to communicate insights from datasets"] },
      { week_number: "Week 6", topic: "Presentation Software: Advanced Slide Design", sub_topics: ["Slide Master view", "Custom layout design, Colour hierarchy, Typography in presentations"], objectives: ["Design reusable presentation slide templates in Slide Master view"] },
      { week_number: "Week 7", topic: "Presentations: Animations, Media & Interactive Triggers", sub_topics: ["Object entrance, emphasis, exit animations", "Action buttons and slide hyperlinks"], objectives: ["Create interactive presentations with custom action buttons and animation sequences"] },
      { week_number: "Week 8", topic: "Presentation Delivery & Audience Engagement", sub_topics: ["Presenter View, Slide show setup, Timing rehearsals", "Effective communication with slides"], objectives: ["Deliver an oral presentation utilizing Presenter View and timing notes"] },
      { week_number: "Week 9", topic: "Spreadsheet & Presentation Integration", sub_topics: ["Embedding dynamic Excel charts into PowerPoint slides with live link"], objectives: ["Link spreadsheet tables into presentation slides"] },
      { week_number: "Week 10", topic: "Term 2 Review & Practical Examination", sub_topics: ["Comprehensive spreadsheet and presentation assessment"], objectives: ["Demonstrate mastery of Basic 7 Term 2 computing competencies"] }
    ]
  },

  "Computing_JHS1_Term3": {
    weeks: [
      { week_number: "Week 1", topic: "Computer Networks: Architecture & Topologies", sub_topics: ["Peer-to-Peer vs Client-Server networks", "Bus, Star, Ring, Mesh, Hybrid topologies"], objectives: ["Compare Client-Server with Peer-to-Peer architectures and analyze network topologies"] },
      { week_number: "Week 2", topic: "Network Hardware & Transmission Media", sub_topics: ["NIC, Switches, Routers, Modems, Access Points", "Twisted pair, Coaxial, Fiber Optic, Wireless radio"], objectives: ["Identify network hardware components and select appropriate transmission media"] },
      { week_number: "Week 3", topic: "Internet Protocols & Web Technologies", sub_topics: ["TCP/IP, HTTP, HTTPS, FTP, DNS", "IP Addressing (IPv4 vs IPv6)"], objectives: ["Explain how internet protocols route data packets across global networks"] },
      { week_number: "Week 4", topic: "Web Browsing & Information Retrieval Strategies", sub_topics: ["Boolean search operators (AND, OR, NOT)", "Evaluating web authority and reliability"], objectives: ["Conduct targeted academic searches using Boolean operators"] },
      { week_number: "Week 5", topic: "Web Development: HTML Structure & Tags", sub_topics: ["Document structure (<!DOCTYPE html>, <html>, <head>, <body>)", "Heading tags <h1>–<h6>, <p>, <div>, <span>"], objectives: ["Write clean HTML code to structure content on a webpage"] },
      { week_number: "Week 6", topic: "HTML: Hyperlinks, Lists & Media Elements", sub_topics: ["Absolute and relative links (<a href>)", "Ordered/Unordered lists (<ol>, <ul>, <li>)", "Embedding images (<img src>)"], objectives: ["Build a multi-section webpage containing formatted lists, hyperlinks, and media"] },
      { week_number: "Week 7", topic: "Cybersecurity Threats & System Defense", sub_topics: ["Malware types, Phishing, Social Engineering, Ransomware", "Antivirus, Multi-Factor Authentication (MFA)"], objectives: ["Analyze cybersecurity threat vectors and implement defense strategies"] },
      { week_number: "Week 8", topic: "Algorithms & Flowcharts", sub_topics: ["Algorithm design (Pseudocode)", "Flowchart symbols (Terminal, Process, Input/Output, Decision)"], objectives: ["Design algorithms and draw standard flowcharts for computational problems"] },
      { week_number: "Week 9", topic: "Introduction to Programming Concepts: Python / Scratch", sub_topics: ["Variables, Data types (Integer, Float, String)", "Input and output statements"], objectives: ["Write basic programs utilizing variables and user input"] },
      { week_number: "Week 10", topic: "End of Year Review & B7 Final Examination", sub_topics: ["Comprehensive written and practical examination across all strands"], objectives: ["Demonstrate full Basic 7 Common Core computing mastery"] }
    ]
  },

  // ═══════════════════════════════════════════════════
  //  JUNIOR HIGH SCHOOL 2 (BASIC 8) — COMMON CORE
  // ═══════════════════════════════════════════════════

  "Computing_JHS2_Term1": {
    weeks: [
      { week_number: "Week 1", topic: "Components of Computer Systems: Modern Architecture", sub_topics: ["Microprocessors vs Microcontrollers", "System buses (Data bus, Address bus, Control bus)"], objectives: ["Explain the function of data, address, and control buses in system architecture"] },
      { week_number: "Week 2", topic: "Computer Software Engineering: Software Lifecycle", sub_topics: ["Software Development Life Cycle (SDLC)", "Proprietary vs Open Source software (Linux vs Windows)"], objectives: ["Outline the stages of SDLC and evaluate Open Source vs Proprietary software"] },
      { week_number: "Week 3", topic: "Data Representation: Number Systems (Binary, Octal, Hex)", sub_topics: ["Converting Decimal to Binary and Binary to Decimal", "Introduction to Hexadecimal"], objectives: ["Convert numbers between decimal and binary systems accurately"] },
      { week_number: "Week 4", topic: "Character Encoding Standards: ASCII & Unicode", sub_topics: ["How characters are encoded", "ASCII 7-bit/8-bit table", "Unicode global character support"], objectives: ["Explain how ASCII and Unicode encode letters, numbers, and symbols"] },
      { week_number: "Week 5", topic: "Word Processing: Collaborative Tools & Tracking", sub_topics: ["Track Changes, Adding Comments, Comparing document revisions", "Protecting documents"], objectives: ["Utilize Track Changes and comment threads for collaborative document editing"] },
      { week_number: "Week 6", topic: "Word Processing: Referencing & Table of Contents", sub_topics: ["Generating automated Table of Contents", "Footnotes, Endnotes, Bibliographies"], objectives: ["Generate automated Table of Contents and manage document citations"] },
      { week_number: "Week 7", topic: "Desktop Publishing: Publication Design", sub_topics: ["Designing newsletters, certificates, and ID cards", "Typography and layout balance"], objectives: ["Create professional school certificates and newsletters in DTP"] },
      { week_number: "Week 8", topic: "Information Security: Cryptography & Digital Signatures", sub_topics: ["Symmetric vs Asymmetric encryption (Public/Private keys)", "Digital signatures and SSL/TLS"], objectives: ["Explain the principles of public key cryptography and digital certificates"] },
      { week_number: "Week 9", topic: "Cyber Ethics & Digital Footprints", sub_topics: ["Managing online reputation", "Data protection laws and privacy rights in Ghana"], objectives: ["Analyze the long-term impact of digital footprints and privacy ethics"] },
      { week_number: "Week 10", topic: "Revision & Term 1 Examination", sub_topics: ["Comprehensive B8 Term 1 assessment"], objectives: ["Demonstrate mastery of Basic 8 Term 1 computing standards"] }
    ]
  },

  "Computing_JHS2_Term2": {
    weeks: [
      { week_number: "Week 1", topic: "Spreadsheets: Advanced Functions (LOOKUP, VLOOKUP)", sub_topics: ["Syntax of VLOOKUP (=VLOOKUP(lookup_value, table_array, col_index, range_lookup))", "Searching student records"], objectives: ["Implement VLOOKUP functions to retrieve data across tables"] },
      { week_number: "Week 2", topic: "Spreadsheets: Nested IF & Complex Logic", sub_topics: ["Nested IF statements (=IF(A1>=80,'A',IF(A1>=70,'B',...)))", "Logical AND / OR functions"], objectives: ["Construct multi-tier nested IF statements for official grade allocation"] },
      { week_number: "Week 3", topic: "Spreadsheets: Data Validation & Error Checking", sub_topics: ["Restricting cell input (Dropdown lists, Whole numbers, Date limits)", "Common error codes (#DIV/0!, #N/A, #VALUE!)"], objectives: ["Apply data validation rules and troubleshoot spreadsheet formula errors"] },
      { week_number: "Week 4", topic: "Spreadsheets: Pivot Tables & Data Summarization", sub_topics: ["Creating Pivot Tables", "Filtering, grouping, and calculating summary metrics"], objectives: ["Summarize large datasets using Pivot Tables and Pivot Charts"] },
      { week_number: "Week 5", topic: "Database Management: Relational Database Concepts", sub_topics: ["Relational Database Management Systems (RDBMS)", "Primary Keys, Foreign Keys, One-to-Many relationships"], objectives: ["Define relational database models and identify Primary and Foreign keys"] },
      { week_number: "Week 6", topic: "Database Design: Tables, Queries & Forms", sub_topics: ["Designing tables with field validations", "Creating Select Queries with criteria"], objectives: ["Build database tables and execute queries to filter records"] },
      { week_number: "Week 7", topic: "Database Reporting: Generating Professional Reports", sub_topics: ["Report wizard, Grouping records, Summary footers (Totals & Counts)"], objectives: ["Generate formatted database reports for administration"] },
      { week_number: "Week 8", topic: "Web Development: Introduction to CSS (Cascading Style Sheets)", sub_topics: ["Inline, Internal, and External CSS", "CSS Selectors, Colors, Fonts, Margins, Padding (Box Model)"], objectives: ["Apply CSS rules to style HTML webpage elements"] },
      { week_number: "Week 9", topic: "CSS: Box Model & Responsive Layouts", sub_topics: ["Border, Margin, Padding", "Flexbox basics for responsive multi-column layouts"], objectives: ["Style web layouts using the CSS Box Model and Flexbox"] },
      { week_number: "Week 10", topic: "Term 2 Review & Practical Examination", sub_topics: ["Advanced spreadsheet, database, and CSS assessment"], objectives: ["Demonstrate mastery of Basic 8 Term 2 computing competencies"] }
    ]
  },

  "Computing_JHS2_Term3": {
    weeks: [
      { week_number: "Week 1", topic: "Computer Networking: OSI Model & Data Encapsulation", sub_topics: ["7 Layers of OSI model (Physical to Application)", "Packets, Headers, Routing"], objectives: ["Explain the 7 layers of the OSI network model and data encapsulation"] },
      { week_number: "Week 2", topic: "Network Security: Firewalls, VPNs & Proxies", sub_topics: ["Virtual Private Networks (VPN)", "Proxy servers and packet filtering firewalls"], objectives: ["Evaluate network defense tools and encrypted tunnel communication"] },
      { week_number: "Week 3", topic: "Wireless Communication Technologies", sub_topics: ["Cellular networks (4G, 5G), Bluetooth, NFC, Satellite broadband"], objectives: ["Compare bandwidth, range, and latency across wireless communication standards"] },
      { week_number: "Week 4", topic: "Algorithms: Iteration & Selection Structures", sub_topics: ["Control structures: Sequence, Selection (IF-ELSE), Iteration (WHILE, FOR loops)", "Tracing algorithm execution"], objectives: ["Design structured algorithms using selection and loop constructs"] },
      { week_number: "Week 5", topic: "Programming in Python: Data Types & Operators", sub_topics: ["Python syntax, Integers, Floats, Strings, Booleans", "Arithmetic, comparison, and logical operators"], objectives: ["Write Python scripts performing mathematical and logical evaluations"] },
      { week_number: "Week 6", topic: "Python: Conditional Statements (if, elif, else)", sub_topics: ["Decision making in Python code", "Indentation rules and code blocks"], objectives: ["Construct Python programs with multi-branch conditional branches"] },
      { week_number: "Week 7", topic: "Python: Loops (for & while loops)", sub_topics: ["'for i in range()' loops", "'while condition:' loops", "Loop counters and accumulators"], objectives: ["Implement iterative loops to automate calculations in Python"] },
      { week_number: "Week 8", topic: "Python: Lists & String Manipulation", sub_topics: ["Creating lists, appending items, indexing", "String slicing and methods"], objectives: ["Manipulate list collections and process text data in Python"] },
      { week_number: "Week 9", topic: "Emerging Technologies: Internet of Things (IoT) & Smart Systems", sub_topics: ["Smart homes, automated irrigation in Ghana, wearable fitness devices"], objectives: ["Explain how IoT sensors and internet connectivity automate real-world systems"] },
      { week_number: "Week 10", topic: "End of Year Review & B8 Final Examination", sub_topics: ["Comprehensive written and practical coding examination"], objectives: ["Demonstrate complete Basic 8 Common Core computing mastery"] }
    ]
  },

  // ═══════════════════════════════════════════════════
  //  JUNIOR HIGH SCHOOL 3 (BASIC 9) — BECE CANDIDATES
  // ═══════════════════════════════════════════════════

  "Computing_JHS3_Term1": {
    weeks: [
      { week_number: "Week 1", topic: "Advanced Computer Architecture & Performance", sub_topics: ["Overclocking, Cooling systems, Pipelining", "Benchmarking computer hardware"], objectives: ["Analyze factors affecting computer processing speed and performance"] },
      { week_number: "Week 2", topic: "Operating Systems Configuration & Security Hardening", sub_topics: ["User account control (UAC), Group policies, Registry basics, System restore"], objectives: ["Configure OS administrative security settings and system recovery points"] },
      { week_number: "Week 3", topic: "Advanced Spreadsheet Modeling for Decision Making", sub_topics: ["Goal Seek, Data tables, What-If analysis in financial scenarios"], objectives: ["Perform What-If analysis and financial modeling in Excel"] },
      { week_number: "Week 4", topic: "Database SQL Fundamentals", sub_topics: ["Structured Query Language (SQL)", "SELECT, FROM, WHERE, ORDER BY clauses"], objectives: ["Write basic SQL queries to retrieve filtered database records"] },
      { week_number: "Week 5", topic: "Full-Stack Web Concepts: HTML5 & CSS3 Integration", sub_topics: ["Semantic HTML5 elements (<header>, <nav>, <main>, <section>, <footer>)", "Responsive design with Media Queries"], objectives: ["Build a responsive multi-page website following modern semantic web standards"] },
      { week_number: "Week 6", topic: "Web Interactivity: Introduction to JavaScript", sub_topics: ["What is JavaScript?", "DOM manipulation, Alert boxes, Button click events"], objectives: ["Add interactive JavaScript behavior and alerts to web pages"] },
      { week_number: "Week 7", topic: "Python Functions & Modular Programming", sub_topics: ["Defining functions with 'def'", "Parameters, Arguments, Return values"], objectives: ["Write reusable, modular functions in Python"] },
      { week_number: "Week 8", topic: "Cybersecurity, Digital Forensics & Cyber Law", sub_topics: ["Denial of Service (DoS/DDoS) attacks, Man-in-the-Middle", "Ghana Data Protection Act & Cybersecurity Authority"], objectives: ["Evaluate complex cyber threats and national cybersecurity policies"] },
      { week_number: "Week 9", topic: "BECE Mock Examination 1: Theory & Objective Test", sub_topics: ["Full standard BECE computing paper simulation under timed conditions"], objectives: ["Demonstrate speed and accuracy in BECE examination format"] },
      { week_number: "Week 10", topic: "Mock Post-Mortem & Remedial Coaching", sub_topics: ["Comprehensive review of mock test errors and question answering techniques"], objectives: ["Correct misconceptions and strengthen BECE examination readiness"] }
    ]
  },

  "Computing_JHS3_Term2": {
    weeks: [
      { week_number: "Week 1", topic: "Artificial Intelligence, Machine Learning & Robotics", sub_topics: ["How AI learns from training data", "Computer vision, Natural Language Processing", "Autonomous systems"], objectives: ["Explain core concepts of Machine Learning, neural networks, and robotics"] },
      { week_number: "Week 2", topic: "Cloud Computing, Big Data & Analytics", sub_topics: ["Characteristics of Big Data (Volume, Velocity, Variety)", "Data mining and visualization in business"], objectives: ["Analyze the role of Big Data and cloud infrastructure in modern enterprises"] },
      { week_number: "Week 3", topic: "Software Development Project: Capstone Application", sub_topics: ["Problem identification in school/community", "System requirement analysis and flowchart design"], objectives: ["Design a functional computing solution for a community problem"] },
      { week_number: "Week 4", topic: "Capstone Implementation: Coding the Solution", sub_topics: ["Coding algorithms in Python/HTML/Scratch", "Testing with sample data and debugging"], objectives: ["Implement and test a working digital application prototype"] },
      { week_number: "Week 5", topic: "ICT & Global Sustainable Development Goals (SDGs)", sub_topics: ["How technology tackles poverty, health, quality education, and clean energy in Africa"], objectives: ["Assess the role of ICT in driving the UN Sustainable Development Goals"] },
      { week_number: "Week 6", topic: "BECE Strand 1 Intensive Review: Hardware & Software", sub_topics: ["Comprehensive review of computer components, memory, and OS"], objectives: ["Master all past BECE questions on computer hardware and software"] },
      { week_number: "Week 7", topic: "BECE Strand 2 Intensive Review: Productivity Tools", sub_topics: ["Speed drilling on Word Processing, Spreadsheets, Presentation, and DTP shortcuts & formulas"], objectives: ["Master all practical and theoretical questions on productivity software"] },
      { week_number: "Week 8", topic: "BECE Strand 3 Intensive Review: Networking & Web", sub_topics: ["Review protocols, topologies, security, HTML tags, and internet services"], objectives: ["Master all questions on networks, internet architecture, and cybersecurity"] },
      { week_number: "Week 9", topic: "BECE Mock Examination 2: Full Simulation", sub_topics: ["Official national standard mock exam"], objectives: ["Demonstrate high-distinction scoring readiness for the BECE"] },
      { week_number: "Week 10", topic: "Mock Review & Final Examination Preparations", sub_topics: ["Individualized student performance review and exam strategy"], objectives: ["Finalize student mastery of Basic 9 computing curriculum"] }
    ]
  },

  "Computing_JHS3_Term3": {
    weeks: [
      { week_number: "Week 1", topic: "BECE High-Yield Revision: Essential Command Words", sub_topics: ["Mastering 'State', 'Mention', 'Differentiate', 'Explain', 'Illustrate' in BECE computing"], objectives: ["Formulate precision answers matching WAEC/BECE marking schemes"] },
      { week_number: "Week 2", topic: "BECE Diagram & Labelling Speed Drills", sub_topics: ["Labelling mouse, system unit, ports, network topologies, Excel interfaces, HTML tags"], objectives: ["Accurately label all potential BECE computing diagrams"] },
      { week_number: "Week 3", topic: "BECE Section A: 40 Objective Questions Speed Training", sub_topics: ["Multiple choice elimination strategies and time management (40 Qs in 45 mins)"], objectives: ["Achieve 95%+ accuracy in 40-item objective test simulations"] },
      { week_number: "Week 4", topic: "BECE Section B: Compulsory Question 1 Mastery", sub_topics: ["In-depth practice on Question 1 structured practical application questions"], objectives: ["Score maximum points on compulsory Section B practical scenarios"] },
      { week_number: "Week 5", topic: "National BECE Super Mock 1", sub_topics: ["Full official exam trial under strict invigilation"], objectives: ["Simulate official examination hall conditions"] },
      { week_number: "Week 6", topic: "Super Mock 1 Review & Remedial Interventions", sub_topics: ["Item analysis of mock results and targeted weak-area remediation"], objectives: ["Eliminate recurring errors and consolidate understanding"] },
      { week_number: "Week 7", topic: "National BECE Super Mock 2", sub_topics: ["Final comprehensive predictive examination"], objectives: ["Validate grade 1 readiness for all candidates"] },
      { week_number: "Week 8", topic: "Final Examination Strategies & Psychological Readiness", sub_topics: ["Managing exam anxiety, handwriting clarity, time allocation per question"], objectives: ["Prepare candidates mentally and strategically for national examination"] },
      { week_number: "Week 9", topic: "Final Revision Clinic & Formula/Tag Memory Bank", sub_topics: ["Rapid-fire recall of shortcuts, Excel functions, HTML tags, and acronyms"], objectives: ["Solidify instant recall of critical computing facts"] },
      { week_number: "Week 10", topic: "BECE Examination Week", sub_topics: ["Official West African Examinations Council (WAEC) BECE"], objectives: ["Sit and excel in the National Basic Education Certificate Examination"] }
    ]
  }
};

// ─────────────────────────────────────────────────────
// Intelligent Scheme Resolver Helper
// ─────────────────────────────────────────────────────

export const resolveSchemeKey = (subject: string, gradeLevel: string, term: string = 'Term 1'): string | null => {
  // 1. Normalize Grade Level
  let gradeCode = gradeLevel.replace(/\s+/g, '');
  if (/primary\s*([1-6])/i.test(gradeLevel) || /class\s*([1-6])/i.test(gradeLevel) || /basic\s*([1-6])/i.test(gradeLevel) || /^p([1-6])$/i.test(gradeCode) || /^b([1-6])$/i.test(gradeCode) || /grade\s*([1-6])/i.test(gradeLevel)) {
    const num = gradeLevel.match(/([1-6])/)?.[1] || '1';
    gradeCode = `P${num}`;
  } else if (/jhs\s*([1-3])/i.test(gradeLevel) || /^jhs([1-3])$/i.test(gradeCode) || /basic\s*([7-9])/i.test(gradeLevel) || /^b([7-9])$/i.test(gradeCode) || /grade\s*([7-9])/i.test(gradeLevel)) {
    let num = gradeLevel.match(/([1-3])/)?.[1];
    if (!num) {
      if (gradeLevel.includes('7')) num = '1';
      else if (gradeLevel.includes('8')) num = '2';
      else if (gradeLevel.includes('9')) num = '3';
      else num = '1';
    }
    gradeCode = `JHS${num}`;
  } else if (/kg\s*([1-2])/i.test(gradeLevel) || /^kg([1-2])$/i.test(gradeCode)) {
    const num = gradeLevel.match(/([1-2])/)?.[1] || '1';
    gradeCode = `KG${num}`;
  } else if (/shs\s*([1-3])/i.test(gradeLevel)) {
    gradeCode = 'JHS3';
  }

  // 2. Normalize Subject
  let subjCode = subject.trim();
  const lowerSubj = subject.toLowerCase();
  if (lowerSubj.includes('comput') || lowerSubj.includes('ict') || lowerSubj.includes('information')) subjCode = 'Computing';
  else if (lowerSubj.includes('math')) subjCode = 'Mathematics';
  else if (lowerSubj.includes('science')) subjCode = 'Science';
  else if (lowerSubj.includes('english') || lowerSubj.includes('literacy')) subjCode = 'English';
  else if (lowerSubj.includes('social')) subjCode = 'SocialStudies';
  else if (lowerSubj.includes('rme') || lowerSubj.includes('moral') || lowerSubj.includes('religio')) subjCode = 'RME';
  else if (lowerSubj.includes('french')) subjCode = 'French';
  else if (lowerSubj.includes('creat') || lowerSubj.includes('art') || lowerSubj.includes('design')) subjCode = 'CreativeArts';
  else if (lowerSubj.includes('career') || lowerSubj.includes('technol')) subjCode = 'CareerTechnology';
  else if (lowerSubj.includes('ghana') || lowerSubj.includes('twi') || lowerSubj.includes('fante') || lowerSubj.includes('ga') || lowerSubj.includes('ewe')) subjCode = 'GhanaianLanguage';
  else if (lowerSubj.includes('pe') || lowerSubj.includes('phys') || lowerSubj.includes('health')) subjCode = 'PHE';

  // 3. Normalize Term
  let termCode = 'Term1';
  if (/term\s*2/i.test(term) || /term2/i.test(term)) termCode = 'Term2';
  else if (/term\s*3/i.test(term) || /term3/i.test(term)) termCode = 'Term3';

  // Exact Match Check
  const exactKey = `${subjCode}_${gradeCode}_${termCode}`;
  if (NACCA_SCHEMES[exactKey]) return exactKey;

  // Alternate Subject key alias checks (e.g. Computing vs ICT)
  if (subjCode === 'Computing') {
    const ictKey = `ICT_${gradeCode}_${termCode}`;
    if (NACCA_SCHEMES[ictKey]) return ictKey;
    const ictTerm1 = `ICT_${gradeCode}_Term1`;
    if (NACCA_SCHEMES[ictTerm1]) return ictTerm1;
  }

  // Fallback to Term 1 of same subject & class if Term 2/3 not defined
  const term1Key = `${subjCode}_${gradeCode}_Term1`;
  if (NACCA_SCHEMES[term1Key]) return term1Key;

  // Grade Fallbacks
  if (subjCode === 'Computing' || subjCode === 'ICT') {
    if (NACCA_SCHEMES[`Computing_${gradeCode}_Term1`]) return `Computing_${gradeCode}_Term1`;
    return 'Computing_P3_Term1';
  }

  if (subjCode === 'Science' && gradeCode.startsWith('P')) {
    if (NACCA_SCHEMES[`Science_${gradeCode}_Term1`]) return `Science_${gradeCode}_Term1`;
    return 'Science_P3_Term1';
  }

  // Fuzzy search in dictionary keys
  const fuzzy = Object.keys(NACCA_SCHEMES).find(k => {
    const kLower = k.toLowerCase();
    return kLower.includes(subjCode.toLowerCase()) && kLower.includes(gradeCode.toLowerCase());
  });

  return fuzzy || null;
};

// ─────────────────────────────────────────────────────
// Dropdown Options (Organised by Level and Term)
// ─────────────────────────────────────────────────────

export const PREDEFINED_SCHEME_OPTIONS = [
  // Computing / ICT (All Primary and JHS Classes across all 3 terms)
  { id: "Computing_P1_Term1", label: "Computing – Primary 1 (Term 1)" },
  { id: "Computing_P1_Term2", label: "Computing – Primary 1 (Term 2)" },
  { id: "Computing_P1_Term3", label: "Computing – Primary 1 (Term 3)" },
  { id: "Computing_P3_Term1", label: "Computing – Primary 3 (Term 1) [Official GES Scope]" },
  { id: "Computing_P3_Term2", label: "Computing – Primary 3 (Term 2) [Word Processing]" },
  { id: "Computing_P3_Term3", label: "Computing – Primary 3 (Term 3) [Internet & Scratch]" },
  { id: "Computing_P4_Term1", label: "Computing – Primary 4 (Term 1)" },
  { id: "Computing_P4_Term2", label: "Computing – Primary 4 (Term 2)" },
  { id: "Computing_P4_Term3", label: "Computing – Primary 4 (Term 3)" },
  { id: "Computing_P5_Term1", label: "Computing – Primary 5 (Term 1)" },
  { id: "Computing_P5_Term2", label: "Computing – Primary 5 (Term 2)" },
  { id: "Computing_P5_Term3", label: "Computing – Primary 5 (Term 3)" },
  { id: "Computing_P6_Term1", label: "Computing – Primary 6 (Term 1)" },
  { id: "Computing_P6_Term2", label: "Computing – Primary 6 (Term 2)" },
  { id: "Computing_P6_Term3", label: "Computing – Primary 6 (Term 3)" },
  { id: "Computing_JHS1_Term1", label: "Computing – JHS 1 / Basic 7 (Term 1)" },
  { id: "Computing_JHS1_Term2", label: "Computing – JHS 1 / Basic 7 (Term 2)" },
  { id: "Computing_JHS1_Term3", label: "Computing – JHS 1 / Basic 7 (Term 3)" },
  { id: "Computing_JHS2_Term1", label: "Computing – JHS 2 / Basic 8 (Term 1)" },
  { id: "Computing_JHS2_Term2", label: "Computing – JHS 2 / Basic 8 (Term 2)" },
  { id: "Computing_JHS2_Term3", label: "Computing – JHS 2 / Basic 8 (Term 3)" },
  { id: "Computing_JHS3_Term1", label: "Computing – JHS 3 / Basic 9 (Term 1)" },
  { id: "Computing_JHS3_Term2", label: "Computing – JHS 3 / Basic 9 (Term 2)" },
  { id: "Computing_JHS3_Term3", label: "Computing – JHS 3 / Basic 9 (Term 3) [BECE Prep]" },

  // KG
  { id: "English_KG1_Term1", label: "English Language – KG 1 (Term 1)" },
  { id: "English_KG1_Term2", label: "English Language – KG 1 (Term 2)" },
  { id: "English_KG1_Term3", label: "English Language – KG 1 (Term 3)" },
  { id: "Mathematics_KG1_Term1", label: "Mathematics – KG 1 (Term 1)" },
  { id: "Mathematics_KG1_Term2", label: "Mathematics – KG 1 (Term 2)" },
  { id: "Mathematics_KG1_Term3", label: "Mathematics – KG 1 (Term 3)" },

  // Primary Science & Math
  { id: "Science_P1_Term1", label: "Natural Science – Primary 1 (Term 1)" },
  { id: "Mathematics_P1_Term1", label: "Mathematics – Primary 1 (Term 1)" },
  { id: "English_P1_Term1", label: "English Language – Primary 1 (Term 1)" },
  { id: "Science_P4_Term1", label: "Science – Primary 4 (Term 1)" },
  { id: "Science_P5_Term1", label: "Science – Primary 5 (Term 1)" },
  { id: "Science_P6_Term1", label: "Science – Primary 6 (Term 1)" },

  // JHS Common Core
  { id: "Science_JHS1_Term1", label: "Integrated Science – JHS 1 (Term 1)" },
  { id: "Science_JHS1_Term2", label: "Integrated Science – JHS 1 (Term 2)" },
  { id: "Mathematics_JHS1_Term1", label: "Mathematics – JHS 1 (Term 1)" },
  { id: "Mathematics_JHS1_Term2", label: "Mathematics – JHS 1 (Term 2)" },
  { id: "English_JHS1_Term1", label: "English Language – JHS 1 (Term 1)" },
  { id: "English_JHS1_Term2", label: "English Language – JHS 1 (Term 2)" },
  { id: "SocialStudies_JHS1_Term1", label: "Social Studies – JHS 1 (Term 1)" },
  { id: "RME_JHS1_Term1", label: "RME – JHS 1 (Term 1)" },
  { id: "French_JHS1_Term1", label: "French – JHS 1 (Term 1)" },
  { id: "CreativeArts_JHS1_Term1", label: "Creative Arts – JHS 1 (Term 1)" },
  { id: "Science_JHS2_Term1", label: "Integrated Science – JHS 2 (Term 1)" },
  { id: "Mathematics_JHS2_Term1", label: "Mathematics – JHS 2 (Term 1)" },
  { id: "English_JHS2_Term1", label: "English Language – JHS 2 (Term 1)" },
  { id: "SocialStudies_JHS2_Term1", label: "Social Studies – JHS 2 (Term 1)" },
  { id: "Science_JHS3_Term1", label: "Integrated Science – JHS 3 (Term 1)" },
  { id: "Mathematics_JHS3_Term1", label: "Mathematics – JHS 3 (Term 1)" },
  { id: "English_JHS3_Term1", label: "English Language – JHS 3 (Term 1)" },
  { id: "SocialStudies_JHS3_Term1", label: "Social Studies – JHS 3 (Term 1)" }
];
