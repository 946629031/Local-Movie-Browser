const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

// 处理获取应用数据目录
ipcMain.handle('get-user-data-path', () => {
    return app.getPath('userData');
});

// 同步版本
ipcMain.on('get-user-data-path-sync', (event) => {
    event.returnValue = app.getPath('userData');
});


// 处理文件选择 (如播放器 exe)
ipcMain.handle('select-file', async (event, currentPath) => {
    const result = await dialog.showOpenDialog({
        properties: ['openFile'],
        defaultPath: currentPath,
        filters: [{ name: '可执行文件', extensions: ['exe'] }]
    });
    if (result.canceled) return null;
    return result.filePaths[0];
});

// 处理文件夹选择
ipcMain.handle('select-folder', async (event, currentPath) => {


    const result = await dialog.showOpenDialog({
        properties: ['openDirectory'],
        defaultPath: currentPath
    });
    if (result.canceled) return null;
    return result.filePaths[0];
});

// 处理显示应用菜单
ipcMain.on('show-app-menu', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    const { Menu } = require('electron');
    const menu = Menu.getApplicationMenu();
    if (menu) {
        menu.popup({ window: win });
    }
});



function createWindow() {
    const win = new BrowserWindow({
        width: 1600,
        height: 960,
        icon: path.join(__dirname, 'build/icon.png'),
        titleBarStyle: 'hidden',
        titleBarOverlay: {
            color: '#0a0a0c',
            symbolColor: '#ffffff',
            height: 30
        },
        autoHideMenuBar: true,
        webPreferences: {
            preload: path.join(__dirname, 'src/renderer.js'),
            // contextIsolation: true,
            enableRemoteModule: false,

            
            nodeIntegration: true,  // 启用 Node.js 集成
            contextIsolation: false  // 关闭上下文隔离
        }
    });

    win.loadFile('src/index.html');
    
    // 仅在开发环境下打开开发者工具
    if (!app.isPackaged) {
        win.webContents.openDevTools();
    }
}


app.whenReady().then(createWindow)
