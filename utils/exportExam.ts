import { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, Table, TableRow, TableCell, WidthType } from 'docx';
import FileSaver from 'file-saver';
import { ExamPaper, ChalkboardNotes } from '../types';

export const exportExamToDocx = async (exam: ExamPaper, isMarkingScheme: boolean = false) => {
  const children: any[] = [];

  // Header Title
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: (exam.schoolName || 'BASIC EDUCATION SCHOOL').toUpperCase(),
          bold: true,
          size: 28,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: `${exam.examTitle.toUpperCase()} ${exam.setName ? `[${exam.setName.toUpperCase()}] ` : ''}- ${exam.term || 'TERM 1'} (${exam.academicYear || '2026/2027'})`,
          bold: true,
          size: 24,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: `SUBJECT: ${exam.subject.toUpperCase()}   |   CLASS: ${exam.gradeLevel.toUpperCase()}`,
          bold: true,
          size: 22,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: `TIME ALLOWED: ${exam.duration}   |   TOTAL MARKS: ${exam.totalMarks} MARKS`,
          italics: true,
          size: 20,
        }),
      ],
    })
  );

  if (isMarkingScheme) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 200, after: 300 },
        children: [
          new TextRun({
            text: "--- OFFICIAL TEACHER MARKING SCHEME & ANSWER KEY ---",
            bold: true,
            color: "B91C1C",
            size: 24,
          }),
        ],
      })
    );
  } else {
    // Candidate Name and Index Number boxes for students
    children.push(
      new Paragraph({
        spacing: { before: 200, after: 200 },
        children: [
          new TextRun({ text: "CANDIDATE NAME: ____________________________________________________  INDEX NO: _____________", size: 20 }),
        ],
      })
    );
  }

  // General Instructions
  children.push(
    new Paragraph({
      spacing: { before: 150, after: 250 },
      children: [
        new TextRun({ text: "GENERAL INSTRUCTIONS: ", bold: true, size: 20 }),
        new TextRun({ text: exam.instructions || "Answer all questions in Section A and Section B.", italics: true, size: 20 }),
      ],
    })
  );

  // SECTION A: OBJECTIVE TEST
  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 300, after: 150 },
      children: [
        new TextRun({
          text: `SECTION A: OBJECTIVE TEST (${exam.objectiveQuestions.length} MARKS)`,
          bold: true,
          size: 24,
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 200 },
      children: [
        new TextRun({
          text: exam.sectionAInstructions || "Each question is followed by four options lettered A to D. Choose the correct option.",
          italics: true,
          size: 20,
        }),
      ],
    })
  );

  if (isMarkingScheme) {
    // Quick Answer Key Table
    children.push(
      new Paragraph({
        spacing: { before: 100, after: 100 },
        children: [new TextRun({ text: "SECTION A: ANSWER KEY SUMMARY", bold: true, size: 22 })],
      })
    );

    exam.objectiveQuestions.forEach((q, idx) => {
      children.push(
        new Paragraph({
          spacing: { after: 100 },
          children: [
            new TextRun({ text: `${q.questionNumber || idx + 1}. [ ${q.correctAnswer} ] `, bold: true }),
            new TextRun({ text: q.explanation ? ` - ${q.explanation}` : '' }),
          ],
        })
      );
    });
  } else {
    // Objective Questions for Student Paper
    exam.objectiveQuestions.forEach((q, idx) => {
      children.push(
        new Paragraph({
          spacing: { before: 150, after: 80 },
          children: [
            new TextRun({ text: `${q.questionNumber || idx + 1}. `, bold: true }),
            new TextRun({ text: q.question }),
          ],
        })
      );

      q.options.forEach((opt) => {
        children.push(
          new Paragraph({
            indent: { left: 400 },
            spacing: { after: 50 },
            children: [
              new TextRun({ text: `${opt.label}. `, bold: true }),
              new TextRun({ text: opt.text }),
            ],
          })
        );
      });
    });
  }

  // Reading Passage (if present)
  if (exam.readingPassage && exam.readingPassage.body) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 400, after: 150 },
        children: [
          new TextRun({
            text: `READING COMPREHENSION PASSAGE: ${exam.readingPassage.title || ''}`,
            bold: true,
            size: 22,
          }),
        ],
      }),
      new Paragraph({
        spacing: { after: 250 },
        children: [new TextRun({ text: exam.readingPassage.body, size: 20 })],
      })
    );
  }

  // Composition / Essay Prompts (if present)
  if (exam.essayPrompts && exam.essayPrompts.options && exam.essayPrompts.options.length > 0) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_3,
        spacing: { before: 300, after: 100 },
        children: [
          new TextRun({
            text: `PART 1: COMPOSITION / ESSAY [${exam.essayPrompts.title || 'Choose ONE topic'}]`,
            bold: true,
            size: 22,
          }),
        ],
      })
    );
    exam.essayPrompts.options.forEach((opt, idx) => {
      children.push(
        new Paragraph({
          indent: { left: 400 },
          spacing: { after: 80 },
          children: [
            new TextRun({ text: `${idx + 1}. `, bold: true }),
            new TextRun({ text: opt }),
          ],
        })
      );
    });
  }

  // SECTION B: STRUCTURED / THEORY QUESTIONS
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 400, after: 100 },
      children: [
        new TextRun({
          text: "SECTION B",
          bold: true,
          italics: true,
          underline: {},
          size: 24,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 250 },
      children: [
        new TextRun({
          text: exam.sectionBRule || exam.sectionBInstructions || "Answer all questions in this section. (Write your answers in the spaces provided)",
          italics: true,
          bold: true,
          underline: {},
          size: 20,
        }),
      ],
    })
  );

  exam.theoryQuestions.forEach((q, idx) => {
    children.push(
      new Paragraph({
        spacing: { before: 250, after: 100 },
        children: [
          new TextRun({
            text: `${q.questionNumber || idx + 1}. `,
            bold: true,
            size: 22,
          }),
          q.title ? new TextRun({ text: `${q.title} `, bold: true }) : new TextRun({ text: '' }),
          new TextRun({
            text: `(${q.totalMarks} marks)`,
            bold: true,
            size: 20,
          }),
        ],
      })
    );

    if (q.passage) {
      children.push(
        new Paragraph({
          indent: { left: 300 },
          spacing: { after: 150 },
          children: [new TextRun({ text: q.passage, italics: true, size: 20 })],
        })
      );
    }

    if (q.diagramType && q.diagramType !== 'none') {
      const diagramNames: Record<string, string> = {
        mouse: 'Figure: Parts of a Computer Mouse (Labeled A, B, C, D)',
        computer_hardware: 'Figure: Basic Parts of a Desktop Computer (Labeled A, B, C, D)',
        desktop_screen: 'Figure: The GUI Desktop Environment (Labeled A, B, C, D)',
        plant_cell: 'Figure: Structure of a Plant Cell (Labeled A, B, C, D)',
        science_apparatus: 'Figure: Laboratory Heating Apparatus (Labeled A, B, C, D)',
        electric_circuit: 'Figure: Simple Electric Circuit Setup (Labeled A, B, C, D)',
        food_web: 'Figure: Food Web and Ecosystem Trophic Levels (Labeled A, B, C, D)',
        geometry: 'Figure: Right-Angled Triangle (Labeled A, B, C, θ)',
        bar_chart: 'Figure: Bar Chart of Test Scores (Labeled A, B, C, D)',
        custom_image: 'Figure: Question Diagram Illustration'
      };
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          indent: { left: 300 },
          spacing: { before: 100, after: 150 },
          children: [
            new TextRun({ 
              text: `[ ${diagramNames[q.diagramType] || 'Figure: Diagram Illustration'} ]`, 
              bold: true, 
              italics: true, 
              size: 20 
            })
          ],
        })
      );
    }

    q.subQuestions.forEach((sub) => {
      children.push(
        new Paragraph({
          indent: { left: 300 },
          spacing: { before: 120, after: 80 },
          children: [
            new TextRun({ text: `${sub.subLabel}. `, bold: true, size: 20 }),
            new TextRun({ text: `${sub.text} ` , size: 20}),
            new TextRun({ text: `(${sub.marks} mark${sub.marks > 1 ? 's' : ''})`, bold: true, size: 19 }),
          ],
        })
      );

      if (isMarkingScheme && sub.markingGuide) {
        children.push(
          new Paragraph({
            indent: { left: 600 },
            spacing: { after: 120 },
            children: [
              new TextRun({ text: "Marking Guide / Expected Answer: ", bold: true, color: "059669" }),
              new TextRun({ text: sub.markingGuide, italics: true, color: "059669" }),
            ],
          })
        );
      } else if (!isMarkingScheme) {
        // Output clean dotted lines for student handwriting
        const lineCount = Math.max(2, Math.min(6, sub.marks || 2));
        for (let l = 0; l < lineCount; l++) {
          children.push(
            new Paragraph({
              indent: { left: 300 },
              spacing: { after: 80 },
              children: [
                new TextRun({
                  text: "....................................................................................................................................................................",
                  color: "64748B",
                  size: 18,
                }),
              ],
            })
          );
        }
      }
    });
  });

  // End of Paper Footer
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 500, after: 200 },
      children: [
        new TextRun({
          text: "End of Paper",
          bold: true,
          size: 22,
        }),
      ],
    })
  );

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: { top: 720, right: 720, bottom: 720, left: 720 },
          },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const safeFilename = `${exam.subject}_${exam.gradeLevel}_${exam.examTitle}_${isMarkingScheme ? 'Marking_Scheme' : 'Exam_Paper'}`.replace(/[^a-zA-Z0-9_-]/g, '_');
  FileSaver.saveAs(blob, `${safeFilename}.docx`);
};

export const exportChalkboardNotesToDocx = async (notes: ChalkboardNotes) => {
  const children: any[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({ text: "CHALKBOARD & LESSON NOTES SUMMARY", bold: true, size: 28, color: "0F766E" }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 250 },
      children: [
        new TextRun({ text: `SUBJECT: ${notes.subject.toUpperCase()}  |  CLASS: ${notes.gradeLevel.toUpperCase()}  |  TOPIC: ${notes.topic.toUpperCase()}`, bold: true, size: 22 }),
      ],
    }),
    new Paragraph({
      spacing: { after: 150 },
      children: [
        new TextRun({ text: "🎯 Learning Goal: ", bold: true, size: 22 }),
        new TextRun({ text: notes.learningGoal, size: 20 }),
      ],
    }),
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 200, after: 100 },
      children: [new TextRun({ text: "1. KEY DEFINITIONS & RULES", bold: true, size: 24 })],
    })
  ];

  notes.keyDefinitions.forEach(def => {
    children.push(
      new Paragraph({
        indent: { left: 300 },
        spacing: { after: 80 },
        children: [
          new TextRun({ text: `• ${def.term}: `, bold: true }),
          new TextRun({ text: def.definition }),
        ],
      })
    );
  });

  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 200, after: 100 },
      children: [new TextRun({ text: "2. CORE CONCEPTS (CHALKBOARD SUMMARY)", bold: true, size: 24 })],
    })
  );

  notes.coreConcepts.forEach(c => {
    children.push(
      new Paragraph({
        indent: { left: 300 },
        spacing: { after: 80 },
        children: [new TextRun({ text: `• ${c}` })],
      })
    );
  });

  if (notes.workedExamples && notes.workedExamples.length > 0) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 200, after: 100 },
        children: [new TextRun({ text: "3. WORKED EXAMPLES", bold: true, size: 24 })],
      })
    );

    notes.workedExamples.forEach((we, i) => {
      children.push(
        new Paragraph({
          spacing: { before: 100, after: 50 },
          children: [new TextRun({ text: `Example ${i + 1}: ${we.question}`, bold: true })],
        })
      );
      we.stepByStepSolution.forEach((step, sIdx) => {
        children.push(
          new Paragraph({
            indent: { left: 400 },
            spacing: { after: 40 },
            children: [new TextRun({ text: `Step ${sIdx + 1}: ${step}` })],
          })
        );
      });
    });
  }

  if (notes.chalkTable && notes.chalkTable.headers && notes.chalkTable.rows) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 200, after: 100 },
        children: [new TextRun({ text: `📊 ${notes.chalkTable.title || 'SUMMARY TABLE'}`, bold: true, size: 24 })],
      })
    );

    const colCount = notes.chalkTable.headers.length || 1;
    const colWidthPct = Math.floor(100 / colCount);

    const tableRows = [
      new TableRow({
        children: notes.chalkTable.headers.map(h => 
          new TableCell({
            width: { size: colWidthPct, type: WidthType.PERCENTAGE },
            children: [new Paragraph({ children: [new TextRun({ text: h, bold: true })] })]
          })
        )
      }),
      ...notes.chalkTable.rows.map(row => 
        new TableRow({
          children: row.map(cell => 
            new TableCell({
              width: { size: colWidthPct, type: WidthType.PERCENTAGE },
              children: [new Paragraph({ children: [new TextRun({ text: cell })] })]
            })
          )
        })
      )
    ];

    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: tableRows
      })
    );
  }

  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 200, after: 100 },
      children: [new TextRun({ text: "4. CLASS EXERCISE (FOR STUDENT NOTEBOOKS)", bold: true, size: 24 })],
    })
  );

  notes.exerciseQuestions.forEach((q, i) => {
    children.push(
      new Paragraph({
        indent: { left: 300 },
        spacing: { after: 80 },
        children: [
          new TextRun({ text: `${i + 1}. ${q.question} `, bold: true }),
          q.marks ? new TextRun({ text: `[${q.marks} marks]`, italics: true }) : new TextRun({ text: '' }),
        ],
      })
    );
  });

  if (notes.exitTicketQuestions && notes.exitTicketQuestions.length > 0) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 200, after: 100 },
        children: [new TextRun({ text: "🎯 3-MINUTE EXIT TICKET", bold: true, size: 24, color: "D97706" })],
      })
    );
    notes.exitTicketQuestions.forEach((et, i) => {
      children.push(
        new Paragraph({
          indent: { left: 300 },
          spacing: { after: 60 },
          children: [
            new TextRun({ text: `Q${i + 1}: ${et.question}`, bold: true }),
            et.expectedAnswer ? new TextRun({ text: ` (Expected: ${et.expectedAnswer})`, italics: true, color: "059669" }) : new TextRun({ text: '' })
          ]
        })
      );
    });
  }

  if (notes.homeworkPrompt) {
    children.push(
      new Paragraph({
        spacing: { before: 200, after: 100 },
        children: [
          new TextRun({ text: "🏠 Homework: ", bold: true, size: 22, color: "4338CA" }),
          new TextRun({ text: notes.homeworkPrompt, size: 20 }),
        ],
      })
    );
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: { margin: { top: 720, right: 720, bottom: 720, left: 720 } },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const safeFilename = `${notes.subject}_${notes.gradeLevel}_${notes.topic}_Chalkboard_Notes`.replace(/[^a-zA-Z0-9_-]/g, '_');
  FileSaver.saveAs(blob, `${safeFilename}.docx`);
};

export const exportChalkboardStudentHandoutToDocx = async (notes: ChalkboardNotes) => {
  const children: any[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({ text: "STUDENT CLASSROOM NOTEBOOK HANDOUT", bold: true, size: 28, color: "1E40AF" }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 },
      children: [
        new TextRun({ text: `NAME: _____________________________  |  DATE: ____________  |  CLASS: ${notes.gradeLevel.toUpperCase()}`, bold: true, size: 20 }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 },
      children: [
        new TextRun({ text: `TOPIC: ${notes.topic.toUpperCase()} ${notes.subTopic ? `(${notes.subTopic})` : ''}`, bold: true, size: 22 }),
      ],
    }),
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 150, after: 100 },
      children: [new TextRun({ text: "1. KEY DEFINITIONS (FILL IN THE BLANKS)", bold: true, size: 22 })],
    })
  ];

  notes.keyDefinitions.forEach(def => {
    children.push(
      new Paragraph({
        indent: { left: 300 },
        spacing: { after: 120 },
        children: [
          new TextRun({ text: `• ${def.term}: `, bold: true }),
          new TextRun({ text: "__________________________________________________________________________" }),
        ],
      })
    );
  });

  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 150, after: 100 },
      children: [new TextRun({ text: "2. CORE SUMMARY TAKEAWAYS", bold: true, size: 22 })],
    })
  );

  notes.coreConcepts.forEach(c => {
    children.push(
      new Paragraph({
        indent: { left: 300 },
        spacing: { after: 80 },
        children: [new TextRun({ text: `• ${c}` })],
      })
    );
  });

  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 150, after: 100 },
      children: [new TextRun({ text: "3. NOTEBOOK EXERCISE (ANSWER IN YOUR EXERCISE BOOK)", bold: true, size: 22 })],
    })
  );

  notes.exerciseQuestions.forEach((q, i) => {
    children.push(
      new Paragraph({
        indent: { left: 300 },
        spacing: { after: 120 },
        children: [
          new TextRun({ text: `${i + 1}. ${q.question} `, bold: true }),
          q.marks ? new TextRun({ text: `[${q.marks} marks]`, italics: true }) : new TextRun({ text: '' }),
        ],
      }),
      new Paragraph({
        indent: { left: 500 },
        spacing: { after: 120 },
        children: [new TextRun({ text: "Ans: ____________________________________________________________________" })]
      })
    );
  });

  const doc = new Document({
    sections: [
      {
        properties: {
          page: { margin: { top: 720, right: 720, bottom: 720, left: 720 } },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const safeFilename = `${notes.subject}_${notes.gradeLevel}_${notes.topic}_Student_Handout`.replace(/[^a-zA-Z0-9_-]/g, '_');
  FileSaver.saveAs(blob, `${safeFilename}.docx`);
};
