console.log('Preload: Script started');
import { contextBridge, ipcRenderer } from 'electron';

// 定义接口类型，方便渲染进程使用
export interface IElectronAPI {
    getUserDataPath: () => Promise<string>;
    getUserDataPathSync: () => string;
    selectFile: (currentPath: string) => Promise<string | null>;
    selectFolder: (currentPath: string) => Promise<string | null>;
    showAppMenu: () => void;
    
    fs: {
        readdir: (path: string) => Promise<string[]>;
        stat: (path: string) => Promise<{
            isDirectory: boolean;
            size: number;
            birthtime: number;
            ctime: number;
        }>;
        exists: (path: string) => Promise<boolean>;
        writeFile: (path: string, content: string) => Promise<boolean>;
        readFile: (path: string) => Promise<string>;
    };
    
    shell: {
        openPath: (path: string) => Promise<string>;
    };
    
    exec: (command: string) => Promise<{ error: string | null; stdout: string; stderr: string }>;
}

const electronAPI: IElectronAPI = {
    getUserDataPath: () => ipcRenderer.invoke('get-user-data-path'),
    getUserDataPathSync: () => ipcRenderer.sendSync('get-user-data-path-sync'),
    selectFile: (currentPath: string) => ipcRenderer.invoke('select-file', currentPath),
    selectFolder: (currentPath: string) => ipcRenderer.invoke('select-folder', currentPath),
    showAppMenu: () => ipcRenderer.send('show-app-menu'),
    
    fs: {
        readdir: (path: string) => ipcRenderer.invoke('fs-readdir', path),
        stat: (path: string) => ipcRenderer.invoke('fs-stat', path),
        exists: (path: string) => ipcRenderer.invoke('fs-exists', path),
        writeFile: (path: string, content: string) => ipcRenderer.invoke('fs-writeFile', path, content),
        readFile: (path: string) => ipcRenderer.invoke('fs-readFile', path),
    },
    
    shell: {
        openPath: (path: string) => ipcRenderer.invoke('shell-openPath', path),
    },
    
    exec: (command: string) => ipcRenderer.invoke('exec-command', command),
};

contextBridge.exposeInMainWorld('electronAPI', electronAPI);

// 为了让全局 window 对象识别 electronAPI
declare global {
    interface Window {
        electronAPI: IElectronAPI;
    }
}
