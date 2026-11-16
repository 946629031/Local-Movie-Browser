// 截图生成模块
// 使用内置 ffmpeg 从视频中自动抽取 5 张截图，保存到视频所在文件夹
// 每次重新生成时会在 5 个分段内随机取帧，保证每次结果不同且仍覆盖全片
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const ffmpegInstaller = require('@ffmpeg-installer/ffmpeg');
const ffprobeInstaller = require('@ffprobe-installer/ffprobe');

// 打包成 asar 后，二进制文件会被解包到 app.asar.unpacked，必须替换路径
function resolveBinaryPath(binaryPath) {
    if (!binaryPath) return binaryPath;
    return binaryPath.includes('app.asar')
        ? binaryPath.replace('app.asar', 'app.asar.unpacked')
        : binaryPath;
}

const FFMPEG_PATH = resolveBinaryPath(ffmpegInstaller.path);
const FFPROBE_PATH = resolveBinaryPath(ffprobeInstaller.path);

const VIDEO_EXTENSIONS = ['.mp4', '.avi', '.mkv', '.wmv', '.mov', '.flv'];
const SHOT_COUNT = 5;
const SHOT_WIDTH = 1280;
const MIN_DURATION = 5;        // 小于 5 秒的视频不抽帧
const FRAME_TIMEOUT = 120000;  // 单张截图超时

// 执行外部命令，返回 { code, stdout, stderr }
function runCommand(bin, args, timeout = FRAME_TIMEOUT) {
    return new Promise((resolve) => {
        let stdout = '';
        let stderr = '';
        let settled = false;

        const child = spawn(bin, args, { windowsHide: true });
        const timer = setTimeout(() => {
            if (!settled) {
                settled = true;
                try { child.kill('SIGKILL'); } catch (e) { /* ignore */ }
                resolve({ code: -1, stdout, stderr: stderr || '执行超时' });
            }
        }, timeout);

        child.stdout.on('data', (data) => { stdout += data.toString(); });
        child.stderr.on('data', (data) => { stderr += data.toString(); });

        child.on('error', (error) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            resolve({ code: -1, stdout, stderr: error.message });
        });

        child.on('close', (code) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            resolve({ code: code === null ? -1 : code, stdout, stderr });
        });
    });
}

// 获取文件夹内的视频，按体积从大到小排序（正片优先）
function getVideosInFolder(folder) {
    let videos = [];
    try {
        videos = fs.readdirSync(folder)
            .filter((file) => VIDEO_EXTENSIONS.includes(path.extname(file).toLowerCase()))
            .map((file) => {
                const fullPath = path.join(folder, file);
                let size = 0;
                try { size = fs.statSync(fullPath).size; } catch (e) { /* ignore */ }
                return { path: fullPath, name: file, size };
            })
            .sort((a, b) => b.size - a.size);
    } catch (error) {
        return [];
    }
    return videos;
}

// 读取视频时长（秒），失败返回 0
async function getVideoDuration(videoPath) {
    const result = await runCommand(FFPROBE_PATH, [
        '-v', 'error',
        '-show_entries', 'format=duration',
        '-of', 'default=noprint_wrappers=1:nokey=1',
        videoPath
    ], 30000);

    const duration = parseFloat(String(result.stdout).trim());
    return Number.isFinite(duration) && duration > 0 ? duration : 0;
}

// 是否已有其他图片（用于判断“没有影片截图”）
function hasAnyImage(folder) {
    const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.gif', '.webp'];
    try {
        return fs.readdirSync(folder).some((file) =>
            IMAGE_EXTENSIONS.includes(path.extname(file).toLowerCase())
        );
    } catch (error) {
        return false;
    }
}

// 截图文件命名规则：<视频名>_截图_01.jpg（单视频/多视频文件夹一致）
function buildShotName(videoName, shotIndex) {
    const base = path.basename(videoName, path.extname(videoName));
    return `${base}_截图_${String(shotIndex + 1).padStart(2, '0')}.jpg`;
}

// 找出某个视频已生成的截图文件
function findExistingShots(folder, videoName) {
    const base = path.basename(videoName, path.extname(videoName));
    const pattern = new RegExp(`^${escapeRegExp(base)}_截图_\\d{2}\\.jpg$`, 'i');
    try {
        return fs.readdirSync(folder)
            .filter((file) => pattern.test(file))
            .map((file) => path.join(folder, file));
    } catch (error) {
        return [];
    }
}

// 找出旧版本生成的无前缀截图（仅单视频文件夹会出现）
function findLegacyShots(folder) {
    const pattern = /^截图_\d{2}\.jpg$/i;
    try {
        return fs.readdirSync(folder)
            .filter((file) => pattern.test(file))
            .map((file) => path.join(folder, file));
    } catch (error) {
        return [];
    }
}

function escapeRegExp(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// 计算抽帧时间点：在 [1s, 时长-1s] 内均分 5 段，每段随机取一帧
// 这样每次重新生成都会得到不同画面，同时避免集中在片头或片尾
function getSeekTimes(duration) {
    const start = 1;
    const end = Math.max(duration - 1, start);

    if (end <= start) {
        return new Array(SHOT_COUNT).fill(start);
    }

    const segment = (end - start) / SHOT_COUNT;
    const times = [];

    for (let i = 0; i < SHOT_COUNT; i++) {
        const segmentStart = start + segment * i;
        const segmentEnd = start + segment * (i + 1);
        const seekTime = segmentStart + Math.random() * (segmentEnd - segmentStart);
        times.push(Number(seekTime.toFixed(2)));
    }

    return times;
}

// 生成单帧
async function captureFrame(videoPath, seekSeconds, outputPath) {
    const result = await runCommand(FFMPEG_PATH, [
        '-loglevel', 'error',
        '-ss', seekSeconds.toFixed(2),
        '-i', videoPath,
        '-frames:v', '1',
        '-vf', 'scale=w=min(1280\\,iw):h=-2',
        '-q:v', '2',
        '-y', outputPath
    ]);

    if (result.code !== 0) {
        throw new Error((result.stderr || '').trim().split('\n').pop() || 'ffmpeg 执行失败');
    }
}

/**
 * 为一个文件夹内所有视频生成截图（每个视频 5 张）
 * @param {string} folder 影片文件夹
 * @param {object} options { onProgress }
 * @returns {Promise<{generated:number, skipped:number, errors:string[], videoCount:number}>}
 */
async function generateForFolder(folder, options = {}) {
    const onProgress = typeof options.onProgress === 'function' ? options.onProgress : () => {};
    const videos = getVideosInFolder(folder);
    const summary = { generated: 0, skipped: 0, errors: [], videoCount: videos.length };

    if (videos.length === 0) return summary;

    for (let vIndex = 0; vIndex < videos.length; vIndex++) {
        const video = videos[vIndex];

        // 移除该视频之前生成的截图，避免重复叠加
        findExistingShots(folder, video.name).forEach((file) => {
            try { fs.unlinkSync(file); } catch (e) { /* ignore */ }
        });

        // 单视频文件夹：顺带清掉旧版本无前缀的 截图_01.jpg
        if (videos.length === 1) {
            findLegacyShots(folder).forEach((file) => {
                try { fs.unlinkSync(file); } catch (e) { /* ignore */ }
            });
        }

        const duration = await getVideoDuration(video.path);
        if (duration < MIN_DURATION) {
            summary.skipped++;
            continue;
        }

        const seekTimes = getSeekTimes(duration);

        for (let shotIndex = 0; shotIndex < seekTimes.length; shotIndex++) {
            onProgress({
                videoIndex: vIndex + 1,
                videoTotal: videos.length,
                videoName: video.name,
                shot: shotIndex + 1,
                shotTotal: seekTimes.length
            });

            const shotPath = path.join(folder, buildShotName(video.name, shotIndex));
            try {
                await captureFrame(video.path, seekTimes[shotIndex], shotPath);
                summary.generated++;
            } catch (error) {
                summary.errors.push(`${video.name}: ${error.message}`);
                break; // 该视频失败即跳过剩余帧，避免连刷 5 条相同错误
            }
        }
    }

    return summary;
}

module.exports = {
    SHOT_COUNT,
    MIN_DURATION,
    getVideosInFolder,
    getVideoDuration,
    hasAnyImage,
    generateForFolder,
    buildShotName,
    findExistingShots,
    findLegacyShots,
    getSeekTimes,
    FFMPEG_PATH,
    FFPROBE_PATH
};
