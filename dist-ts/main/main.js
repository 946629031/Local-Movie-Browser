"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
console.log('Main: Process started');
const electron_1 = require("electron");
const path = __importStar(require("path"));
const fs = __importStar(require("fs"));
const child_process_1 = require("child_process");
function createWindow() {
    const win = new electron_1.BrowserWindow({
        width: 1600,
        height: 960,
        titleBarStyle: 'hidden',
        titleBarOverlay: {
            color: '#0a0a0c',
            symbolColor: '#ffffff',
            height: 30
        },
        autoHideMenuBar: true,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true
        }
    });
    const indexPath = path.resolve(__dirname, '..', 'renderer', 'index.html').replace(/\\/g, '/');
    console.log(`Main: Loading ${indexPath}`);
    win.loadURL(`file:///${indexPath}`);
    win.webContents.on('did-fail-load', (_event, errorCode, errorDescription) => {
        console.error(`Main: Renderer failed to load: ${errorCode} - ${errorDescription}`);
    });
    if (!electron_1.app.isPackaged) {
        win.webContents.openDevTools();
    }
}
// IPC Handlers
electron_1.ipcMain.handle('get-user-data-path', () => electron_1.app.getPath('userData'));
electron_1.ipcMain.handle('fs-readdir', async (_event, folderPath) => {
    return fs.promises.readdir(folderPath);
});
electron_1.ipcMain.handle('fs-stat', async (_event, filePath) => {
    const stats = await fs.promises.stat(filePath);
    return {
        isDirectory: stats.isDirectory(),
        size: stats.size,
        birthtime: stats.birthtime.getTime(),
        ctime: stats.ctime.getTime()
    };
});
electron_1.ipcMain.handle('fs-exists', async (_event, filePath) => {
    return fs.existsSync(filePath);
});
electron_1.ipcMain.handle('fs-writeFile', async (_event, filePath, content) => {
    await fs.promises.writeFile(filePath, content, 'utf-8');
    return true;
});
electron_1.ipcMain.handle('fs-readFile', async (_event, filePath) => {
    return fs.promises.readFile(filePath, 'utf-8');
});
electron_1.ipcMain.handle('shell-openPath', async (_event, folderPath) => {
    return electron_1.shell.openPath(folderPath);
});
electron_1.ipcMain.handle('exec-command', async (_event, command) => {
    return new Promise((resolve) => {
        (0, child_process_1.exec)(command, (error, stdout, stderr) => {
            resolve({ error: error ? error.message : null, stdout, stderr });
        });
    });
});
electron_1.ipcMain.handle('select-file', async (_event, currentPath) => {
    const result = await electron_1.dialog.showOpenDialog({
        properties: ['openFile'],
        defaultPath: currentPath,
        filters: [{ name: '可执行文件', extensions: ['exe'] }]
    });
    if (result.canceled)
        return null;
    return result.filePaths[0];
});
electron_1.ipcMain.handle('select-folder', async (_event, currentPath) => {
    const result = await electron_1.dialog.showOpenDialog({
        properties: ['openDirectory'],
        defaultPath: currentPath
    });
    if (result.canceled)
        return null;
    return result.filePaths[0];
});
electron_1.ipcMain.on('get-user-data-path-sync', (event) => {
    event.returnValue = electron_1.app.getPath('userData');
});
electron_1.ipcMain.on('show-app-menu', (event) => {
    const win = electron_1.BrowserWindow.fromWebContents(event.sender);
    const menu = electron_1.Menu.getApplicationMenu();
    if (menu && win) {
        menu.popup({ window: win });
    }
});
electron_1.app.whenReady().then(createWindow);
electron_1.app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        electron_1.app.quit();
    }
});
electron_1.app.on('activate', () => {
    if (electron_1.BrowserWindow.getAllWindows().length === 0) {
        createWindow();
    }
});
//# sourceMappingURL=main.js.map