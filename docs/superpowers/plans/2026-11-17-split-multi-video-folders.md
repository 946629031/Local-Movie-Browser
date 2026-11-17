# 多视频文件夹拆分为独立影片文件夹 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在应用里提供侧边栏批量入口和多视频卡片上的拆分按钮，把每个视频移动到「原文件夹名 - 视频名」子文件夹，并带走自己的截图和元数据。

**Architecture:** 新增纯 Node 的 `organizer.js` 负责检测、生成计划和执行文件移动；新增 `organizeDialog.js` 负责预览与确认 UI；`components.js` 增加侧边栏入口，`renderer.js` 增加卡片按钮和整理后的刷新钩子。

**Tech Stack:** Electron (renderer, Node integration)、原生 DOM、Node `fs`/`path`、`node:test`。

---

### Task 1: 检测多视频文件夹并生成拆分计划

**Files:**
- Create: `src/js/organizer.js`
- Test: `test/organizer.test.js`
- Modify: `package.json`

- [ ] **Step 1: 写失败测试**

创建 `test/organizer.test.js`：

```js
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');

const VIDEO_EXTS = ['.mp4', '.avi', '.mkv', '.wmv', '.mov', '.flv'];
const tmpRoots = [];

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
```

- [ ] **Step 2: 运行测试确认失败**

Run: `node --test test/organizer.test.js`
Expected: FAIL，提示找不到 `../src/js/organizer.js`。

- [ ] **Step 3: 实现检测与计划**

创建 `src/js/organizer.js`：

```js
const fs = require('fs');
const path = require('path');
const config = require('./config');
const screenshot = require('./screenshot');

const METADATA_FIELDS = [
    'likes',
    'dislikes',
    'openCount',
    'lastOpenTime',
    'favorites',
    'actors',
    'interest'
];

function getVideoExtensions() {
    return new Set(
        ((config.fileTypes && config.fileTypes.videos) || []).map(ext => ext.toLowerCase())
    );
}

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

function findMultiVideoFolders(folders) {
    return (folders || [])
        .map(folder => ({ folder, videoNames: getDirectVideoNames(folder) }))
        .filter(item => item.videoNames.length >= 2);
}

function buildTargetName(folderName, videoName) {
    const base = path.basename(videoName, path.extname(videoName));
    return `${folderName} - ${base}`;
}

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

module.exports = {
    findMultiVideoFolders,
    planSplit,
    getDirectVideoNames
};
```

- [ ] **Step 4: 更新测试命令**

把 `package.json` 的 `test` 改为：

```json
"test": "node --test test/search.test.js test/webLink.test.js test/latestVideoTime.test.js test/organizer.test.js"
```

- [ ] **Step 5: 运行测试确认通过**

Run: `node --test test/organizer.test.js`
Expected: 4 个测试全部 pass。

- [ ] **Step 6: 提交**

```bash
git add src/js/organizer.js test/organizer.test.js package.json
git commit -m "feat: 检测并规划多视频文件夹拆分"
```

---

### Task 2: 执行拆分（移动视频、截图和元数据）

**Files:**
- Modify: `src/js/organizer.js`
- Modify: `test/organizer.test.js`

- [ ] **Step 1: 追加失败测试**

在 `test/organizer.test.js` 末尾追加：

```js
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

    assert.deepEqual(fs.readdirSync(target1).sort(), ['影片1.mp4', '影片1_截图_01.jpg', '影片1_截图_02.jpg'].sort());
    assert.deepEqual(fs.readdirSync(target2), ['影片2.mp4']);
    assert.ok(fs.existsSync(path.join(folder, '封面.jpg')));
    assert.ok(!fs.existsSync(path.join(folder, '影片1.mp4')));
    assert.ok(!fs.existsSync(path.join(folder, '影片2.mp4')));
});

test('文件夹级元数据复制到每个子文件夹，网页链接只跟对应视频走', () => {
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
        assert.equal(meta.likes, 5);
        assert.equal(meta.dislikes, 2);
        assert.equal(meta.openCount, 3);
        assert.equal(meta.lastOpenTime, 123456);
        assert.deepEqual(meta.favorites, ['动作']);
        assert.deepEqual(meta.actors, ['演员甲']);
        assert.equal(meta.interest, 'interested');
    });

    assert.deepEqual(meta1.videoLinks, { '影片1.mp4': 'https://example.com/1' });
    assert.deepEqual(meta2.videoLinks, { '影片2.mp4': 'https://example.com/2' });

    const parentMeta = JSON.parse(fs.readFileSync(path.join(folder, '.movie_data.json'), 'utf-8'));
    assert.deepEqual(parentMeta.videoLinks, {});
    assert.equal(parentMeta.likes, 5);
});

test('单个视频失败不影响其他视频', () => {
    const root = makeTempDir();
    const folder = makeMovieFolder(root, '合集A', ['影片1.mp4', '影片2.mp4']);
    // 用同名文件占住目标路径，让 mkdirSync 失败
    fs.writeFileSync(path.join(folder, '合集A - 影片2'), '');

    const result = organizer.splitFolder(folder);

    assert.equal(result.failed, 1);
    assert.equal(result.movedVideos, 1);
    assert.ok(fs.existsSync(path.join(folder, '合集A - 影片1', '影片1.mp4')));
    assert.ok(fs.existsSync(path.join(folder, '影片2.mp4')));
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `node --test test/organizer.test.js`
Expected: FAIL，提示 `organizer.splitFolder is not a function`。

- [ ] **Step 3: 实现 splitFolder / splitFolders**

在 `src/js/organizer.js` 的 `planSplit` 之后加入：

```js
function writeMetadata(folder, metadata) {
    const metaPath = path.join(folder, config.dataFiles.localMetadataFile);
    fs.writeFileSync(metaPath, JSON.stringify(metadata, null, 2), 'utf-8');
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

            const metadata = {};
            METADATA_FIELDS.forEach(field => {
                if (plan.parentMeta[field] !== undefined) {
                    metadata[field] = plan.parentMeta[field];
                }
            });
            if (item.link) {
                metadata.videoLinks = { [item.videoName]: item.link };
            }
            writeMetadata(item.targetFolder, metadata);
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
```

更新 `module.exports`：

```js
module.exports = {
    findMultiVideoFolders,
    planSplit,
    getDirectVideoNames,
    splitFolder,
    splitFolders
};
```

- [ ] **Step 4: 运行测试确认通过**

Run: `node --test test/organizer.test.js`
Expected: 7 个测试全部 pass。

- [ ] **Step 5: 提交**

```bash
git add src/js/organizer.js test/organizer.test.js
git commit -m "feat: 执行多视频文件夹拆分并迁移元数据"
```

---

### Task 3: 整理弹窗 UI 与样式

**Files:**
- Create: `src/js/ui/organizeDialog.js`
- Modify: `src/index.css`

- [ ] **Step 1: 创建弹窗模块**

创建 `src/js/ui/organizeDialog.js`：

```js
const path = require('path');
const organizer = require('../organizer');

function showOrganizeDialog(options = {}) {
    const { folders = [], onDone } = options;
    const candidates = organizer.findMultiVideoFolders(folders);
    const existing = document.querySelector('.organize-dialog');
    if (existing) existing.remove();

    if (candidates.length === 0) {
        if (window.showToast) window.showToast('没有发现包含多个视频的文件夹', 'info');
        return;
    }

    const totalVideos = candidates.reduce((sum, item) => sum + item.videoNames.length, 0);
    const selected = new Set(candidates.map(item => item.folder));
    const plans = new Map(candidates.map(item => [item.folder, organizer.planSplit(item.folder)]));

    const dialog = document.createElement('div');
    dialog.className = 'ffmpeg-dialog organize-dialog';

    const content = document.createElement('div');
    content.className = 'ffmpeg-dialog-content organize-content';

    const title = document.createElement('div');
    title.className = 'ffmpeg-dialog-title';
    title.innerText = '🗂 整理影片';
    content.appendChild(title);

    const summary = document.createElement('div');
    summary.className = 'organize-summary';
    summary.innerText = `共 ${candidates.length} 个文件夹、${totalVideos} 个视频，将拆分为 ${totalVideos} 个子文件夹`;
    content.appendChild(summary);

    const toolbar = document.createElement('div');
    toolbar.className = 'organize-toolbar';

    const selectAll = document.createElement('button');
    selectAll.className = 'organize-tool-btn';
    selectAll.innerText = '全选';
    toolbar.appendChild(selectAll);

    const selectNone = document.createElement('button');
    selectNone.className = 'organize-tool-btn';
    selectNone.innerText = '全不选';
    toolbar.appendChild(selectNone);

    content.appendChild(toolbar);

    const list = document.createElement('div');
    list.className = 'organize-list';
    content.appendChild(list);

    const checkboxes = [];

    candidates.forEach(candidate => {
        const plan = plans.get(candidate.folder);

        const item = document.createElement('label');
        item.className = 'organize-item';

        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.checked = true;
        checkbox.dataset.folder = candidate.folder;
        checkbox.onchange = () => {
            if (checkbox.checked) {
                selected.add(candidate.folder);
            } else {
                selected.delete(candidate.folder);
            }
            updateConfirmState();
        };
        checkboxes.push(checkbox);
        item.appendChild(checkbox);

        const info = document.createElement('div');
        info.className = 'organize-item-info';

        const folderLine = document.createElement('div');
        folderLine.className = 'organize-folder';
        folderLine.innerText = plan.folderName;
        info.appendChild(folderLine);

        const countLine = document.createElement('div');
        countLine.className = 'organize-video-count';
        countLine.innerText = `${candidate.videoNames.length} 个视频`;
        info.appendChild(countLine);

        const targets = document.createElement('div');
        targets.className = 'organize-targets';
        targets.innerText = '→ ' + plan.items.map(entry => path.basename(entry.targetFolder)).join('、');
        info.appendChild(targets);

        item.appendChild(info);
        list.appendChild(item);
    });

    const progress = document.createElement('div');
    progress.className = 'organize-progress';
    content.appendChild(progress);

    const actions = document.createElement('div');
    actions.className = 'ffmpeg-dialog-actions';

    const cancelBtn = document.createElement('button');
    cancelBtn.className = 'ffmpeg-dialog-btn cancel';
    cancelBtn.innerText = '取消';

    const confirmBtn = document.createElement('button');
    confirmBtn.className = 'ffmpeg-dialog-btn confirm';

    actions.appendChild(cancelBtn);
    actions.appendChild(confirmBtn);
    content.appendChild(actions);

    dialog.appendChild(content);
    document.body.appendChild(dialog);

    let closed = false;
    let running = false;

    function closeDialog() {
        if (closed) return;
        closed = true;
        dialog.classList.add('out');
        setTimeout(() => {
            if (dialog.parentNode) dialog.parentNode.removeChild(dialog);
        }, 300);
    }

    function updateConfirmState() {
        confirmBtn.disabled = running || selected.size === 0;
        confirmBtn.innerText = running ? '整理中...' : `开始整理 (${selected.size})`;
    }

    selectAll.onclick = () => {
        if (running) return;
        checkboxes.forEach(cb => {
            cb.checked = true;
            selected.add(cb.dataset.folder);
        });
        updateConfirmState();
    };

    selectNone.onclick = () => {
        if (running) return;
        checkboxes.forEach(cb => {
            cb.checked = false;
            selected.delete(cb.dataset.folder);
        });
        updateConfirmState();
    };

    cancelBtn.onclick = () => {
        if (running) return;
        closeDialog();
    };

    dialog.addEventListener('click', event => {
        if (event.target === dialog && !running) closeDialog();
    });

    confirmBtn.onclick = async () => {
        if (running || selected.size === 0) return;

        running = true;
        cancelBtn.disabled = true;
        updateConfirmState();

        try {
            const result = await organizer.splitFolders([...selected], {
                onProgress: ({ index, total, folder }) => {
                    progress.innerText = `正在处理 ${index}/${total}：${path.basename(folder)}`;
                }
            });

            if (window.showToast) {
                const extra = [];
                if (result.failed > 0) extra.push(`失败 ${result.failed} 个`);
                if (result.errors.length > 0) extra.push(result.errors[0]);
                window.showToast(
                    `✅ 已整理 ${result.movedVideos} 个影片${extra.length ? '（' + extra.join('，') + '）' : ''}`,
                    result.failed > 0 ? 'error' : 'success'
                );
            }

            closeDialog();
            if (typeof onDone === 'function') onDone(result);
        } catch (error) {
            running = false;
            cancelBtn.disabled = false;
            progress.innerText = '整理失败: ' + error.message;
            updateConfirmState();
            if (window.showToast) window.showToast('整理失败: ' + error.message, 'error');
        }
    };

    updateConfirmState();
}

module.exports = {
    showOrganizeDialog
};
```

- [ ] **Step 2: 追加样式**

在 `src/index.css` 末尾追加：

```css
/* 多视频文件夹拆分 */
.split-btn {
    flex-shrink: 0;
    padding: 2px 10px;
    font-size: 12px;
}

.organize-content {
    width: 620px;
    max-width: 92vw;
    max-height: 80vh;
    display: flex;
    flex-direction: column;
}

.organize-summary {
    color: var(--text-secondary);
    font-size: 0.85rem;
    margin-bottom: 10px;
}

.organize-toolbar {
    display: flex;
    gap: 8px;
    margin-bottom: 8px;
}

.organize-tool-btn {
    background: transparent;
    border: 1px solid var(--border-color);
    color: var(--text-secondary);
    border-radius: 6px;
    padding: 3px 10px;
    font-size: 0.75rem;
    cursor: pointer;
}

.organize-tool-btn:hover {
    color: var(--text-primary);
    border-color: rgba(0, 245, 212, 0.4);
}

.organize-list {
    flex: 1;
    min-height: 120px;
    max-height: 46vh;
    overflow-y: auto;
    border: 1px solid var(--border-color);
    border-radius: 8px;
    padding: 6px;
    background: rgba(0, 0, 0, 0.18);
}

.organize-item {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 8px;
    border-radius: 6px;
    cursor: pointer;
}

.organize-item:hover {
    background: rgba(255, 255, 255, 0.04);
}

.organize-item input {
    margin-top: 3px;
    accent-color: var(--accent-emerald);
}

.organize-item-info {
    min-width: 0;
}

.organize-folder {
    color: var(--text-primary);
    font-weight: 600;
    font-size: 0.9rem;
}

.organize-video-count {
    color: var(--text-muted);
    font-size: 0.75rem;
    margin: 2px 0;
}

.organize-targets {
    color: var(--accent-emerald);
    font-size: 0.75rem;
    opacity: 0.8;
    word-break: break-all;
}

.organize-progress {
    min-height: 1.2em;
    color: var(--text-secondary);
    font-size: 0.78rem;
    margin-top: 8px;
}
```

- [ ] **Step 3: 语法检查并提交**

Run: `node --check src/js/ui/organizeDialog.js`
Expected: 无输出。

```bash
git add src/js/ui/organizeDialog.js src/index.css
git commit -m "feat: 新增整理影片弹窗与样式"
```

---

### Task 4: 侧边栏入口、卡片按钮和刷新钩子

**Files:**
- Modify: `src/js/ui/components.js`
- Modify: `src/renderer.js`

- [ ] **Step 1: 侧边栏加入口**

在 `src/js/ui/components.js` 的 `initPagination` 中，找到 `// 设置按钮 (底部)` 之前，插入：

```js
        // 整理影片入口（批量拆分多视频文件夹）
        const organizeBtn = document.createElement('button');
        organizeBtn.className = 'nav-item organize-nav-btn';
        organizeBtn.style.marginTop = '20px';
        organizeBtn.innerHTML = `<i>🗂</i> <span>整理影片</span>`;
        organizeBtn.onclick = () => {
            const { showOrganizeDialog } = require('./organizeDialog');
            const folders = (typeof window.getAllFolders === 'function')
                ? window.getAllFolders()
                : fileSystem.getFoldersFromMultiplePaths(config.directoryPaths);

            showOrganizeDialog({
                folders,
                onDone: () => {
                    if (typeof window.refreshAfterOrganize === 'function') {
                        window.refreshAfterOrganize();
                    }
                }
            });
        };
        sidebar.appendChild(organizeBtn);
```

- [ ] **Step 2: renderer 引入弹窗模块**

在 `src/renderer.js` 顶部 `const webLinkDialog = ...` 之后加入：

```js
const organizeDialog = require('./js/ui/organizeDialog');
```

- [ ] **Step 3: 卡片添加「拆分」按钮**

在 `src/renderer.js` 的 `leftGroup.appendChild(shotBtn);` 之后加入：

```js
    // 📦 多视频文件夹拆分入口
    if (videos.length >= 2) {
        const splitBtn = document.createElement('button');
        splitBtn.className = 'action-btn split-btn';
        splitBtn.innerText = '📦 拆分';
        splitBtn.title = '把每个视频拆到独立子文件夹';
        splitBtn.onclick = (e) => {
            e.stopPropagation();
            organizeDialog.showOrganizeDialog({
                folders: [folder],
                onDone: () => startBackgroundScan(false)
            });
        };
        leftGroup.appendChild(splitBtn);
    }
```

- [ ] **Step 4: 暴露刷新钩子**

在 `src/renderer.js` 末尾 `window.startRescan = ...` 附近加入：

```js
window.getAllFolders = () => appState.allFolders;
window.refreshAfterOrganize = () => startBackgroundScan(false);
```

- [ ] **Step 5: 语法检查**

Run: `node --check src/renderer.js && node --check src/js/ui/components.js`
Expected: 无输出。

- [ ] **Step 6: 提交**

```bash
git add src/js/ui/components.js src/renderer.js
git commit -m "feat: 接入整理影片入口与卡片拆分按钮"
```

---

### Task 5: 全量验证

**Files:**
- No changes

- [ ] **Step 1: 运行全部测试**

Run: `npm test`
Expected: 全部 pass，共 24 个测试（原有 17 + 新增 7）。

- [ ] **Step 2: Electron 冒烟测试**

创建临时脚本 `test/electron-organize-smoke.js`，构造一个包含 2 个视频、2 张截图和 `.movie_data.json` 的临时库，验证：

1. 卡片上出现 `📦 拆分`。
2. 点击后弹窗里显示 1 个候选、2 个视频。
3. 点击「开始整理 (1)」后，磁盘上生成两个子文件夹，各含 1 个视频。
4. 截图跟随对应视频，`封面.jpg` 留在原文件夹。
5. 子文件夹 `.movie_data.json` 里有原文件夹的点赞数。
6. 原文件夹 `.movie_data.json` 的 `videoLinks` 已清空。

Run: `npx electron test/electron-organize-smoke.js`
Expected: 打印 `SMOKE_RESULT=` 且各项断言为 true。

验证完成后删除临时脚本：

```bash
rm test/electron-organize-smoke.js
```

- [ ] **Step 3: 启动应用手动确认**

Run: `npm run dev`

确认：

- 侧边栏出现 `🗂 整理影片`。
- 多视频卡片出现 `📦 拆分`，单视频卡片没有。
- 整理后列表自动刷新，新子文件夹能正常打开视频和查看截图。

- [ ] **Step 4: 提交（如有冒烟测试期间的修正）**

```bash
git status --short
git add -A -- ':!.DS_Store'
git commit -m "test: 验证多视频文件夹拆分流程"
```
