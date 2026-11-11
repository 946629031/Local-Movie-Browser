const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');

const VIDEO_EXTS = ['.mp4', '.avi', '.mkv', '.wmv', '.mov', '.flv'];
const stubData = { actors: [], collections: [] };

// search.js 依赖 electron 环境下的 dataManager/config，这里做最小 stub
const origLoad = Module._load;
Module._load = function (request, parent) {
  const isSearchModule = parent && parent.filename.endsWith(`${path.sep}search.js`);
  if (isSearchModule && request === './dataManager') {
    return {
      actors: { getActors: () => stubData.actors },
      favorites: { getCollections: () => stubData.collections },
    };
  }
  if (isSearchModule && request === './config') {
    return { fileTypes: { videos: VIDEO_EXTS } };
  }
  return origLoad.apply(this, arguments);
};

const search = require('../src/js/search.js');

const tmpRoots = [];

function makeLibrary(layout) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lmb-search-'));
  tmpRoots.push(root);
  const folders = [];
  for (const [name, files] of Object.entries(layout)) {
    const dir = path.join(root, name);
    fs.mkdirSync(dir, { recursive: true });
    for (const file of files) fs.writeFileSync(path.join(dir, file), '');
    folders.push(dir);
  }
  return { root, folders };
}

function names(paths) {
  return paths.map((p) => path.basename(p));
}

after(() => {
  for (const root of tmpRoots) fs.rmSync(root, { recursive: true, force: true });
});

test('按视频文件名（不带扩展名）找到所在文件夹', () => {
  const { folders } = makeLibrary({
    合集A: ['粉丝定制视频.mp4'],
    合集B: ['其他视频.mp4'],
  });
  search.buildVideoIndex(folders);

  assert.deepEqual(names(search.searchFolders(folders, '粉丝定制视频')), ['合集A']);
  const target = folders.find((p) => path.basename(p) === '合集A');
  assert.equal(search.getMatchedFileName(target), '粉丝定制视频.mp4');
});

test('关键词带扩展名、大小写、首尾空格都能匹配', () => {
  const { folders } = makeLibrary({ 合集A: ['粉丝定制视频.mp4'] });
  search.buildVideoIndex(folders);

  for (const keyword of ['粉丝定制视频.mp4', '粉丝定制视频.MP4', '  粉丝定制视频.mp4  ']) {
    assert.deepEqual(names(search.searchFolders(folders, keyword)), ['合集A'], keyword);
  }
});

test('精确文件名的命中排在数字噪声前面', () => {
  const { folders } = makeLibrary({
    合集A: ['粉丝定制视频.mp4'],
    '259LUXU-1400-uncensored-HD': [],
    '其他4号文件夹': [],
  });
  search.buildVideoIndex(folders);

  const result = names(search.searchFolders(folders, '粉丝定制视频.mp4'));
  assert.equal(result[0], '合集A');
});

test('文件夹名精确匹配仍得 10000 分，不会被淹没', () => {
  const { folders } = makeLibrary({
    粉丝定制视频: [],
    合集A: ['粉丝定制视频.mp4'],
  });
  search.buildVideoIndex(folders);

  const exactFolder = folders.find((p) => path.basename(p) === '粉丝定制视频');
  assert.equal(search.calculateMatchScore(exactFolder, '粉丝定制视频'), 10000);
  assert.ok(names(search.searchFolders(folders, '粉丝定制视频')).includes('粉丝定制视频'));
});

test('只匹配直接包含视频的文件夹，不误报父文件夹', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lmb-search-nested-'));
  tmpRoots.push(root);
  const child = path.join(root, '子文件夹');
  fs.mkdirSync(child, { recursive: true });
  fs.writeFileSync(path.join(child, '粉丝定制视频.mp4'), '');

  const folders = [root, child];
  search.buildVideoIndex(folders);

  assert.deepEqual(names(search.searchFolders(folders, '粉丝定制视频.mp4')), ['子文件夹']);
});

test('完全不存在的内容返回空数组', () => {
  const { folders } = makeLibrary({ 合集A: ['粉丝定制视频.mp4'] });
  search.buildVideoIndex(folders);

  assert.deepEqual(search.searchFolders(folders, '完全不存在的影片'), []);
});

test('只有扩展名的关键词返回空数组', () => {
  const { folders } = makeLibrary({ 合集A: ['粉丝定制视频.mp4'] });
  search.buildVideoIndex(folders);

  assert.deepEqual(search.searchFolders(folders, '.mp4'), []);
});

test('重建索引后能搜到新增的视频', () => {
  const { folders } = makeLibrary({ 合集A: [] });
  search.buildVideoIndex(folders);
  assert.deepEqual(search.searchFolders(folders, '新视频'), []);

  fs.writeFileSync(path.join(folders[0], '新视频.mp4'), '');
  search.buildVideoIndex(folders);
  assert.deepEqual(names(search.searchFolders(folders, '新视频')), ['合集A']);
});

test('文件夹名完全匹配时保留演员加分（修复提前 return）', () => {
  const { folders } = makeLibrary({ 演员名: [] });
  stubData.actors = ['演员名'];

  try {
    const score = search.calculateMatchScore(folders[0], '演员名');
    assert.ok(score >= 30000, `expected >= 30000, got ${score}`);
  } finally {
    stubData.actors = [];
  }
});
