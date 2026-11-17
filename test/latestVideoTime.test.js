const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');

const VIDEO_EXTS = ['.mp4', '.avi', '.mkv', '.wmv', '.mov', '.flv'];
const tmpRoots = [];

// fileSystem.js 依赖 electron 环境下的 config，这里做最小 stub
const origLoad = Module._load;
Module._load = function (request, parent) {
    const isFileSystem = parent && parent.filename.endsWith(`${path.sep}fileSystem.js`);
    if (isFileSystem && request === './config') {
        return { fileTypes: { videos: VIDEO_EXTS } };
    }
    return origLoad.apply(this, arguments);
};

const fileSystem = require('../src/js/fileSystem.js');

after(() => {
    for (const root of tmpRoots) {
        fs.rmSync(root, { recursive: true, force: true });
    }
});

function makeTempDir() {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lmb-latest-video-'));
    tmpRoots.push(root);
    return root;
}

function getAddedTime(file) {
    const stats = fs.statSync(file);
    return Math.max(stats.birthtimeMs || 0, stats.ctimeMs || 0) || stats.mtimeMs || 0;
}

test('返回文件夹内最新视频的添加时间', () => {
    const root = makeTempDir();
    const folderA = path.join(root, '影片A');
    const folderB = path.join(root, '影片B');
    fs.mkdirSync(folderA);
    fs.mkdirSync(folderB);

    const videoA1 = path.join(folderA, '旧视频.mp4');
    const videoA2 = path.join(folderA, '新视频.mkv');
    fs.writeFileSync(videoA1, '');
    fs.writeFileSync(videoA2, '');

    // 非视频文件不应影响排序时间
    fs.writeFileSync(path.join(folderB, '封面.jpg'), '');

    const map = fileSystem.buildLatestVideoTimeMap([
        folderA,
        folderB,
        path.join(root, '不存在')
    ]);

    assert.equal(map.get(folderA), Math.max(getAddedTime(videoA1), getAddedTime(videoA2)));
    assert.equal(map.get(folderB), 0);
    assert.equal(map.get(path.join(root, '不存在')), 0);
});

test('没有视频的文件夹返回 0，供上层回退到文件夹创建时间', () => {
    const root = makeTempDir();
    const folder = path.join(root, '空文件夹');
    fs.mkdirSync(folder);
    fs.writeFileSync(path.join(folder, '说明.txt'), '');

    const map = fileSystem.buildLatestVideoTimeMap([folder]);
    assert.equal(map.get(folder), 0);
});
