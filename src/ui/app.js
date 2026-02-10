document.addEventListener("DOMContentLoaded", () => {
  let rawGroups = []; // Đổi tên biến từ rawQuestions -> rawGroups cho đúng bản chất

  const btnSelectFile = document.getElementById("btnSelectFile");
  const btnProcess = document.getElementById("btnProcess");
  const previewArea = document.getElementById("previewArea");
  const statsArea = document.getElementById("stats");
  const msgArea = document.getElementById("message");

  // Map mô tả loại nhóm để hiển thị cho dễ hiểu
  const groupDescriptions = {
    g0: "🔒 Không trộn (Cố định)",
    g1: "🔀 Chỉ trộn câu hỏi",
    g2: "🔀 Chỉ trộn đáp án",
    g3: "☢️ Trộn tất cả (Câu hỏi + Đáp án)",
  };

  // 1. Chọn file
  btnSelectFile.addEventListener("click", async () => {
    const path = await window.api.selectFile();
    if (!path) return;

    document.getElementById("filePath").innerText = path;
    msgArea.innerText = "Đang phân tích cấu trúc...";

    // Gọi Backend Parse
    const result = await window.api.parseExam(path);

    if (result.success) {
      rawGroups = result.data; // Nhận về mảng Groups
      renderPreview(rawGroups);
      btnProcess.disabled = false;
      msgArea.innerText = "Phân tích xong! Sẵn sàng trộn.";
      msgArea.style.color = "blue";
    } else {
      msgArea.innerText = "Lỗi: " + result.error;
      msgArea.style.color = "red";
    }
  });

  // 2. Render Preview (Logic mới hỗ trợ Group)
  function renderPreview(groups) {
    previewArea.innerHTML = "";

    let totalQuestions = 0;

    // Duyệt qua từng nhóm
    groups.forEach((group, gIndex) => {
      totalQuestions += group.questions.length;

      // Tạo khung chứa nhóm
      const groupDiv = document.createElement("div");
      groupDiv.className = "group-container";
      groupDiv.style.border = "1px dashed #999";
      groupDiv.style.padding = "10px";
      groupDiv.style.marginBottom = "15px";
      groupDiv.style.background = "#fafafa";

      // Tiêu đề nhóm
      const groupTitle = document.createElement("h3");
      groupTitle.innerText = `Phần ${gIndex + 1}: <${group.type}> - ${groupDescriptions[group.type] || "Tùy chỉnh"}`;
      groupTitle.style.color = "#d63384";
      groupTitle.style.marginTop = "0";
      groupDiv.appendChild(groupTitle);

      // Duyệt qua các câu hỏi trong nhóm
      group.questions.forEach((q, qIndex) => {
        const div = document.createElement("div");
        div.className = "question-block";
        div.style.marginBottom = "10px";
        div.style.padding = "10px";
        div.style.background = "#fff";
        div.style.border = "1px solid #eee";

        // Hiển thị nội dung câu hỏi
        // Cắt bỏ tag <g> hoặc [#] nếu còn sót để preview cho đẹp
        let displayContent = q.content;

        let html = `<div class="q-title" style="font-weight:bold;">${displayContent}</div>`;

        // Hiển thị đáp án
        if (q.options && q.options.length > 0) {
          html += `<div style="margin-left: 20px; color: #555;">`;
          q.options.forEach((opt) => {
            const isCorrectStyle = opt.isCorrect
              ? "color:green; font-weight:bold;"
              : "";
            const checkMark = opt.isCorrect ? "✔" : "";
            html += `<div style="${isCorrectStyle}">${opt.label}. ${opt.content} ${checkMark}</div>`;
          });
          html += `</div>`;
        } else {
          html += `<div style="font-style:italic; color:#888;">(Nội dung dẫn dắt/Tiêu đề - Không có đáp án)</div>`;
        }

        div.innerHTML = html;
        groupDiv.appendChild(div);
      });

      previewArea.appendChild(groupDiv);
    });

    statsArea.innerHTML = `Tổng cộng: <b>${groups.length}</b> nhóm, <b>${totalQuestions}</b> câu hỏi.`;
  }

  // 3. Xử lý Trộn & Xuất
  btnProcess.addEventListener("click", async () => {
    const config = {
      codes: document.getElementById("examCodes").value,
      header: {
        school: document.getElementById("schoolName").value,
        subject: document.getElementById("subject").value,
        examName: document.getElementById("examName").value,
        time: document.getElementById("time").value,
      },
    };

    const outputDir = await window.api.selectFolder();
    if (!outputDir) return;

    msgArea.innerText = "Đang trộn và xuất file...";

    // Gửi rawGroups xuống backend
    const result = await window.api.mixAndExport({
      rawData: rawGroups, // Lưu ý: key đổi thành rawData để khớp main.js
      config,
      outputDir,
    });

    if (result.success) {
      msgArea.innerText = result.message;
      msgArea.style.color = "green";
    } else {
      msgArea.innerText = "Lỗi: " + result.error;
      msgArea.style.color = "red";
    }
  });
});
