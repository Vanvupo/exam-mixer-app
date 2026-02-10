const { app, BrowserWindow, ipcMain, dialog } = require("electron");
const path = require("path");

const parser = require("../src/parser");
const mixer = require("../src/mixer");
const exporter = require("../src/exporter");

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
    },
    // icon: path.join(__dirname, "../build/icon.ico"), // chỉ bật nếu có icon
  });

  mainWindow.loadFile(path.join(__dirname, "../src/ui/index.html"));

  // Debug khi cần
  // mainWindow.webContents.openDevTools();
}

app.whenReady().then(() => {
  createWindow();

  ipcMain.handle("dialog:openFile", async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ["openFile"],
      filters: [{ name: "Documents", extensions: ["docx", "txt"] }],
    });
    return result.canceled ? null : result.filePaths[0];
  });

  ipcMain.handle("dialog:openFolder", async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ["openDirectory"],
    });
    return result.canceled ? null : result.filePaths[0];
  });

  ipcMain.handle("exam:parse", async (event, filePath) => {
    try {
      const groups = await parser.parseFile(filePath);
      return { success: true, data: groups };
    } catch (e) {
      console.error(e);
      return { success: false, error: e.message };
    }
  });

  ipcMain.handle("exam:mix", async (event, { rawData, config, outputDir }) => {
    try {
      const codes = mixer.generateExamCodes(config.codes);
      const mixedExams = [];

      for (const code of codes) {
        const mixed = mixer.mixExam(rawData, code, config.header);
        mixedExams.push(mixed);
        await exporter.exportToDocx(mixed, outputDir);
      }

      await exporter.exportAnswerKey(mixedExams, outputDir);

      return {
        success: true,
        message: `✅ Đã xuất ${codes.length} mã đề tại ${outputDir}`,
      };
    } catch (e) {
      console.error(e);
      return { success: false, error: e.message };
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
