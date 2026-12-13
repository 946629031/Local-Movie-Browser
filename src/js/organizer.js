const fs = require('fs');
const path = require('path');
const config = require('./config');
const screenshot = require('./screenshot');

// 拆分时随视频一起继承的内容属性：描述影片本身，拆分后依然成立
const INHERIT_METADATA_FIELDS = [
    'favorites',
    'actors',
    'interest'
];

// 行为计数（likes / dislikes / openCount / lastOpenTime）不继承：
// 它们衡量的是原文件夹被浏览、点赞的次数，拆分后的影片是新实体，应从 0 开始，
// 否则每个子影片都会凭空复制一份父文件夹的历史统计。

function getVideoExtensions() {
    return new Set(
        ((config.fileTypes && config.fileTypes.videos) || []).map(ext => ext.toLowerCase())
    );
}

// 只取文件夹第一层的视频文件，不递归
function getDirectVideoNames(folder) {
    const extensions = getVideoExtensions();
    try {
        return fs.readdirSync(folder).filter(file => {
            if (!extensions.has(path.extname(file).toLowerCase())) return false;
            try {
                return fs.statSync(path.join(folder, file)).isFile();
            } catch (error) {
                return false;
            }
        });
    } catch (error) {
        return [];
    }
}

// 找出所有直接包含 2 个及以上视频的文件夹
function findMultiVideoFolders(folders) {
    return (folders || [])
        .map(folder => ({ folder, videoNames: getDirectVideoNames(folder) }))
        .filter(item => item.videoNames.length >= 2);
}

function buildTargetName(folderName, videoName) {
    const base = path.basename(videoName, path.extname(videoName));
    return `${folderName} - ${base}`;
}

// 生成不冲突的子文件夹路径；同一批次已经预订的名字也视为占用
function pickTargetFolder(parentFolder, targetName, reserved) {
    let candidate = path.join(parentFolder, targetName);
    let index = 2;
    while (fs.existsSync(candidate) || reserved.has(candidate)) {
        candidate = path.join(parentFolder, `${targetName} (${index})`);
        index += 1;
    }
    reserved.add(candidate);
    return candidate;
}

function readMetadata(folder) {
    try {
        const metaPath = path.join(folder, config.dataFiles.localMetadataFile);
        if (!fs.existsSync(metaPath)) return {};
        return JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
    } catch (error) {
        return {};
    }
}

function writeMetadata(folder, metadata) {
    const metaPath = path.join(folder, config.dataFiles.localMetadataFile);
    fs.writeFileSync(metaPath, JSON.stringify(metadata, null, 2), 'utf-8');
}

// 生成拆分计划：每个视频的目标文件夹、截图列表和网页链接
function planSplit(folder) {
    const folderName = path.basename(folder);
    const parentMeta = readMetadata(folder);
    const links = parentMeta.videoLinks || {};
    const reserved = new Set();

    const items = getDirectVideoNames(folder).map(videoName => {
        const targetName = buildTargetName(folderName, videoName);
        const targetFolder = pickTargetFolder(folder, targetName, reserved);

        return {
            videoName,
            videoPath: path.join(folder, videoName),
            targetFolder,
            targetVideoPath: path.join(targetFolder, videoName),
            screenshots: screenshot.findExistingShots(folder, videoName),
            link: links[videoName] || ''
        };
    });

    return { folder, folderName, parentMeta, items };
}

function removeIfEmpty(folder) {
    try {
        if (fs.readdirSync(folder).length === 0) {
            fs.rmdirSync(folder);
            return true;
        }
    } catch (error) {
        // 忽略清理失败
    }
    return false;
}

// 执行单个文件夹的拆分，单个视频失败不影响其他视频
function splitFolder(folder) {
    const plan = planSplit(folder);
    const summary = {
        folder,
        created: 0,
        movedVideos: 0,
        movedShots: 0,
        failed: 0,
        errors: []
    };
    const movedVideoNames = [];

    plan.items.forEach(item => {
        let createdFolder = false;

        try {
            fs.mkdirSync(item.targetFolder, { recursive: true });
            createdFolder = true;

            if (!fs.existsSync(item.videoPath)) {
                throw new Error(`视频不存在: ${item.videoName}`);
            }
            if (fs.existsSync(item.targetVideoPath)) {
                throw new Error(`目标已存在，已跳过: ${item.videoName}`);
            }

            fs.renameSync(item.videoPath, item.targetVideoPath);
            summary.movedVideos += 1;
            movedVideoNames.push(item.videoName);

            // 该视频自己的截图跟着走，其他图片留在原文件夹
            item.screenshots.forEach(shotPath => {
                if (!fs.existsSync(shotPath)) return;
                const targetShot = path.join(item.targetFolder, path.basename(shotPath));
                try {
                    if (fs.existsSync(targetShot)) {
                        summary.errors.push(`截图已存在，已跳过: ${path.basename(shotPath)}`);
                        return;
                    }
                    fs.renameSync(shotPath, targetShot);
                    summary.movedShots += 1;
                } catch (error) {
                    summary.errors.push(`截图移动失败 ${path.basename(shotPath)}: ${error.message}`);
                }
            });

            // 只继承内容属性；行为计数不复制，让新影片从 0 开始
            // 视频专属链接只带自己的
            const metadata = {};
            INHERIT_METADATA_FIELDS.forEach(field => {
                if (plan.parentMeta[field] !== undefined) {
                    metadata[field] = plan.parentMeta[field];
                }
            });
            if (item.link) {
                metadata.videoLinks = { [item.videoName]: item.link };
            }
            if (Object.keys(metadata).length > 0) {
                writeMetadata(item.targetFolder, metadata);
            }
        } catch (error) {
            summary.failed += 1;
            summary.errors.push(`${item.videoName}: ${error.message}`);
            if (createdFolder && removeIfEmpty(item.targetFolder)) {
                createdFolder = false;
            }
        }

        if (createdFolder) {
            summary.created += 1;
        }
    });

    // 已经迁走的网页链接从原文件夹元数据里移除
    if (movedVideoNames.length > 0 && plan.parentMeta.videoLinks) {
        const links = { ...plan.parentMeta.videoLinks };
        let changed = false;
        movedVideoNames.forEach(name => {
            if (links[name] !== undefined) {
                delete links[name];
                changed = true;
            }
        });

        if (changed) {
            try {
                writeMetadata(folder, { ...plan.parentMeta, videoLinks: links });
            } catch (error) {
                summary.errors.push(`原文件夹元数据更新失败: ${error.message}`);
            }
        }
    }

    return summary;
}

// 批量拆分，逐个让出事件循环以便界面刷新进度
async function splitFolders(folders, options = {}) {
    const onProgress = typeof options.onProgress === 'function' ? options.onProgress : () => {};
    const totals = {
        folders: 0,
        created: 0,
        movedVideos: 0,
        movedShots: 0,
        failed: 0,
        errors: []
    };

    for (let index = 0; index < folders.length; index++) {
        const folder = folders[index];
        onProgress({ index: index + 1, total: folders.length, folder });
        await new Promise(resolve => setTimeout(resolve, 0));

        const result = splitFolder(folder);
        totals.folders += 1;
        totals.created += result.created;
        totals.movedVideos += result.movedVideos;
        totals.movedShots += result.movedShots;
        totals.failed += result.failed;
        totals.errors.push(...result.errors);
    }

    return totals;
}

module.exports = {
    findMultiVideoFolders,
    planSplit,
    getDirectVideoNames,
    splitFolder,
    splitFolders
};
