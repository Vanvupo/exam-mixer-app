class ExamMixer {
  // Hàm trộn mảng ngẫu nhiên (Fisher-Yates Shuffle)
  shuffleArray(array) {
    const newArr = [...array];
    for (let i = newArr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [newArr[i], newArr[j]] = [newArr[j], newArr[i]];
    }
    return newArr;
  }

  // Hàm chính: Trộn đề
  mixExam(rawDataGroups, examCode, headerInfo) {
    let finalQuestions = [];

    // Duyệt qua từng nhóm (Group)
    // rawDataGroups là dữ liệu gốc, ta phải COPY ra để trộn không ảnh hưởng bản gốc
    rawDataGroups.forEach((group) => {
      // 🟢 BƯỚC 1: TẠO BẢN SAO SÂU (DEEP COPY)
      // Đây là chìa khóa để mỗi đề có thứ tự khác nhau
      let groupItems = JSON.parse(JSON.stringify(group.questions));

      // 🟢 BƯỚC 2: TÁCH RIÊNG TIÊU ĐỀ (HEADER) VÀ CÂU HỎI
      // Để khi trộn, tiêu đề "Part I..." vẫn nằm đầu, chỉ có câu hỏi bên dưới bị đảo
      const headers = groupItems.filter((q) => q.isHeader);
      let questions = groupItems.filter((q) => !q.isHeader);

      // 🟢 BƯỚC 3: XỬ LÝ THEO LOẠI NHÓM

      // --- Nhóm <g0>: KHÔNG TRỘN GÌ CẢ ---
      if (group.type === "g0") {
        // Giữ nguyên thứ tự gốc
      }

      // --- Nhóm <g1>: CHỈ TRỘN VỊ TRÍ CÂU HỎI (Đáp án giữ nguyên) ---
      else if (group.type === "g1") {
        questions = this.shuffleArray(questions);
      }

      // --- Nhóm <g2>: CHỈ TRỘN ĐÁP ÁN (Vị trí câu hỏi giữ nguyên) ---
      else if (group.type === "g2") {
        questions = this.shuffleOptionsOnly(questions);
      }

      // --- Nhóm <g3>: TRỘN TẤT CẢ (Câu hỏi + Đáp án) ---
      else if (group.type === "g3") {
        // 1. Trộn vị trí các câu hỏi với nhau
        questions = this.shuffleArray(questions);
        // 2. Trộn đáp án trong từng câu
        questions = this.shuffleOptionsOnly(questions);
      }

      // 🟢 BƯỚC 4: GỘP LẠI (HEADER LUÔN Ở TRÊN)
      const processedGroup = [...headers, ...questions];

      // Nối vào danh sách đề thi tổng
      finalQuestions = finalQuestions.concat(processedGroup);
    });

    // 🟢 BƯỚC 5: CHỐNG TRÙNG LẶP ĐÁP ÁN LIÊN TIẾP (Anti-Streak)
    // (VD: Tránh 4 câu liên tiếp đều chọn A)
    this.applyAntiStreak(finalQuestions);

    return {
      examCode: examCode,
      header: headerInfo,
      questions: finalQuestions,
    };
  }

  // Hàm phụ: Chỉ trộn đáp án A,B,C,D bên trong câu hỏi
  shuffleOptionsOnly(questions) {
    const labelMap = ["A", "B", "C", "D", "E", "F"];

    questions.forEach((q) => {
      // Chỉ trộn nếu câu hỏi có đáp án (trắc nghiệm)
      if (q.options && q.options.length > 1) {
        const correctContent = q.options.find((o) => o.isCorrect)?.content;

        // Trộn options
        q.options = this.shuffleArray(q.options);

        // Gán lại nhãn A, B, C, D theo thứ tự mới
        q.options.forEach((opt, idx) => {
          opt.label = labelMap[idx];
          // Cập nhật index đáp án đúng
          if (opt.content === correctContent) {
            q.correctAnswer = idx;
          }
        });
      }
    });
    return questions;
  }

  // Hàm phụ: Kiểm tra và phá chuỗi đáp án trùng nhau (A A A)
  applyAntiStreak(questions) {
    // Chỉ xét các câu hỏi trắc nghiệm (có đáp án)
    const mcqQuestions = questions.filter(
      (q) => !q.isHeader && q.options.length > 0,
    );

    for (let i = 2; i < mcqQuestions.length; i++) {
      const q1 = mcqQuestions[i - 2];
      const q2 = mcqQuestions[i - 1];
      const q3 = mcqQuestions[i];

      // Nếu 3 câu liên tiếp cùng đáp án (VD: A, A, A)
      if (
        q1.correctAnswer !== null &&
        q1.correctAnswer === q2.correctAnswer &&
        q2.correctAnswer === q3.correctAnswer
      ) {
        // Trộn lại đáp án câu thứ 3 cho đến khi nó khác đi
        const currentAns = q3.correctAnswer;
        let attempts = 0;
        while (q3.correctAnswer === currentAns && attempts < 10) {
          this.shuffleOptionsOnly([q3]); // Trộn lại chỉ câu này
          attempts++;
        }
      }
    }
  }

  generateExamCodes(inputCodeStr, count = 4) {
    if (!inputCodeStr || inputCodeStr.trim() === "") {
      return Array.from({ length: count }, (_, i) => 101 + i);
    }
    return inputCodeStr.split(",").map((c) => c.trim());
  }
}

module.exports = new ExamMixer();
