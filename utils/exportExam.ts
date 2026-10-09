import { 
  Document, 
  Packer, 
  Paragraph, 
  TextRun, 
  HeadingLevel, 
  AlignmentType, 
  Table, 
  TableRow, 
  TableCell, 
  WidthType,
  BorderStyle,
  PageBorderDisplay,
  PageBorderOffsetFrom,
  VerticalAlign
} from 'docx';
import FileSaver from 'file-saver';
import { ExamPaper, ChalkboardNotes } from '../types';
import { normalizeGESClassName } from '../services/curriculumMatcher';

export interface ExportExamDocxOptions {
  columnLayout?: '2-col' | '1-col';
  showSchoolHeader?: boolean;
  activeSet?: 'Set A' | 'Set B';
}

export const exportExamToDocx = async (
  exam: ExamPaper, 
  isMarkingScheme: boolean = false,
  options: ExportExamDocxOptions = {}
) => {
  const children: any[] = [];
  const columnLayout = options.columnLayout || '2-col';
  const showSchoolHeader = options.showSchoolHeader !== false;
  const activeSet = options.activeSet || exam.setName || 'Set A';

  // 1. Header Table (matching screen: Left School Logo, Center Blue Box, Right Time)
  if (showSchoolHeader) {
    const headerTable = new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: { style: BorderStyle.NONE },
        bottom: { style: BorderStyle.NONE },
        left: { style: BorderStyle.NONE },
        right: { style: BorderStyle.NONE },
        insideHorizontal: { style: BorderStyle.NONE },
        insideVertical: { style: BorderStyle.NONE },
      },
      rows: [
        new TableRow({
          children: [
            // Left: School Logo Box
            new TableCell({
              width: { size: 18, type: WidthType.PERCENTAGE },
              verticalAlign: VerticalAlign.CENTER,
              borders: {
                top: { style: BorderStyle.SINGLE, size: 8, color: "000000" },
                bottom: { style: BorderStyle.SINGLE, size: 8, color: "000000" },
                left: { style: BorderStyle.SINGLE, size: 8, color: "000000" },
                right: { style: BorderStyle.SINGLE, size: 8, color: "000000" },
              },
              margins: { top: 120, bottom: 120, left: 100, right: 100 },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [
                    new TextRun({
                      text: "School logo",
                      size: 18,
                      color: "64748B",
                      font: "Arial"
                    })
                  ]
                })
              ]
            }),

            // Center: Blue Box with School Name & Exam Details
            new TableCell({
              width: { size: 64, type: WidthType.PERCENTAGE },
              verticalAlign: VerticalAlign.CENTER,
              borders: {
                top: { style: BorderStyle.SINGLE, size: 16, color: "1D4ED8" },
                bottom: { style: BorderStyle.SINGLE, size: 16, color: "1D4ED8" },
                left: { style: BorderStyle.SINGLE, size: 16, color: "1D4ED8" },
                right: { style: BorderStyle.SINGLE, size: 16, color: "1D4ED8" },
              },
              margins: { top: 100, bottom: 100, left: 150, right: 150 },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { after: 40 },
                  children: [
                    new TextRun({
                      text: (exam.schoolName || 'HONEYDEW SCHOOL').toUpperCase(),
                      bold: true,
                      size: 26,
                      font: "Times New Roman"
                    })
                  ]
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { after: 30 },
                  children: [
                    new TextRun({
                      text: `${exam.examTitle.toUpperCase()} [${activeSet.toUpperCase()}] - ${exam.term?.toUpperCase() || 'TERM 1'} (${exam.academicYear || '2026/2027'})`,
                      bold: true,
                      underline: {},
                      size: 20,
                      font: "Times New Roman"
                    })
                  ]
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { after: 30 },
                  children: [
                    new TextRun({
                      text: `SUBJECT: ${exam.subject.toUpperCase()}`,
                      bold: true,
                      underline: {},
                      size: 20,
                      font: "Times New Roman"
                    })
                  ]
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [
                    new TextRun({
                      text: `CLASS: ${normalizeGESClassName(exam.gradeLevel).toUpperCase()}`,
                      bold: true,
                      underline: {},
                      size: 20,
                      font: "Times New Roman"
                    })
                  ]
                })
              ]
            }),

            // Right: Time Allowed
            new TableCell({
              width: { size: 18, type: WidthType.PERCENTAGE },
              verticalAlign: VerticalAlign.CENTER,
              borders: {
                top: { style: BorderStyle.NONE },
                bottom: { style: BorderStyle.NONE },
                left: { style: BorderStyle.NONE },
                right: { style: BorderStyle.NONE },
              },
              margins: { left: 100, right: 60 },
              children: [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  children: [
                    new TextRun({
                      text: "TIME:",
                      bold: true,
                      size: 20,
                      font: "Times New Roman"
                    })
                  ]
                }),
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  children: [
                    new TextRun({
                      text: exam.duration || "1 hr 45 min",
                      bold: true,
                      size: 20,
                      font: "Times New Roman"
                    })
                  ]
                })
              ]
            })
          ]
        })
      ]
    });

    children.push(headerTable);
  }

  // 2. Heavy horizontal rule
  children.push(
    new Paragraph({
      spacing: { before: 80, after: 80 },
      border: {
        bottom: { style: BorderStyle.SINGLE, size: 16, color: "000000", space: 1 }
      }
    })
  );

  // 3. Name & Date Row (or Confidential Marking Scheme strip)
  if (isMarkingScheme) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 60, after: 60 },
        children: [
          new TextRun({
            text: "*** OFFICIAL CONFIDENTIAL TEACHER MARKING SCHEME & MODEL ANSWERS ***",
            bold: true,
            color: "B91C1C",
            size: 22,
            font: "Times New Roman"
          })
        ]
      })
    );
  } else {
    children.push(
      new Paragraph({
        spacing: { before: 60, after: 60 },
        children: [
          new TextRun({
            text: "Name: .....................................................................................................   ",
            bold: true,
            size: 20,
            font: "Times New Roman"
          }),
          new TextRun({
            text: "Date: ............................................",
            bold: true,
            size: 20,
            font: "Times New Roman"
          })
        ]
      })
    );
  }

  // 4. Heavy horizontal rule
  children.push(
    new Paragraph({
      spacing: { before: 80, after: 80 },
      border: {
        bottom: { style: BorderStyle.SINGLE, size: 16, color: "000000", space: 1 }
      }
    })
  );

  // 5. SECTION A Heading
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 100, after: 30 },
      children: [
        new TextRun({
          text: "SECTION A",
          bold: true,
          italics: true,
          underline: {},
          size: 24,
          font: "Times New Roman"
        })
      ]
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 120 },
      children: [
        new TextRun({
          text: "Choose the correct answer. (1 mark each)",
          bold: true,
          italics: true,
          underline: {},
          size: 20,
          font: "Times New Roman"
        })
      ]
    })
  );

  // 6. Section A Questions Layout (2-Column or 1-Column)
  const formatQuestionParagraphs = (q: any, idx: number) => {
    const paras: Paragraph[] = [];
    paras.push(
      new Paragraph({
        spacing: { before: 90, after: 30 },
        children: [
          new TextRun({
            text: `${q.questionNumber || idx + 1}. `,
            bold: true,
            size: 20,
            font: "Times New Roman"
          }),
          new TextRun({
            text: q.question,
            size: 20,
            font: "Times New Roman"
          })
        ]
      })
    );

    q.options.forEach((opt: any) => {
      const isCorrect = isMarkingScheme && opt.label === q.correctAnswer;
      paras.push(
        new Paragraph({
          indent: { left: 240 },
          spacing: { after: 20 },
          children: [
            new TextRun({
              text: `${opt.label}. `,
              bold: true,
              size: 20,
              font: "Times New Roman"
            }),
            new TextRun({
              text: opt.text,
              size: 20,
              font: "Times New Roman"
            }),
            ...(isCorrect ? [
              new TextRun({
                text: "  ✓ [CORRECT]",
                bold: true,
                color: "059669",
                size: 18
              })
            ] : [])
          ]
        })
      );
    });

    return paras;
  };

  if (columnLayout === '1-col') {
    exam.objectiveQuestions.forEach((q, idx) => {
      children.push(...formatQuestionParagraphs(q, idx));
    });
  } else {
    // 2-Column layout matching preview with vertical dividing rule
    const total = exam.objectiveQuestions.length;
    const mid = Math.ceil(total / 2);
    const col1 = exam.objectiveQuestions.slice(0, mid);
    const col2 = exam.objectiveQuestions.slice(mid);

    const leftParas: Paragraph[] = [];
    col1.forEach((q, i) => {
      leftParas.push(...formatQuestionParagraphs(q, i));
    });

    const rightParas: Paragraph[] = [];
    col2.forEach((q, i) => {
      rightParas.push(...formatQuestionParagraphs(q, mid + i));
    });

    const questionsTable = new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: { style: BorderStyle.NONE },
        bottom: { style: BorderStyle.NONE },
        left: { style: BorderStyle.NONE },
        right: { style: BorderStyle.NONE },
        insideHorizontal: { style: BorderStyle.NONE },
        insideVertical: { style: BorderStyle.NONE },
      },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              borders: {
                top: { style: BorderStyle.NONE },
                bottom: { style: BorderStyle.NONE },
                left: { style: BorderStyle.NONE },
                right: { style: BorderStyle.SINGLE, size: 8, color: "000000" }
              },
              margins: { right: 180 },
              children: leftParas
            }),
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              borders: {
                top: { style: BorderStyle.NONE },
                bottom: { style: BorderStyle.NONE },
                left: { style: BorderStyle.NONE },
                right: { style: BorderStyle.NONE }
              },
              margins: { left: 180 },
              children: rightParas
            })
          ]
        })
      ]
    });

    children.push(questionsTable);
  }

  // 7. Reading Comprehension Passage (if present)
  if (exam.readingPassage && exam.readingPassage.body) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 350, after: 120 },
        children: [
          new TextRun({
            text: `READING COMPREHENSION PASSAGE: ${exam.readingPassage.title || ''}`,
            bold: true,
            size: 22,
            font: "Times New Roman"
          }),
        ],
      }),
      new Paragraph({
        spacing: { after: 200 },
        children: [new TextRun({ text: exam.readingPassage.body, size: 20, font: "Times New Roman" })],
      })
    );
  }

  // 8. Composition / Essay Prompts (if present)
  if (exam.essayPrompts && exam.essayPrompts.options && exam.essayPrompts.options.length > 0) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_3,
        spacing: { before: 250, after: 80 },
        children: [
          new TextRun({
            text: `PART 1: COMPOSITION / ESSAY [${exam.essayPrompts.title || 'Choose ONE topic'}]`,
            bold: true,
            size: 22,
            font: "Times New Roman"
          }),
        ],
      })
    );
    exam.essayPrompts.options.forEach((opt, idx) => {
      children.push(
        new Paragraph({
          indent: { left: 300 },
          spacing: { after: 60 },
          children: [
            new TextRun({ text: `${idx + 1}. `, bold: true, size: 20, font: "Times New Roman" }),
            new TextRun({ text: opt, size: 20, font: "Times New Roman" }),
          ],
        })
      );
    });
  }

  // 9. SECTION B: STRUCTURED / THEORY QUESTIONS (if present)
  if (exam.theoryQuestions && exam.theoryQuestions.length > 0) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 350, after: 80 },
        children: [
          new TextRun({
            text: "SECTION B",
            bold: true,
            italics: true,
            underline: {},
            size: 24,
            font: "Times New Roman"
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 200 },
        children: [
          new TextRun({
            text: exam.sectionBRule || exam.sectionBInstructions || "Answer all questions in this section. (Write your answers in the spaces provided)",
            italics: true,
            bold: true,
            underline: {},
            size: 20,
            font: "Times New Roman"
          }),
        ],
      })
    );

    exam.theoryQuestions.forEach((tq, idx) => {
      children.push(
        new Paragraph({
          spacing: { before: 200, after: 80 },
          children: [
            new TextRun({
              text: `${tq.questionNumber || idx + 1}. `,
              bold: true,
              size: 22,
              font: "Times New Roman"
            }),
            tq.title ? new TextRun({ text: `${tq.title} `, bold: true, size: 22, font: "Times New Roman" }) : new TextRun({ text: '' }),
            new TextRun({
              text: `(${tq.totalMarks} marks)`,
              bold: true,
              size: 20,
              font: "Times New Roman"
            }),
          ],
        })
      );

      if (tq.passage) {
        children.push(
          new Paragraph({
            indent: { left: 300 },
            spacing: { after: 120 },
            children: [new TextRun({ text: tq.passage, italics: true, size: 20, font: "Times New Roman" })],
          })
        );
      }

      if (tq.diagramType && tq.diagramType !== 'none') {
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
                text: `[ ${diagramNames[tq.diagramType] || 'Figure: Diagram Illustration'} ]`, 
                bold: true, 
                italics: true, 
                size: 20,
                font: "Times New Roman"
              })
            ],
          })
        );
      }

      tq.subQuestions.forEach((sub) => {
        children.push(
          new Paragraph({
            indent: { left: 300 },
            spacing: { before: 100, after: 60 },
            children: [
              new TextRun({ text: `(${sub.subLabel || 'a'}) `, bold: true, size: 20, font: "Times New Roman" }),
              new TextRun({ text: `${sub.text} `, size: 20, font: "Times New Roman" }),
              new TextRun({ text: `(${sub.marks} mark${sub.marks > 1 ? 's' : ''})`, bold: true, size: 19, font: "Times New Roman" }),
            ],
          })
        );

        if (isMarkingScheme && sub.markingGuide) {
          children.push(
            new Paragraph({
              indent: { left: 500 },
              spacing: { after: 100 },
              children: [
                new TextRun({ text: "Marking Guide / Expected Answer: ", bold: true, color: "059669", font: "Times New Roman" }),
                new TextRun({ text: sub.markingGuide, italics: true, color: "059669", font: "Times New Roman" }),
              ],
            })
          );
        } else if (!isMarkingScheme) {
          const lineCount = Math.max(2, Math.min(5, sub.marks || 2));
          for (let l = 0; l < lineCount; l++) {
            children.push(
              new Paragraph({
                indent: { left: 300 },
                spacing: { after: 60 },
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
  }

  // 10. End of Paper Footer
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 400, after: 60 },
      children: [
        new TextRun({
          text: "End of Paper",
          bold: true,
          size: 22,
          font: "Times New Roman"
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 100 },
      children: [
        new TextRun({
          text: "Printed via LessonPlanner AI Examination System • Standard NaCCA Curriculum Alignment",
          color: "64748B",
          size: 16,
          font: "Arial"
        }),
      ],
    })
  );

  // 11. Document with page outer solid black border
  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: { top: 720, right: 720, bottom: 720, left: 720 },
            borders: {
              pageBorders: {
                display: PageBorderDisplay.ALL_PAGES,
                offsetFrom: PageBorderOffsetFrom.PAGE,
              },
              pageBorderTop: { style: BorderStyle.SINGLE, size: 16, color: '000000' },
              pageBorderBottom: { style: BorderStyle.SINGLE, size: 16, color: '000000' },
              pageBorderLeft: { style: BorderStyle.SINGLE, size: 16, color: '000000' },
              pageBorderRight: { style: BorderStyle.SINGLE, size: 16, color: '000000' },
            }
          },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const safeFilename = `${exam.subject}_${normalizeGESClassName(exam.gradeLevel)}_${exam.examTitle}_[${activeSet}]_${isMarkingScheme ? 'Marking_Scheme' : 'Exam_Paper'}`.replace(/[^a-zA-Z0-9_\[\]-]/g, '_');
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
