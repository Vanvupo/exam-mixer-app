const {
  Document,
  Packer,
  Paragraph,
  TextRun,
  AlignmentType,
  HeadingLevel,
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle,
  TabStop,
  TabStopType,
  Footer,
  PageNumber,
} = require("docx");
const ExcelJS = require("exceljs"); // Thư viện Excel mới
const fs = require("fs");
const path = require("path");

class ExamExporter {
  // ---------------------------------------------------------
  // 1. XUẤT ĐỀ THI (WORD - GIỮ NGUYÊN FORM CHUẨN)
  // ---------------------------------------------------------
  async exportToDocx(examData, outputDir) {
    const doc = new Document({
      styles: {
        default: {
          document: {
            run: { font: "Times New Roman", size: 26 }, // 13pt
            paragraph: {
              spacing: { line: 240, before: 0, after: 0 }, // Single Spacing
              alignment: AlignmentType.LEFT,
            },
          },
        },
      },
      sections: [
        {
          properties: {
            page: {
              margin: { top: 1134, bottom: 1134, left: 1701, right: 850 }, // Lề chuẩn
            },
          },
          footers: {
            default: new Footer({
              children: [this.createFooter(examData.examCode)],
            }),
          },
          children: [
            this.createHeaderTable(examData.header, examData.examCode),
            new Paragraph({ text: "", spacing: { after: 120 } }),
            ...this.createQuestions(examData.questions),
          ],
        },
      ],
    });

    const buffer = await Packer.toBuffer(doc);
    const fileName = `De_${examData.examCode}_${examData.header.subject || "Thi"}.docx`;
    const fullPath = path.join(outputDir, fileName);
    fs.writeFileSync(fullPath, buffer);
  }

  // ---------------------------------------------------------
  // 2. XUẤT ĐÁP ÁN (EXCEL - MA TRẬN TÔ ĐẬM)
  // ---------------------------------------------------------
  async exportAnswerKey(allExams, outputDir) {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Bảng Đáp Án Tổng Hợp");

    // A. Chuẩn bị dữ liệu
    // Lấy danh sách mã đề và sắp xếp
    const examCodes = allExams.map((e) => e.examCode).sort();

    // Tìm số lượng câu hỏi lớn nhất (để tạo dòng)
    let maxQuestions = 0;
    allExams.forEach((e) => {
      // Chỉ đếm câu hỏi thực (không tính header)
      const qCount = e.questions.filter((q) => !q.isHeader).length;
      if (qCount > maxQuestions) maxQuestions = qCount;
    });

    // B. Tạo Cột (Columns)
    // Cột 1: STT, Các cột sau: Mã đề
    const columns = [
      { header: "Câu \\ Mã", key: "stt", width: 15 },
      ...examCodes.map((code) => ({
        header: code.toString(),
        key: code.toString(),
        width: 15,
      })),
    ];
    sheet.columns = columns;

    // C. Format Header (Dòng 1: Mã đề) -> TÔ ĐẬM
    const headerRow = sheet.getRow(1);
    headerRow.font = {
      name: "Times New Roman",
      size: 13,
      bold: true,
      color: { argb: "FFFFFFFF" },
    };
    headerRow.alignment = { vertical: "middle", horizontal: "center" };
    // Tô nền xanh đậm cho đẹp
    headerRow.eachCell((cell) => {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF0070C0" }, // Màu xanh dương
      };
      cell.border = {
        top: { style: "thin" },
        left: { style: "thin" },
        bottom: { style: "thin" },
        right: { style: "thin" },
      };
    });

    // D. Đổ dữ liệu đáp án
    for (let i = 1; i <= maxQuestions; i++) {
      const rowData = { stt: `Câu ${i}` };

      examCodes.forEach((code) => {
        const exam = allExams.find((e) => e.examCode === code);
        if (exam) {
          const realQuestions = exam.questions.filter((q) => !q.isHeader);
          // Lấy câu hỏi thứ i (index i-1)
          const q = realQuestions[i - 1];

          if (q) {
            // Kiểm tra loại câu hỏi
            if (!q.options || q.options.length === 0) {
              rowData[code] = "TL"; // Tự luận / Writing
            } else {
              const correct = q.options.find((o) => o.isCorrect);
              rowData[code] = correct ? correct.label : "X"; // X là lỗi nếu ko có đáp án đúng
            }
          } else {
            rowData[code] = "-"; // Không có câu này trong mã đề này
          }
        }
      });
      sheet.addRow(rowData);
    }

    // E. Format các dòng dữ liệu (Căn giữa, Font Times)
    sheet.eachRow((row, rowNumber) => {
      if (rowNumber > 1) {
        // Trừ dòng header ra
        row.font = { name: "Times New Roman", size: 12 };
        row.alignment = { vertical: "middle", horizontal: "center" };
        row.eachCell((cell) => {
          cell.border = {
            top: { style: "thin" },
            left: { style: "thin" },
            bottom: { style: "thin" },
            right: { style: "thin" },
          };
          // Nếu là TL (Tự luận) thì tô màu nhẹ để dễ nhìn
          if (cell.value === "TL") {
            cell.font = {
              color: { argb: "FF808080" },
              italic: true,
              name: "Times New Roman",
              size: 11,
            };
          }
        });
      }
    });

    // Lưu file Excel
    await workbook.xlsx.writeFile(
      path.join(outputDir, "Bang_Dap_An_Tong_Hop.xlsx"),
    );
  }

  // ---------------------------------------------------------
  // CÁC HÀM HỖ TRỢ XUẤT WORD (KHÔNG ĐỔI)
  // ---------------------------------------------------------
  createHeaderTable(header, code) {
    return new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: { style: BorderStyle.NONE },
        bottom: { style: BorderStyle.NONE },
        left: { style: BorderStyle.NONE },
        right: { style: BorderStyle.NONE },
        insideVertical: { style: BorderStyle.NONE },
        insideHorizontal: { style: BorderStyle.NONE },
      },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({ text: "SỞ GD&ĐT CÀ MAU", bold: true }),
                  ],
                  alignment: AlignmentType.CENTER,
                  spacing: { line: 240 },
                }),
                new Paragraph({
                  children: [
                    new TextRun({
                      text: (
                        header.school || "TRƯỜNG THCS & THPT..."
                      ).toUpperCase(),
                      bold: true,
                    }),
                  ],
                  alignment: AlignmentType.CENTER,
                  spacing: { line: 240 },
                }),
                new Paragraph({
                  children: [
                    new TextRun({ text: "------------------", bold: true }),
                  ],
                  alignment: AlignmentType.CENTER,
                  spacing: { line: 240 },
                }),
                new Paragraph({
                  children: [
                    new TextRun({
                      text: "(Đề thi có ___ trang)",
                      italics: true,
                      size: 22,
                    }),
                  ],
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 40 },
                }),
              ],
            }),
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: (
                        header.examName || "KIỂM TRA CUỐI KÌ I..."
                      ).toUpperCase(),
                      bold: true,
                    }),
                  ],
                  alignment: AlignmentType.CENTER,
                  spacing: { line: 240 },
                }),
                new Paragraph({
                  children: [
                    new TextRun({
                      text: `MÔN: ${(header.subject || "").toUpperCase()}`,
                      bold: true,
                    }),
                  ],
                  alignment: AlignmentType.CENTER,
                  spacing: { line: 240 },
                }),
                new Paragraph({
                  children: [
                    new TextRun({
                      text: `Thời gian làm bài: ${header.time} phút (không kể thời gian phát đề)`,
                      italics: true,
                      size: 22,
                    }),
                  ],
                  alignment: AlignmentType.CENTER,
                  spacing: { line: 240 },
                }),
              ],
            }),
          ],
        }),
        new TableRow({
          children: [
            new TableCell({
              columnSpan: 2,
              children: [
                new Paragraph({
                  tabStops: [
                    { type: TabStopType.LEFT, position: 6000 },
                    { type: TabStopType.RIGHT, position: 9300 },
                  ],
                  children: [
                    new TextRun({
                      text: "Họ và tên: ........................................................",
                    }),
                    new TextRun({ text: "\tSố báo danh: ......." }),
                    new TextRun({ text: `\tMã đề ${code}`, bold: true }),
                  ],
                  spacing: { before: 100, after: 100 },
                }),
                new Paragraph({
                  border: {
                    bottom: {
                      color: "000000",
                      space: 1,
                      style: BorderStyle.SINGLE,
                      size: 12,
                    },
                  },
                  spacing: { after: 60 },
                }),
              ],
            }),
          ],
        }),
      ],
    });
  }

  createFooter(code) {
    return new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: { style: BorderStyle.NONE },
        bottom: { style: BorderStyle.NONE },
        left: { style: BorderStyle.NONE },
        right: { style: BorderStyle.NONE },
        insideVertical: { style: BorderStyle.NONE },
      },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              children: [new Paragraph({ text: `Mã đề ${code}`, size: 20 })],
              width: { size: 30, type: WidthType.PERCENTAGE },
            }),
            new TableCell({
              children: [
                new Paragraph({
                  children: [
                    new TextRun("Trang "),
                    PageNumber.CURRENT,
                    new TextRun(" / "),
                    PageNumber.TOTAL_PAGES,
                  ],
                  alignment: AlignmentType.CENTER,
                }),
              ],
              width: { size: 40, type: WidthType.PERCENTAGE },
            }),
            new TableCell({
              children: [],
              width: { size: 30, type: WidthType.PERCENTAGE },
            }),
          ],
        }),
      ],
    });
  }

  createQuestions(questions) {
    const elements = [];
    let questionCounter = 1;

    questions.forEach((q) => {
      if (q.isHeader) {
        let remaining = q.content.trim();
        const splitRegex =
          /(.*?\(\d+(?:[.,]\d+)?\s*(?:points?|điểm)\s*\)[\.:\s]*)(.*)/is;
        let isFirstLine = true;
        while (remaining.length > 0) {
          const match = remaining.match(splitRegex);
          if (match) {
            const titlePart = match[1].trim();
            const nextContent = match[2].trim();
            elements.push(
              new Paragraph({
                children: [new TextRun({ text: titlePart, bold: true })],
                spacing: { before: isFirstLine ? 60 : 0, after: 0, line: 240 },
              }),
            );
            remaining = nextContent;
            isFirstLine = false;
          } else {
            const isTitle =
              /^(Part\s|Task\s|Section\s|I\.|II\.|III\.|IV\.|Question\s)/i.test(
                remaining,
              );
            elements.push(
              new Paragraph({
                children: [new TextRun({ text: remaining, bold: isTitle })],
                spacing: {
                  before: isFirstLine ? (isTitle ? 60 : 0) : 0,
                  after: 0,
                  line: 240,
                },
              }),
            );
            break;
          }
        }
      } else {
        let cleanContent = q.content
          .replace(/^(Câu|Bài|Question)\s*\d+[:.]?/, "")
          .trim();
        if (cleanContent === ".") cleanContent = "";
        const validOptions = (q.options || []).filter(
          (o) => o && o.content !== undefined,
        );

        // Logic câu hỏi rỗng (Không nội dung, không đáp án -> Bỏ qua)
        if (cleanContent === "" && validOptions.length === 0) return;

        if (cleanContent === "" && validOptions.length > 0) {
          elements.push(
            new Paragraph({
              tabStops: [
                { type: TabStopType.LEFT, position: 2000 },
                { type: TabStopType.LEFT, position: 4200 },
                { type: TabStopType.LEFT, position: 6400 },
                { type: TabStopType.LEFT, position: 8600 },
              ],
              children: [
                new TextRun({
                  text: `Question ${questionCounter}.`,
                  bold: true,
                }),
                new TextRun({ text: `\tA. ${validOptions[0].content}` }),
                validOptions[1] &&
                  new TextRun({ text: `\tB. ${validOptions[1].content}` }),
                validOptions[2] &&
                  new TextRun({ text: `\tC. ${validOptions[2].content}` }),
                validOptions[3] &&
                  new TextRun({ text: `\tD. ${validOptions[3].content}` }),
              ].filter(Boolean),
              spacing: { before: 60, after: 0, line: 240 },
            }),
          );
        } else {
          elements.push(
            new Paragraph({
              children: [
                new TextRun({
                  text: `Question ${questionCounter}. `,
                  bold: true,
                }),
                new TextRun({ text: cleanContent }),
              ],
              spacing: { before: 60, after: 0, line: 240 },
            }),
          );

          if (validOptions.length > 0) {
            const totalLength = validOptions.reduce(
              (sum, opt) => sum + opt.content.length + 5,
              0,
            );
            if (totalLength < 60) {
              elements.push(
                new Paragraph({
                  tabStops: [
                    { type: TabStopType.LEFT, position: 2300 },
                    { type: TabStopType.LEFT, position: 4600 },
                    { type: TabStopType.LEFT, position: 6900 },
                  ],
                  children: [
                    new TextRun({ text: `A. ${validOptions[0].content}` }),
                    validOptions[1] &&
                      new TextRun({ text: `\tB. ${validOptions[1].content}` }),
                    validOptions[2] &&
                      new TextRun({ text: `\tC. ${validOptions[2].content}` }),
                    validOptions[3] &&
                      new TextRun({ text: `\tD. ${validOptions[3].content}` }),
                  ].filter(Boolean),
                  spacing: { before: 0, after: 0, line: 240 },
                }),
              );
            } else if (totalLength < 120) {
              elements.push(
                new Paragraph({
                  tabStops: [{ type: TabStopType.LEFT, position: 4600 }],
                  children: [
                    new TextRun({ text: `A. ${validOptions[0].content}` }),
                    validOptions[1] &&
                      new TextRun({ text: `\tB. ${validOptions[1].content}` }),
                  ].filter(Boolean),
                  spacing: { before: 0, after: 0, line: 240 },
                }),
              );
              elements.push(
                new Paragraph({
                  tabStops: [{ type: TabStopType.LEFT, position: 4600 }],
                  children: [
                    validOptions[2] &&
                      new TextRun({ text: `C. ${validOptions[2].content}` }),
                    validOptions[3] &&
                      new TextRun({ text: `\tD. ${validOptions[3].content}` }),
                  ].filter(Boolean),
                  spacing: { before: 0, after: 0, line: 240 },
                }),
              );
            } else {
              validOptions.forEach((opt) => {
                elements.push(
                  new Paragraph({
                    children: [
                      new TextRun({ text: `${opt.label}. ${opt.content}` }),
                    ],
                    indent: { left: 360 },
                    spacing: { before: 0, after: 0, line: 240 },
                  }),
                );
              });
            }
          }
        }
        questionCounter++;
      }
    });
    return elements;
  }
}

module.exports = new ExamExporter();
