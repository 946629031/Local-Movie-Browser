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
    
    /* 分页器收藏夹数量显示 */
    .pagination-collection-count {
        font-size: 0.9em;
        opacity: 0.7;
        margin-left: 2px;
    }
    
    /* 搜索栏：在顶部居中 */
    .search-bar {
        position: fixed;
        top: 0;
        left: 50%;
        transform: translateX(-50%);
        display: flex;
        gap: 8px;
        align-items: center;
        width: auto;
        min-width: 300px;
        max-width: 500px;
        padding: 10px;
        background-color: transparent !important;
        box-shadow: none !important;
        z-index: 1002;
    }
    
    .search-input {
        flex: 1;
        padding: 6px 12px !important;
        font-size: 14px !important;
        border: 2px solid #ddd;
        border-radius: 5px;
        outline: none !important;
        transition: border-color 0.3s ease;
        min-width: 200px;
        box-shadow: none !important;
    }
    
    .search-input:focus {
        box-shadow: none !important;
        outline: none !important;
    }
    
    .search-input:hover {
        box-shadow: none !important;
    }
    
    .search-paste-btn {
        padding: 6px 15px !important;
        font-size: 12px !important;
        box-shadow: none !important;
        background-color: #4CAF50 !important;
        color: white !important;
        border: none !important;
        border-radius: 5px !important;
        cursor: pointer !important;
        transition: all 0.3s ease !important;
        font-weight: 500 !important;
    }
    
    .search-paste-btn:hover {
        box-shadow: none !important;
        background-color: #45a049 !important;
        transform: translateY(-1px) !important;
    }
    
    .search-paste-btn:focus {
        box-shadow: none !important;
        outline: none !important;
    }
    
    .search-paste-btn:active {
        box-shadow: none !important;
        transform: translateY(0) !important;
        background-color: #3d8b40 !important;
    }
    
    .search-clear-btn {
        padding: 6px 15px !important;
        font-size: 12px !important;
        box-shadow: none !important;
        background-color: #f44336 !important;
        color: white !important;
        border: none !important;
        border-radius: 5px !important;
        cursor: pointer !important;
        transition: all 0.3s ease !important;
        font-weight: 500 !important;
    }
    
    .search-clear-btn:hover {
        box-shadow: none !important;
        background-color: #d32f2f !important;
        transform: translateY(-1px) !important;
    }
    
    .search-clear-btn:focus {
        box-shadow: none !important;
        outline: none !important;
    }
    
    .search-clear-btn:active {
        box-shadow: none !important;
        transform: translateY(0) !important;
        background-color: #c62828 !important;
    }

    /* 最近打开时间显示 */
    .last-open-time {
        margin-left: 8px;
        font-size: 12px;
        color: #666;
    }
    
    /* 排序 tab：在左侧，垂直排列，左对齐 */
    .sort-tab {
        position: fixed;
        top: 50px !important;  /* 在搜索栏下方 */
        left: 0 !important;
        display: flex;
        flex-direction: column;
        gap: 0;
        padding: 0;
        width: 75px;
        background-color: #e0e0e0;
        border-right: 1px solid #ddd;
        z-index: 1001 !important;
    }
    
    .sort-tab-btn {
        width: 100%;
        padding: 8px 5px !important;
        font-size: 12px !important;
        cursor: pointer;
        border: none;
        border-bottom: 1px solid #ccc;
        background-color: #fff;
        transition: all 0.2s ease;
        text-align: center;
        white-space: nowrap;
    }
    
    .sort-tab-btn:last-child {
        border-bottom: none;
    }
    
    .sort-tab-btn:hover {
        background-color: #f0f0f0;
    }
    
    .sort-tab-btn.active {
        background-color: #4CAF50;
        color: white;
        font-weight: bold;
    }
    
    /* 点赞排序子选项：在排序 tab 下方，左侧 */
    .like-sort-sub-tab {
        position: fixed;
        top: 190px !important;  /* 在排序 tab 下方（4个按钮，每个约35px） */
        left: 0 !important;
        display: none;
        flex-direction: column;
        gap: 0;
        padding: 0;
        width: 75px;
        background-color: #d0d0d0;
        border-right: 1px solid #ddd;
        z-index: 1000 !important;
    }
    
    .like-sort-sub-tab.flex {
        display: flex !important;
    }
    
    .like-sort-sub-btn {
        width: 100%;
        padding: 6px 4px !important;
        font-size: 11px !important;
        cursor: pointer;
        border: none;
        border-bottom: 1px solid #ccc;
        background-color: #e8e8e8;
        transition: all 0.2s ease;
        text-align: center;
    }
    
    .like-sort-sub-btn:last-child {
        border-bottom: none;
    }
    
    .like-sort-sub-btn:hover {
        background-color: #d8d8d8;
    }
    
    .like-sort-sub-btn.active {
        background-color: #66BB6A;
        color: white;
        font-weight: bold;
    }
    
    /* 分页器：独立在左侧，在排序 tab 下方 */
    .pagination {
        position: fixed;
        top: 250px !important;  /* 在排序 tab 和子排序 tab 下方 */
        left: 0;
        width: 75px;
        max-height: calc(100vh - 250px) !important;
        z-index: 999 !important;
    }
    
    /* body不需要为搜索栏留出顶部空间 */
    body {
        padding-top: 0 !important;
    }
    
    /* 内容区域需要为顶部栏留出空间 */
    .folder-list {
        margin-top: 70px !important;  /* 为搜索栏留出空间 */
        margin-left: 75px !important;  /* 为左侧分页器留出空间 */
    }
    
    /* 预览模式下图片去掉灰色描边 */
    .image {
        border: none !important;
    }
    
    /* 图片查看器样式 */
    .modal-image-container {
        position: relative;
        width: 100%;
        height: 100%;
        display: flex;
        justify-content: center;
        align-items: center;
        overflow: auto;
    }
    
    .modal-image {
        max-width: 90vw;
        max-height: 90vh;
        object-fit: contain;
        transition: transform 0.1s ease-out;
        cursor: move;
    }
    `;
    
    style.innerHTML = baseStyles + additionalStyles;
    document.head.appendChild(style);
}

module.exports = {
    initStyles
};

