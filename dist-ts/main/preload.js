"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
console.log('Preload: Script started');
const electron_1 = require("electron");
const electronAPI = {
    getUserDataPath: () => electron_1.ipcRenderer.invoke('get-user-data-path'),
    getUserDataPathSync: () => electron_1.ipcRenderer.sendSync('get-user-data-path-sync'),
    selectFile: (currentPath) => electron_1.ipcRenderer.invoke('select-file', currentPath),
    selectFolder: (currentPath) => electron_1.ipcRenderer.invoke('select-folder', currentPath),
    showAppMenu: () => electron_1.ipcRenderer.send('show-app-menu'),
    fs: {
        readdir: (path) => electron_1.ipcRenderer.invoke('fs-readdir', path),
        stat: (path) => electron_1.ipcRenderer.invoke('fs-stat', path),
        exists: (path) => electron_1.ipcRenderer.invoke('fs-exists', path),
        writeFile: (path, content) => electron_1.ipcRenderer.invoke('fs-writeFile', path, content),
        readFile: (path) => electron_1.ipcRenderer.invoke('fs-readFile', path),
    },
    shell: {
        openPath: (path) => electron_1.ipcRenderer.invoke('shell-openPath', path),
    },
    exec: (command) => electron_1.ipcRenderer.invoke('exec-command', command),
};
electron_1.contextBridge.exposeInMainWorld('electronAPI', electronAPI);
//# sourceMappingURL=preload.js.map