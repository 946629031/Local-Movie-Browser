const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const Module = require('node:module');

const opened = [];
const toasts = [];

global.window = {
    showToast: (message, type) => toasts.push({ message, type })
};

const origLoad = Module._load;
Module._load = function (request, parent) {
    const isWebLinkModule = parent && parent.filename.endsWith(`${path.sep}webLinkDialog.js`);
    if (isWebLinkModule && request === 'electron') {
        return {
            shell: {
                openExternal: async (url) => {
                    opened.push(url);
                }
            }
        };
    }
    if (isWebLinkModule && request === '../dataManager') {
        return { videoLinks: {} };
    }
    return origLoad.apply(this, arguments);
};

const webLinkDialog = require('../src/js/ui/webLinkDialog.js');

test('没有协议时自动补全 https://', () => {
    const result = webLinkDialog.normalizeUrl('example.com/video?id=1');
    assert.equal(result.ok, true);
    assert.equal(result.url, 'https://example.com/video?id=1');
});

test('保留合法的 HTTPS 链接', () => {
    const result = webLinkDialog.normalizeUrl('  https://example.com/a?b=1#c  ');
    assert.equal(result.ok, true);
    assert.equal(result.url, 'https://example.com/a?b=1#c');
});

test('空链接会返回提示', () => {
    const result = webLinkDialog.normalizeUrl('   ');
    assert.equal(result.ok, false);
    assert.match(result.error, /请输入链接/);
});

test('拒绝 HTTP 链接', () => {
    const result = webLinkDialog.normalizeUrl('http://example.com');
    assert.equal(result.ok, false);
    assert.match(result.error, /HTTPS/);
});

test('拒绝非法的链接格式', () => {
    const result = webLinkDialog.normalizeUrl('not a url');
    assert.equal(result.ok, false);
    assert.match(result.error, /有效/);
});

test('只打开合法的 HTTPS 链接', () => {
    opened.length = 0;
    toasts.length = 0;

    assert.equal(webLinkDialog.openExternalUrl('example.com'), true);
    assert.deepEqual(opened, ['https://example.com/']);

    assert.equal(webLinkDialog.openExternalUrl('http://example.com'), false);
    assert.equal(opened.length, 1);
    assert.equal(toasts.at(-1).type, 'error');
});
