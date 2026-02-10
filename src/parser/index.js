const fs = require("fs");
const AdmZip = require("adm-zip");

class ExamParser {
  async parseFile(filePath) {
    let rawText = "";
    if (filePath.endsWith(".docx")) {
      const rawTextWithMarkers = this.extractTextWithStyles(filePath);
      rawText = this.normalizeText(rawTextWithMarkers);
    } else if (filePath.endsWith(".txt")) {
      const tempText = fs.readFileSync(filePath, "utf-8");
      rawText = this.normalizeText(tempText);
    }
    return this.processGroups(rawText);
  }

  // 1. Đọc XML (Giữ nguyên)
  extractTextWithStyles(filePath) {
    try {
      const zip = new AdmZip(filePath);
      const contentXml = zip.readAsText("word/document.xml");
      let fullText = "";

      const paraRegex = /<w:p[\s\S]*?>([\s\S]*?)<\/w:p>/g;
      const runRegex = /<w:r[\s\S]*?>([\s\S]*?)<\/w:r>/g;

      let paraMatch;
      while ((paraMatch = paraRegex.exec(contentXml)) !== null) {
        let paraText = "";
        let runMatch;
        while ((runMatch = runRegex.exec(paraMatch[1])) !== null) {
          const runContent = runMatch[0];
          const isBold =
            /<w:b(?:\s|\/|>)/.test(runContent) &&
            !/<w:b\s+w:val="0"/.test(runContent);
          const colorMatch = runContent.match(/<w:color\s+w:val="([^"]*)"/);
          let isColored = false;
          if (
            colorMatch &&
            colorMatch[1] !== "000000" &&
            colorMatch[1] !== "auto"
          )
            isColored = true;
          const textMatch = runContent.match(/<w:t[^>]*>([\s\S]*?)<\/w:t>/);
          if (textMatch) {
            let textPart = textMatch[1]
              .replace(/&lt;/g, "<")
              .replace(/&gt;/g, ">")
              .replace(/&amp;/g, "&")
              .replace(/&quot;/g, '"')
              .replace(/&apos;/g, "'");
            if (isBold && isColored && !textPart.startsWith("*"))
              textPart = "*" + textPart;
            paraText += textPart;
          }
        }
        fullText += paraText + "\n";
      }
      return fullText;
    } catch (e) {
      return "";
    }
  }

  // 2. Chuẩn hóa & Cắt gọt (NÂNG CẤP 🔴)
  normalizeText(text) {
    let processed = text;

    // Xóa thẻ rác XML
    processed = processed
      .replace(/<w:[^>]+>/g, "")
      .replace(/<\/?w:[^>]+>/g, "");
    processed = processed.replace(/[\u200B-\u200D\uFEFF]/g, "");

    // 🔴 TÁCH DÒNG DÍNH (Fix lỗi Part IV bị dính vào câu trước)
    // Tìm dấu chấm, dấu hỏi, hoặc gạch dưới -> Khoảng trắng -> Tìm từ khóa Part/Task/Question
    // Thay thế bằng: Ký tự trước + Xuống dòng + Từ khóa
    processed = processed.replace(
      /([_\.\?])\s+(Part\s+[IVX\d]+|Task\s+\d+|Question\s+\d+|IV\.|V\.)/gi,
      "$1\n$2",
    );

    // Cưỡng chế tách nhóm
    processed = processed.replace(/(\s*<\s*#?g\s*[0-3]\s*>\s*)/gi, "\n$1\n");

    // Fix lỗi khác
    processed = processed.replace(/\*+(\s*<\s*#?g)/gi, "$1");
    processed = processed.replace(
      /([^\n])\s*((?:[\*✔]|\[x\])?\s*[A-D][\.\)])/g,
      "$1\n$2",
    );
    processed = processed.replace(/\n\s*\n/g, "\n");

    return processed;
  }

  // 3. Xử lý nhóm (Giữ nguyên logic Header/Question của bản trước)
  processGroups(text) {
    const lines = text
      .split(/\n+/)
      .map((l) => l.trim())
      .filter((l) => l);
    let groups = [];
    let currentGroup = { type: "g3", questions: [] };
    const groupTagRegex = /^<\s*(#?)g\s*([0-3])\s*>$/i;
    const questionRegex = /^(Câu|Bài|Question)\s*(\d+)\s*[:.]/i;
    const answerRegex = /^(?:[\*✔]|\[x\])?\s*([A-D])[\.\)]\s*(.*)/i;
    const correctMarkerRegex = /[\*✔]|\[x\]/i;
    let currentItem = null;
    const saveCurrentItem = () => {
      if (currentItem) {
        currentGroup.questions.push(currentItem);
        currentItem = null;
      }
    };

    lines.forEach((line) => {
      const groupMatch = line.match(groupTagRegex);
      if (groupMatch) {
        saveCurrentItem();
        if (currentGroup.questions.length > 0) groups.push(currentGroup);
        currentGroup = { type: `g${groupMatch[2]}`, questions: [] };
        return;
      }
      if (questionRegex.test(line)) {
        saveCurrentItem();
        currentItem = {
          content: line.replace(correctMarkerRegex, ""),
          options: [],
          correctAnswer: null,
          isHeader: false,
        };
      } else if (
        currentItem &&
        !currentItem.isHeader &&
        answerRegex.test(line)
      ) {
        let cleanLine = line.replace(correctMarkerRegex, "").trim();
        let isLineCorrect = correctMarkerRegex.test(line);
        const match = cleanLine.match(/([A-D])[\.\)]\s*(.*)/i);
        if (match) {
          let content = match[2].trim();
          if (content.includes("*")) {
            isLineCorrect = true;
            content = content.replace(/\*/g, "").trim();
          }
          currentItem.options.push({
            label: match[1],
            content: content,
            isCorrect: isLineCorrect,
          });
          if (isLineCorrect)
            currentItem.correctAnswer = currentItem.options.length - 1;
        }
      } else {
        if (!currentItem)
          currentItem = {
            content: line,
            options: [],
            correctAnswer: null,
            isHeader: true,
          };
        else if (currentItem.options.length === 0)
          currentItem.content += "\n" + line;
        else {
          saveCurrentItem();
          currentItem = {
            content: line,
            options: [],
            correctAnswer: null,
            isHeader: true,
          };
        }
      }
    });
    saveCurrentItem();
    if (currentGroup.questions.length > 0) groups.push(currentGroup);
    return groups;
  }
}
module.exports = new ExamParser();
