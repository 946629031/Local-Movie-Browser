const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');

const VIDEO_EXTS = ['.mp4', '.avi', '.mkv', '.wmv', '.mov', '.flv'];
const tmpRoots = [];

// organizer.js 依赖 electron 环境下的 config，这里做最小 stub
const origLoad = Module._load;
Module._load = function (request, parent) {
    if (parent && parent.filename.endsWith(`${path.sep}organizer.js`) && request === './config') {
        return {
            fileTypes: { videos: VIDEO_EXTS },
            dataFiles: { localMetadataFile: '.movie_data.json' }
        };
    }
    return origLoad.apply(this, arguments);
};

const organizer = require('../src/js/organizer.js');

after(() => {
    for (const root of tmpRoots) {
        fs.rmSync(root, { recursive: true, force: true });
    }
});

function makeTempDir() {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lmb-organizer-'));
    tmpRoots.push(root);
    return root;
}

function makeMovieFolder(root, name, videos) {
    const folder = path.join(root, name);
    fs.mkdirSync(folder, { recursive: true });
    videos.forEach(video => fs.writeFileSync(path.join(folder, video), ''));
    return folder;
}

test('只返回直接包含 2 个及以上视频的文件夹', () => {
    const root = makeTempDir();
    const multi = makeMovieFolder(root, '合集A', ['影片1.mp4', '影片2.mkv']);
    const single = makeMovieFolder(root, '单影片B', ['影片.mp4']);
    const noVideo = makeMovieFolder(root, '图片C', []);
    fs.writeFileSync(path.join(noVideo, '封面.jpg'), '');

    const result = organizer.findMultiVideoFolders([multi, single, noVideo, path.join(root, '不存在')]);

    assert.equal(result.length, 1);
    assert.equal(result[0].folder, multi);
    assert.deepEqual(result[0].videoNames.sort(), ['影片1.mp4', '影片2.mkv'].sort());
});

test('按「原文件夹名 - 视频名」生成目标子文件夹', () => {
    const root = makeTempDir();
    const folder = makeMovieFolder(root, '合集A', ['影片1.mp4', '影片2.mkv']);

    const plan = organizer.planSplit(folder);

    assert.equal(plan.folderName, '合集A');
    assert.deepEqual(
        plan.items.map(item => path.basename(item.targetFolder)).sort(),
        ['合集A - 影片1', '合集A - 影片2'].sort()
    );
});

test('目标文件夹重名时自动加 (2)，不覆盖已有文件夹', () => {
    const root = makeTempDir();
    const folder = makeMovieFolder(root, '合集A', ['影片1.mp4']);
    fs.mkdirSync(path.join(folder, '合集A - 影片1'));

    const plan = organizer.planSplit(folder);

    assert.equal(path.basename(plan.items[0].targetFolder), '合集A - 影片1 (2)');
});

test('两个视频去掉扩展名后同名时，目标文件夹也不冲突', () => {
    const root = makeTempDir();
    const folder = makeMovieFolder(root, '合集A', ['影片1.mp4', '影片1.mkv']);

    const plan = organizer.planSplit(folder);
    const targets = plan.items.map(item => path.basename(item.targetFolder));

    assert.equal(new Set(targets).size, 2);
});

test('拆分后每个子文件夹只有一个视频，截图跟随，其他图片留在原文件夹', () => {
    const root = makeTempDir();
    const folder = makeMovieFolder(root, '合集A', ['影片1.mp4', '影片2.mp4']);
    fs.writeFileSync(path.join(folder, '影片1_截图_01.jpg'), '');
    fs.writeFileSync(path.join(folder, '影片1_截图_02.jpg'), '');
    fs.writeFileSync(path.join(folder, '封面.jpg'), '');

    const result = organizer.splitFolder(folder);

    assert.equal(result.failed, 0);
    assert.equal(result.movedVideos, 2);
    assert.equal(result.movedShots, 2);

    const target1 = path.join(folder, '合集A - 影片1');
    const target2 = path.join(folder, '合集A - 影片2');

    assert.deepEqual(
        fs.readdirSync(target1).sort(),
        ['影片1.mp4', '影片1_截图_01.jpg', '影片1_截图_02.jpg'].sort()
    );
    assert.deepEqual(fs.readdirSync(target2), ['影片2.mp4']);
    assert.ok(fs.existsSync(path.join(folder, '封面.jpg')));
    assert.ok(!fs.existsSync(path.join(folder, '影片1.mp4')));
    assert.ok(!fs.existsSync(path.join(folder, '影片2.mp4')));
});

test('拆分后行为计数重置，内容属性继承，网页链接只跟对应视频走', () => {
    const root = makeTempDir();
    const folder = makeMovieFolder(root, '合集A', ['影片1.mp4', '影片2.mp4']);

    fs.writeFileSync(
        path.join(folder, '.movie_data.json'),
        JSON.stringify({
            likes: 5,
            dislikes: 2,
            openCount: 3,
            lastOpenTime: 123456,
            favorites: ['动作'],
            actors: ['演员甲'],
            interest: 'interested',
            videoLinks: {
                '影片1.mp4': 'https://example.com/1',
                '影片2.mp4': 'https://example.com/2'
            }
        }, null, 2)
    );

    organizer.splitFolder(folder);

    const meta1 = JSON.parse(fs.readFileSync(path.join(folder, '合集A - 影片1', '.movie_data.json'), 'utf-8'));
    const meta2 = JSON.parse(fs.readFileSync(path.join(folder, '合集A - 影片2', '.movie_data.json'), 'utf-8'));

    [meta1, meta2].forEach(meta => {
        // 行为计数不继承：拆分后的影片是新实体，从 0 开始
        assert.equal(meta.likes, undefined);
        assert.equal(meta.dislikes, undefined);
        assert.equal(meta.openCount, undefined);
        assert.equal(meta.lastOpenTime, undefined);
        // 内容属性继承：描述影片本身的信息依然成立
        assert.deepEqual(meta.favorites, ['动作']);
        assert.deepEqual(meta.actors, ['演员甲']);
        assert.equal(meta.interest, 'interested');
    });

    assert.deepEqual(meta1.videoLinks, { '影片1.mp4': 'https://example.com/1' });
    assert.deepEqual(meta2.videoLinks, { '影片2.mp4': 'https://example.com/2' });

    const parentMeta = JSON.parse(fs.readFileSync(path.join(folder, '.movie_data.json'), 'utf-8'));
    assert.deepEqual(parentMeta.videoLinks, {});
    // 原文件夹的历史计数保留
    assert.equal(parentMeta.likes, 5);
});

test('单个视频失败不影响其他视频', () => {
    const root = makeTempDir();
    const folder = makeMovieFolder(root, '合集A', ['影片1.mp4', '影片2.mp4']);

    // 模拟第二个视频移动失败
    const originalRename = fs.renameSync;
    fs.renameSync = (source, destination) => {
        if (source.endsWith('影片2.mp4')) {
            throw new Error('模拟移动失败');
        }
        return originalRename(source, destination);
    };

    let result;
    try {
        result = organizer.splitFolder(folder);
    } finally {
        fs.renameSync = originalRename;
    }

    assert.equal(result.failed, 1);
    assert.equal(result.movedVideos, 1);
    assert.ok(fs.existsSync(path.join(folder, '合集A - 影片1', '影片1.mp4')));
    assert.ok(fs.existsSync(path.join(folder, '影片2.mp4')));
    // 失败后留下的空目标文件夹会被清理
    assert.ok(!fs.existsSync(path.join(folder, '合集A - 影片2')));
});
