const { app, BrowserWindow } = require('electron');
const path = require('path');


function createWindow() {
    const win = new BrowserWindow({
        width: 800,
        height: 600,
        webPreferences: {
            preload: path.join(__dirname, 'src/renderer.js'),
            // contextIsolation: true,
            enableRemoteModule: false,

            
            nodeIntegration: true,  // 启用 Node.js 集成
            contextIsolation: false  // 关闭上下文隔离
        }
    });

    win.loadFile('src/index.html');

    // 打开 DevTools
    win.webContents.openDevTools();
}

app.whenReady().then(createWindow)
