const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const config = require('./config');

// 递归获取指定目录下的所有文件夹
function getFolders(dir) {
    let results = [];
    try {
        const list = fs.readdirSync(dir);
        list.forEach(file => {
            const filePath = path.join(dir, file);
            const stat = fs.statSync(filePath);

            if (stat && stat.isDirectory()) {
                results.push(filePath);
                results = results.concat(getFolders(filePath));
            }
        });
    } catch (error) {
        console.error('读取文件夹失败:', error);
    }
    return results;
}

// 从多个目录路径获取所有文件夹
function getFoldersFromMultiplePaths(directoryPaths) {
    let allFolders = [];
    directoryPaths.forEach(dirPath => {
        try {
            if (fs.existsSync(dirPath)) {
                // 将根目录也加入列表
                allFolders.push(dirPath);
                
                const folders = getFolders(dirPath);
                allFolders = allFolders.concat(folders);
                console.log(`从 ${dirPath} 扫描到 ${folders.length + 1} 个文件夹`);
            }
        } catch (error) {

            console.error(`扫描路径 ${dirPath} 失败:`, error);
        }
    });
    return allFolders;
}

// 将文件夹列表写入文件
function saveFoldersToFile(folders) {
    try {
        const folderList = folders.join('\n');
        fs.writeFileSync(config.dataFiles.output, folderList, 'utf-8');
        console.log(`文件夹列表已保存至: ${config.dataFiles.output}`);
    } catch (error) {
        console.error('保存文件夹列表失败:', error);
    }
}

// 获取当前文件夹中的文件（图片和视频）
function getFilesInFolder(folder) {
    let files = { videos: [], images: [] };
    try {
        const list = fs.readdirSync(folder);
        list.forEach(file => {
            const filePath = path.join(folder, file);
            const ext = path.extname(file).toLowerCase();
            if (config.fileTypes.videos.includes(ext)) {
                files.videos.push(filePath);
            } else if (config.fileTypes.images.includes(ext)) {
                files.images.push(filePath);
            }
        });
    } catch (error) {
        console.error('读取文件夹文件失败:', error);
    }
    return files;
}

// 计算每个文件夹中最新视频的添加时间（用于“最新添加”排序）
// 返回 Map<folderPath, timestamp>，没有视频的文件夹返回 0
function buildLatestVideoTimeMap(folders) {
    const map = new Map();
    const videoExtensions = new Set(
        ((config.fileTypes && config.fileTypes.videos) || []).map(ext => ext.toLowerCase())
    );

    (folders || []).forEach(folder => {
        let latest = 0;

        try {
            fs.readdirSync(folder).forEach(file => {
                const ext = path.extname(file).toLowerCase();
                if (!videoExtensions.has(ext)) return;

                try {
                    const stats = fs.statSync(path.join(folder, file));
                    // ctime 能反映“文件被移动/复制进文件夹”的时间，birthtime 反映文件创建时间
                    const addedAt = Math.max(stats.birthtimeMs || 0, stats.ctimeMs || 0)
                        || stats.mtimeMs
                        || 0;
                    if (addedAt > latest) latest = addedAt;
                } catch (error) {
                    // 忽略无法读取的视频文件
                }
            });
        } catch (error) {
            // 忽略无法读取的文件夹
        }

        map.set(folder, latest);
    });

    return map;
}

// 获取文件夹中的快捷方式
function getShortcutsInFolder(folder) {
    const shortcuts = [];
    try {
        const list = fs.readdirSync(folder);
        list.forEach(file => {
            const ext = path.extname(file).toLowerCase();
            if (ext === '.lnk') {
                shortcuts.push({
                    name: path.basename(file, '.lnk'),
                    path: path.join(folder, file)
                });
            }
        });
    } catch (error) {
        console.error('读取快捷方式失败:', error);
    }
    return shortcuts;
}

// 读取Windows快捷方式的目标路径
function getShortcutTarget(shortcutPath) {
    return new Promise((resolve, reject) => {
        const psCommand = `$shell = New-Object -ComObject WScript.Shell; $shortcut = $shell.CreateShortcut("${shortcutPath.replace(/\\/g, '\\\\')}"); $shortcut.TargetPath`;
        const command = `powershell -Command "${psCommand}"`;
        
        exec(command, { encoding: 'utf8' }, (error, stdout, stderr) => {
            if (error) {
                console.error('读取快捷方式目标失败:', error);
                resolve(null);
                return;
            }
            const target = stdout.trim();
            resolve(target || null);
        });
    });
}

// 递归计算文件夹大小（字节）
function getFolderSize(folderPath) {
    let totalSize = 0;
    try {
        const items = fs.readdirSync(folderPath);
        items.forEach(item => {
            const itemPath = path.join(folderPath, item);
            try {
                const stat = fs.statSync(itemPath);
                if (stat.isDirectory()) {
                    totalSize += getFolderSize(itemPath);
                } else {
                    totalSize += stat.size;
                }
            } catch (error) {
                // 忽略无法访问的文件或文件夹
            }
        });
    } catch (error) {
        console.error(`无法读取文件夹: ${folderPath}`, error);
    }
    return totalSize;
}

// 格式化文件大小
function formatFileSize(bytes) {
    const mb = bytes / (1024 * 1024);
    if (mb >= 1024) {
        const gb = mb / 1024;
        return `${gb.toFixed(1)}G`;
    } else {
        return `${Math.round(mb)}M`;
    }
}

// 获取文件夹创建时间
function getFolderCreationTime(folderPath) {
    try {
        const stats = fs.statSync(folderPath);
        const creationTime = stats.birthtime || stats.ctime;
        const year = creationTime.getFullYear();
        const month = String(creationTime.getMonth() + 1).padStart(2, '0');
        const day = String(creationTime.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    } catch (error) {
        console.error('获取文件夹创建时间失败:', error);
        return '';
    }
}

// 打开文件夹
function openFolder(folder) {
    const command = process.platform === 'win32' ? `explorer "${folder}"` : `open "${folder}"`;
    exec(command, (err) => {
        if (err) {
            console.error('打开文件夹时出错:', err);
        }
    });
}

// 打开视频文件
function openVideo(videoPath) {
    let command;
    if (config.playerPath) {
        // 如果设置了自定义播放器，使用自定义播放器打开
        command = `"${config.playerPath}" "${videoPath}"`;
    } else {
        // 否则使用系统默认方式
        command = process.platform === 'win32' ? `start "" "${videoPath}"` : `open "${videoPath}"`;
    }
    
    exec(command, (err) => {
        if (err) {
            console.error('打开视频时出错:', err);
        }
    });
}


// 截断文本（超过指定长度显示...）
function truncateText(text, maxLength = 100) {
    if (!text) return '';
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
}

module.exports = {
    getFolders,
    getFoldersFromMultiplePaths,
    saveFoldersToFile,
    getFilesInFolder,
    buildLatestVideoTimeMap,
    getShortcutsInFolder,
    getShortcutTarget,
    getFolderSize,
    formatFileSize,
    getFolderCreationTime,
    openFolder,
    openVideo,
    truncateText
};

