// 样式模块 - 将所有CSS样式集中管理
function initStyles() {
    const style = document.createElement('style');
    style.innerHTML = require('./styles.css');
    document.head.appendChild(style);
}

// 由于CSS内容很长，我们直接从原文件读取
const fs = require('fs');
const path = require('path');

function loadStyles() {
    // 从原renderer.js中提取样式部分
    const rendererPath = path.join(__dirname, '../../renderer.js.bak');
    if (fs.existsSync(rendererPath)) {
        const content = fs.readFileSync(rendererPath, 'utf-8');
        const match = content.match(/style\.innerHTML = `([\s\S]*?)`;/);
        if (match && match[1]) {
            return match[1];
        }
    }
    return '';
}

function initStyles() {
    const style = document.createElement('style');
    style.innerHTML = loadStyles();
    document.head.appendChild(style);
}

module.exports = {
    initStyles
};

