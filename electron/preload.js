const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("api", {
  selectFile: () => ipcRenderer.invoke("dialog:openFile"),
  selectFolder: () => ipcRenderer.invoke("dialog:openFolder"),
  parseExam: (filePath) => ipcRenderer.invoke("exam:parse", filePath),
  mixAndExport: (data) => ipcRenderer.invoke("exam:mix", data),
});
