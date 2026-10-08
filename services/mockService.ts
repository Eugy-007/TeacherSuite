import { LessonPlan, LessonRequest } from '../types';

export const generateMockLessonPlan = async (request: LessonRequest, onProgress?: (status: string) => void): Promise<LessonPlan> => {
  return new Promise((resolve) => {
    // Initial status
    if (onProgress) onProgress("Analyzing topic and requirements...");

    // Simulate different stages of generation
    setTimeout(() => {
      if (onProgress) onProgress("Drafting learning objectives...");
    }, 800);

    setTimeout(() => {
      if (onProgress) onProgress("Designing main activities...");
    }, 1600);

    setTimeout(() => {
      if (onProgress) onProgress("Creating differentiation strategies...");
    }, 2400);

    setTimeout(() => {
      if (onProgress) onProgress("Finalizing cross-curricula links...");
    }, 3200);

    setTimeout(() => {
      resolve({
        subject: request.subject,
        topic: request.topic,
        gradeLevel: request.gradeLevel,
        duration: request.duration,
        learningObjectives: [
          "Identify the planets in the solar system in order from the sun.",
          "Describe the key characteristics of inner vs. outer planets.",
          "Understand the concept of orbit and rotation."
        ],
        keyVocabulary: [
          "Orbit", "Rotation", "Terrestrial", "Gas Giant", "Solar System", "Gravity", "Axis"
        ],
        resources: [
          "Solar System video clip (link)",
          "Polystyrene balls of various sizes",
          "Paints and brushes",
          "Large chart paper",
          "Projector"
        ],
        introduction: "Start with a 'Mystery Bag' containing a small ball (Sun) and a marble (Earth). Ask students to predict the size difference. Show a short 2-minute video clip of the planets orbiting the sun. Facilitate a K-W-L chart discussion (What we Know, What we Want to know).",
        mainActivity: "Interactive Solar System Walk: Use the school hallway or playground. Place a 'Sun' object at one end. Students will be assigned different planets and must 'orbit' at scaled distances. Then, back in class, students create a mnemonic device to remember the order of planets (e.g., My Very Educated Mother...).",
        differentiation: {
          low: "Provide a pre-labeled diagram of the solar system for coloring. Focus only on the names and order of the first 4 planets.",
          medium: "Students create the mnemonic and label a blank diagram including the asteroid belt.",
          high: "Research one specific planet's unique features (e.g., rings of Saturn, Red Spot of Jupiter) and present 3 facts to the class."
        },
        assessment: "Formative assessment through observation during the Solar System Walk and review of the mnemonic devices created by students. The K-W-L chart will also be used to assess prior knowledge and new learning.",
        plenary: "Exit Ticket: Write down one new fact learned about a specific planet and the mnemonic device created.",
        crossCurriculaLinks: "Math: Scaling distances (ratios). Art: Drawing/coloring accurate representations of planets. Literacy: Creative writing (Postcard from Mars).",
        rubric: [
          {
            criteria: "Planetary Order",
            excellent: "Correctly identifies all 8 planets in the correct order.",
            good: "Identifies 6-7 planets in correct order.",
            fair: "Identifies fewer than 6 planets or order is significantly incorrect.",
            points: 10
          },
          {
            criteria: "Key Characteristics",
            excellent: "Clearly describes 3+ differences between inner and outer planets.",
            good: "Describes 1-2 differences between inner and outer planets.",
            fair: "Unable to distinguish between inner and outer planets.",
            points: 10
          },
          {
            criteria: "Participation",
            excellent: "Actively participates in the Solar System Walk and discussion.",
            good: "Participates in the walk but is passive in discussion.",
            fair: "Needs constant prompting to participate.",
            points: 5
          }
        ]
      });
    }, 4000); // 4 second mock delay to allow reading of status messages
  });
};