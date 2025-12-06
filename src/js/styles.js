// 样式模块 - 将所有CSS样式集中管理
const fs = require('fs');
const path = require('path');

function loadStyles() {
    // 从原renderer.js中提取样式部分
    const rendererPath = path.join(__dirname, '../renderer.js.bak');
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
    let baseStyles = loadStyles();
    
    // 添加额外的样式
    const additionalStyles = `
    /* 收藏夹列表样式 */
    .favorite-collections-list {
        display: flex;
        flex-wrap: wrap;
        gap: 5px;
        margin-bottom: 15px;
    }
    
    /* 小尺寸收藏夹按钮 */
    .favorite-collections-list-small {
        gap: 1.25px !important;
    }
    
    .favorite-collection-btn-small {
        padding: 6px 12px !important;
        margin: 1.25px !important;
        font-size: 12px !important;
    }
    
    /* 已收藏的按钮样式 */
    .favorite-collection-btn-active {
        position: relative;
        background-color: #4CAF50 !important;
    }
    
    /* 收藏数量显示 */
    .favorite-collection-count {
        margin-left: 4px;
        font-size: 0.9em;
        opacity: 0.8;
    }
    
    .favorite-collection-btn-small .favorite-collection-count {
        font-size: 0.85em;
        margin-left: 2px;
    }
    
    /* 移除图标 */
    .favorite-remove-icon {
        position: absolute;
        top: -6px;
        right: -6px;
        width: 16px;
        height: 16px;
        background-color: #f44336;
        color: white;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 12px;
        line-height: 1;
        cursor: pointer;
        font-weight: bold;
        box-shadow: 0 2px 4px rgba(0,0,0,0.2);
        transition: all 0.2s ease;
    }
    
    .favorite-remove-icon:hover {
        background-color: #d32f2f;
        transform: scale(1.1);
    }
    
    .favorite-collection-btn {
        position: relative;
        display: inline-flex;
        align-items: center;
    }
    `;
    
    style.innerHTML = baseStyles + additionalStyles;
    document.head.appendChild(style);
}

module.exports = {
    initStyles
};

