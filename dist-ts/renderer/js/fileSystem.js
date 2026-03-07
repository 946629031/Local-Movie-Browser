"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getFolders = getFolders;
exports.getFoldersFromMultiplePaths = getFoldersFromMultiplePaths;
exports.saveFoldersToFile = saveFoldersToFile;
exports.getFilesInFolder = getFilesInFolder;
exports.getShortcutsInFolder = getShortcutsInFolder;
exports.getShortcutTarget = getShortcutTarget;
exports.getFolderSize = getFolderSize;
exports.formatFileSize = formatFileSize;
exports.getFolderCreationTime = getFolderCreationTime;
exports.openFolder = openFolder;
exports.openVideo = openVideo;
exports.truncateText = truncateText;
// renderer/js/fileSystem.ts
const config_1 = require("./config");
const electronAPI = window.electronAPI;
// 递归获取指定目录下的所有文件夹
async function getFolders(dir) {
    let results = [];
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
    }
    catch (error) {
        console.error('读取文件夹失败:', error);
    }
    return results;
}
// 从多个目录路径获取所有文件夹
async function getFoldersFromMultiplePaths(directoryPaths) {
    let allFolders = [];
    for (const dirPath of directoryPaths) {
        try {
            if (await electronAPI.fs.exists(dirPath)) {
                allFolders.push(dirPath);
                const folders = await getFolders(dirPath);
                allFolders = allFolders.concat(folders);
                console.log(`从 ${dirPath} 扫描到 ${folders.length + 1} 个文件夹`);
            }
        }
        catch (error) {
            console.error(`扫描路径 ${dirPath} 失败:`, error);
        }
    }
    return allFolders;
}
// 将文件夹列表保存至应用数据目录
async function saveFoldersToFile(folders) {
    try {
        const folderList = folders.join('\n');
        await electronAPI.fs.writeFile(config_1.config.dataFiles.output, folderList);
        console.log(`文件夹列表已保存至: ${config_1.config.dataFiles.output}`);
    }
    catch (error) {
        console.error('保存文件夹列表失败:', error);
    }
}
// 获取当前文件夹中的文件（图片和视频）
async function getFilesInFolder(folder) {
    const files = { videos: [], images: [] };
    try {
        const list = await electronAPI.fs.readdir(folder);
        for (const file of list) {
            const filePath = `${folder}/${file}`.replace(/\/+/g, '/');
            const ext = `.${file.split('.').pop()?.toLowerCase() || ''}`;
            if (config_1.config.fileTypes.videos.includes(ext)) {
                files.videos.push(filePath);
            }
            else if (config_1.config.fileTypes.images.includes(ext)) {
                files.images.push(filePath);
            }
        }
    }
    catch (error) {
        console.error('读取文件夹文件失败:', error);
    }
    return files;
}
// 获取文件夹中的快捷方式 (暂时不做深度解析)
async function getShortcutsInFolder(folder) {
    const shortcuts = [];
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
    }
    catch (error) {
        console.error('读取快捷方式失败:', error);
    }
    return shortcuts;
}
// 读取Windows快捷方式的目标路径
async function getShortcutTarget(shortcutPath) {
    const psCommand = `$shell = New-Object -ComObject WScript.Shell; $shortcut = $shell.CreateShortcut("${shortcutPath.replace(/\//g, '\\\\')}"); $shortcut.TargetPath`;
    const result = await electronAPI.exec(`powershell -Command "${psCommand}"`);
    if (result.error) {
        console.error('读取快捷方式目标失败:', result.error);
        return null;
    }
    return result.stdout.trim() || null;
}
// 递归计算文件夹大小
async function getFolderSize(folderPath) {
    let totalSize = 0;
    try {
        const items = await electronAPI.fs.readdir(folderPath);
        for (const item of items) {
            const itemPath = `${folderPath}/${item}`.replace(/\/+/g, '/');
            try {
                const stat = await electronAPI.fs.stat(itemPath);
                if (stat.isDirectory) {
                    totalSize += await getFolderSize(itemPath);
                }
                else {
                    totalSize += stat.size;
                }
            }
            catch (error) {
                // 忽略
            }
        }
    }
    catch (error) {
        // console.error(`无法读取文件夹: ${folderPath}`, error);
    }
    return totalSize;
}
// 格式化文件大小
function formatFileSize(bytes) {
    const mb = bytes / (1024 * 1024);
    if (mb >= 1024) {
        const gb = mb / 1024;
        return `${gb.toFixed(1)}G`;
    }
    else {
        return `${Math.round(mb)}M`;
    }
}
// 获取文件夹创建时间
async function getFolderCreationTime(folderPath) {
    try {
        const stats = await electronAPI.fs.stat(folderPath);
        const date = new Date(stats.birthtime || stats.ctime);
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }
    catch (error) {
        console.error('获取文件夹创建时间失败:', error);
        return '';
    }
}
// 打开文件夹
function openFolder(folder) {
    electronAPI.shell.openPath(folder);
}
// 打开视频文件
function openVideo(videoPath) {
    if (config_1.config.playerPath) {
        electronAPI.exec(`"${config_1.config.playerPath}" "${videoPath}"`);
    }
    else {
        electronAPI.shell.openPath(videoPath);
    }
}
// 截断文本
function truncateText(text, maxLength = 100) {
    if (!text)
        return '';
    if (text.length <= maxLength)
        return text;
    return text.substring(0, maxLength) + '...';
}
//# sourceMappingURL=fileSystem.js.map