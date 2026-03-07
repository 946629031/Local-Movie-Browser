console.log('Main: Process started');
import { app, BrowserWindow, ipcMain, dialog, Menu, shell } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import { exec } from 'child_process';

function createWindow() {
    const win = new BrowserWindow({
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

    if (!app.isPackaged) {
        win.webContents.openDevTools();
    }
}

// IPC Handlers
ipcMain.handle('get-user-data-path', () => app.getPath('userData'));

ipcMain.handle('fs-readdir', async (_event, folderPath: string) => {
    return fs.promises.readdir(folderPath);
});

ipcMain.handle('fs-stat', async (_event, filePath: string) => {
    const stats = await fs.promises.stat(filePath);
    return {
        isDirectory: stats.isDirectory(),
        size: stats.size,
        birthtime: stats.birthtime.getTime(),
        ctime: stats.ctime.getTime()
    };
});

ipcMain.handle('fs-exists', async (_event, filePath: string) => {
    return fs.existsSync(filePath);
});

ipcMain.handle('fs-writeFile', async (_event, filePath: string, content: string) => {
    await fs.promises.writeFile(filePath, content, 'utf-8');
    return true;
});

ipcMain.handle('fs-readFile', async (_event, filePath: string) => {
    return fs.promises.readFile(filePath, 'utf-8');
});

ipcMain.handle('shell-openPath', async (_event, folderPath: string) => {
    return shell.openPath(folderPath);
});

ipcMain.handle('exec-command', async (_event, command: string) => {
    return new Promise((resolve) => {
        exec(command, (error, stdout, stderr) => {
            resolve({ error: error ? error.message : null, stdout, stderr });
        });
    });
});

ipcMain.handle('select-file', async (_event, currentPath: string) => {
    const result = await dialog.showOpenDialog({
        properties: ['openFile'],
        defaultPath: currentPath,
        filters: [{ name: '可执行文件', extensions: ['exe'] }]
    });
    if (result.canceled) return null;
    return result.filePaths[0];
});

ipcMain.handle('select-folder', async (_event, currentPath: string) => {
    const result = await dialog.showOpenDialog({
        properties: ['openDirectory'],
        defaultPath: currentPath
    });
    if (result.canceled) return null;
    return result.filePaths[0];
});

ipcMain.on('get-user-data-path-sync', (event) => {
    event.returnValue = app.getPath('userData');
});

ipcMain.on('show-app-menu', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    const menu = Menu.getApplicationMenu();
    if (menu && win) {
        menu.popup({ window: win });
    }
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
    }
});
