// renderer/js/fileSystem.ts
import { config } from './config';

// 定义接口类型
export interface FolderFiles {
    videos: string[];
    images: string[];
}

export interface Shortcut {
    name: string;
    path: string;
}

const electronAPI = window.electronAPI;

// 递归获取指定目录下的所有文件夹
export async function getFolders(dir: string): Promise<string[]> {
    let results: string[] = [];
    try {
        const list = await electronAPI.fs.readdir(dir);
        for (const file of list) {
            const filePath = `${dir}/${file}`.replace(/\/+/g, '/'); // 简单 Path 处理
            const stat = await electronAPI.fs.stat(filePath);

            if (stat && stat.isDirectory) {
                results.push(filePath);
                const subFolders = await getFolders(filePath);
                results = results.concat(subFolders);
            }
        }
    } catch (error) {
        console.error('读取文件夹失败:', error);
    }
    return results;
}

// 从多个目录路径获取所有文件夹
export async function getFoldersFromMultiplePaths(directoryPaths: string[]): Promise<string[]> {
    let allFolders: string[] = [];
    for (const dirPath of directoryPaths) {
        try {
            if (await electronAPI.fs.exists(dirPath)) {
                allFolders.push(dirPath);
                const folders = await getFolders(dirPath);
                allFolders = allFolders.concat(folders);
                console.log(`从 ${dirPath} 扫描到 ${folders.length + 1} 个文件夹`);
            }
        } catch (error) {
            console.error(`扫描路径 ${dirPath} 失败:`, error);
        }
    }
    return allFolders;
}

// 将文件夹列表保存至应用数据目录
export async function saveFoldersToFile(folders: string[]): Promise<void> {
    try {
        const folderList = folders.join('\n');
        await electronAPI.fs.writeFile(config.dataFiles.output, folderList);
        console.log(`文件夹列表已保存至: ${config.dataFiles.output}`);
    } catch (error) {
        console.error('保存文件夹列表失败:', error);
    }
}

// 获取当前文件夹中的文件（图片和视频）
export async function getFilesInFolder(folder: string): Promise<FolderFiles> {
    const files: FolderFiles = { videos: [], images: [] };
    try {
        const list = await electronAPI.fs.readdir(folder);
        for (const file of list) {
            const filePath = `${folder}/${file}`.replace(/\/+/g, '/');
            const ext = `.${file.split('.').pop()?.toLowerCase() || ''}`;
            if (config.fileTypes.videos.includes(ext)) {
                files.videos.push(filePath);
            } else if (config.fileTypes.images.includes(ext)) {
                files.images.push(filePath);
            }
        }
    } catch (error) {
        console.error('读取文件夹文件失败:', error);
    }
    return files;
}

// 获取文件夹中的快捷方式 (暂时不做深度解析)
export async function getShortcutsInFolder(folder: string): Promise<Shortcut[]> {
    const shortcuts: Shortcut[] = [];
    try {
        const list = await electronAPI.fs.readdir(folder);
        for (const file of list) {
            const ext = `.${file.split('.').pop()?.toLowerCase() || ''}`;
            if (ext === '.lnk') {
                shortcuts.push({
                    name: file.replace('.lnk', ''),
                    path: `${folder}/${file}`.replace(/\/+/g, '/')
                });
            }
        }
    } catch (error) {
        console.error('读取快捷方式失败:', error);
    }
    return shortcuts;
}

// 读取Windows快捷方式的目标路径
export async function getShortcutTarget(shortcutPath: string): Promise<string | null> {
    const psCommand = `$shell = New-Object -ComObject WScript.Shell; $shortcut = $shell.CreateShortcut("${shortcutPath.replace(/\//g, '\\\\')}"); $shortcut.TargetPath`;
    const result = await electronAPI.exec(`powershell -Command "${psCommand}"`);
    if (result.error) {
        console.error('读取快捷方式目标失败:', result.error);
        return null;
    }
    return result.stdout.trim() || null;
}

// 递归计算文件夹大小
export async function getFolderSize(folderPath: string): Promise<number> {
    let totalSize = 0;
    try {
        const items = await electronAPI.fs.readdir(folderPath);
        for (const item of items) {
            const itemPath = `${folderPath}/${item}`.replace(/\/+/g, '/');
            try {
                const stat = await electronAPI.fs.stat(itemPath);
                if (stat.isDirectory) {
                    totalSize += await getFolderSize(itemPath);
                } else {
                    totalSize += stat.size;
                }
            } catch (error) {
                // 忽略
            }
        }
    } catch (error) {
        // console.error(`无法读取文件夹: ${folderPath}`, error);
    }
    return totalSize;
}

// 格式化文件大小
export function formatFileSize(bytes: number): string {
    const mb = bytes / (1024 * 1024);
    if (mb >= 1024) {
        const gb = mb / 1024;
        return `${gb.toFixed(1)}G`;
    } else {
        return `${Math.round(mb)}M`;
    }
}

// 获取文件夹创建时间
export async function getFolderCreationTime(folderPath: string): Promise<string> {
    try {
        const stats = await electronAPI.fs.stat(folderPath);
        const date = new Date(stats.birthtime || stats.ctime);
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    } catch (error) {
        console.error('获取文件夹创建时间失败:', error);
        return '';
    }
}

// 打开文件夹
export function openFolder(folder: string): void {
    electronAPI.shell.openPath(folder);
}

// 打开视频文件
export function openVideo(videoPath: string): void {
    if (config.playerPath) {
        electronAPI.exec(`"${config.playerPath}" "${videoPath}"`);
    } else {
        electronAPI.shell.openPath(videoPath);
    }
}

// 截断文本
export function truncateText(text: string, maxLength: number = 100): string {
    if (!text) return '';
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
}
