/******/ (() => { // webpackBootstrap
/******/ 	"use strict";
/******/ 	var __webpack_modules__ = ({

/***/ "./src/renderer/index.ts"
/*!*******************************!*\
  !*** ./src/renderer/index.ts ***!
  \*******************************/
(__unused_webpack_module, exports, __webpack_require__) {


var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", ({ value: true }));
// renderer/index.ts
const config_1 = __webpack_require__(/*! ./js/config */ "./src/renderer/js/config.ts");
const dataManager_1 = __webpack_require__(/*! ./js/dataManager */ "./src/renderer/js/dataManager.ts");
const fileSystem = __importStar(__webpack_require__(/*! ./js/fileSystem */ "./src/renderer/js/fileSystem.ts"));
const components_1 = __webpack_require__(/*! ./js/ui/components */ "./src/renderer/js/ui/components.ts");
const imageViewer_1 = __webpack_require__(/*! ./js/ui/imageViewer */ "./src/renderer/js/ui/imageViewer.ts");
class AppState {
    allFolders = [];
    currentPage = 0;
    async init() {
        try {
            await config_1.config.init();
            await dataManager_1.dataManager.initAllData();
            await this.loadFolders();
            this.initUI();
            this.render();
        }
        catch (error) {
            console.error('Renderer: Fatal error during initialization:', error);
        }
    }
    async loadFolders() {
        this.allFolders = await fileSystem.getFoldersFromMultiplePaths(config_1.config.directoryPaths);
        dataManager_1.dataManager.indexAllFolders(this.allFolders);
    }
    initUI() {
        components_1.uiComponents.initSearchBar((keyword) => {
            this.currentPage = 0;
            this.render();
        });
        components_1.uiComponents.initPagination(() => {
            // Sort changed
            this.currentPage = 0;
            this.render();
        }, (page) => {
            this.currentPage = page;
            this.render();
        });
    }
    async render() {
        const contentDiv = document.getElementById('content');
        if (!contentDiv)
            return;
        contentDiv.innerHTML = '';
        // 处理 Shuffle 模式
        if (components_1.uiComponents.sortMode === 'shuffle') {
            this.renderShuffleMode(contentDiv);
            return;
        }
        const container = document.createElement('div');
        container.className = `folder-grid cols-${components_1.uiComponents.viewMode === 'list' ? 1 : config_1.config.layoutColumns}`;
        if (components_1.uiComponents.viewMode === 'list')
            container.classList.add('list-view');
        contentDiv.appendChild(container);
        let foldersToDisplay = this.allFolders;
        // 过滤逻辑
        if (components_1.uiComponents.searchKeyword) {
            foldersToDisplay = foldersToDisplay.filter(f => f.toLowerCase().includes(components_1.uiComponents.searchKeyword.toLowerCase()));
        }
        if (components_1.uiComponents.interestFilter !== 'all') {
            foldersToDisplay = foldersToDisplay.filter(f => dataManager_1.dataManager.interest.getInterest(f) === components_1.uiComponents.interestFilter);
        }
        // 排序逻辑
        if (components_1.uiComponents.sortMode === 'likes') {
            foldersToDisplay = [...foldersToDisplay].sort((a, b) => dataManager_1.dataManager.likes.getCount(b) - dataManager_1.dataManager.likes.getCount(a));
        }
        else if (components_1.uiComponents.sortMode === 'dislikes') {
            foldersToDisplay = [...foldersToDisplay].sort((a, b) => dataManager_1.dataManager.dislikes.getCount(b) - dataManager_1.dataManager.dislikes.getCount(a));
        }
        else if (components_1.uiComponents.sortMode === 'recent-open') {
            foldersToDisplay = [...foldersToDisplay].sort((a, b) => dataManager_1.dataManager.openCounts.getLastOpenTime(b) - dataManager_1.dataManager.openCounts.getLastOpenTime(a));
        }
        const pageSize = config_1.config.pagination.foldersPerPage || 10;
        const totalPages = Math.ceil(foldersToDisplay.length / pageSize);
        if (this.currentPage >= totalPages && totalPages > 0)
            this.currentPage = totalPages - 1;
        const start = this.currentPage * pageSize;
        const pagedFolders = foldersToDisplay.slice(start, start + pageSize);
        for (const folder of pagedFolders) {
            container.appendChild(await this.createCard(folder));
        }
        components_1.uiComponents.updatePagination(this.currentPage, totalPages, (page) => {
            this.currentPage = page;
            this.render();
        });
        window.scrollTo(0, 0);
    }
    async renderShuffleMode(container) {
        if (this.allFolders.length === 0)
            return;
        const shuffleWrapper = document.createElement('div');
        shuffleWrapper.className = 'shuffle-container fade-in';
        // --- 顶部重置按钮 ---
        const resetBtn = document.createElement('button');
        resetBtn.className = 'shuffle-reset-btn';
        resetBtn.innerHTML = '🔀 重新随机';
        resetBtn.onclick = () => {
            this.render(); // 重新渲染会触发洗牌
        };
        shuffleWrapper.appendChild(resetBtn);
        // --- 左右导航按钮 ---
        const prevBtn = document.createElement('button');
        prevBtn.className = 'shuffle-nav-btn shuffle-prev-btn';
        prevBtn.innerHTML = '‹';
        const nextBtn = document.createElement('button');
        nextBtn.className = 'shuffle-nav-btn shuffle-next-btn';
        nextBtn.innerHTML = '›';
        shuffleWrapper.appendChild(prevBtn);
        shuffleWrapper.appendChild(nextBtn);
        const carousel = document.createElement('div');
        carousel.className = 'shuffle-carousel';
        shuffleWrapper.appendChild(carousel);
        // --- 底部兴趣控制 ---
        const controls = document.createElement('div');
        controls.className = 'shuffle-controls';
        const interestedBtn = document.createElement('button');
        interestedBtn.className = 'shuffle-btn interested';
        interestedBtn.innerHTML = '❤️ 感兴趣';
        const notInterestedBtn = document.createElement('button');
        notInterestedBtn.className = 'shuffle-btn not-interested';
        notInterestedBtn.innerHTML = '💤 没兴趣';
        const noImageBtn = document.createElement('button');
        noImageBtn.className = 'shuffle-btn no-image';
        noImageBtn.innerHTML = '🖼️ 没图片';
        controls.appendChild(interestedBtn);
        controls.appendChild(notInterestedBtn);
        controls.appendChild(noImageBtn);
        shuffleWrapper.appendChild(controls);
        container.appendChild(shuffleWrapper);
        // --- 状态和渲染闭包 ---
        const shuffled = [...this.allFolders].sort(() => 0.5 - Math.random());
        let currentIndex = 0;
        const updateCarousel = async () => {
            carousel.innerHTML = '';
            const prevIndex = (currentIndex - 1 + shuffled.length) % shuffled.length;
            const activeIndex = currentIndex;
            const nextIndex = (currentIndex + 1) % shuffled.length;
            const indices = [prevIndex, activeIndex, nextIndex];
            const classes = ['prev', 'active', 'next'];
            for (let i = 0; i < indices.length; i++) {
                const folder = shuffled[indices[i]];
                const card = document.createElement('div');
                card.className = `shuffle-card ${classes[i]}`;
                if (classes[i] === 'active') {
                    card.onclick = () => {
                        this.showCardModal(folder);
                        dataManager_1.dataManager.openCounts.increment(folder);
                    };
                }
                else if (classes[i] === 'prev') {
                    card.onclick = () => { currentIndex = prevIndex; updateCarousel(); };
                }
                else if (classes[i] === 'next') {
                    card.onclick = () => { currentIndex = nextIndex; updateCarousel(); };
                }
                const folderName = folder.split('/').pop() || '';
                const { images } = await fileSystem.getFilesInFolder(folder);
                const thumbSrc = images.length > 0 ? `file:///${images[0].replace(/\\/g, '/')}` : '';
                const folderSize = await fileSystem.getFolderSize(folder);
                const creationTime = await fileSystem.getFolderCreationTime(folder);
                const formattedSize = fileSystem.formatFileSize(folderSize);
                const currentInterest = dataManager_1.dataManager.interest.getInterest(folder);
                let interestHtml = '';
                if (currentInterest !== 'all') {
                    interestHtml = `<div class="interest-tag ${currentInterest}">${currentInterest === 'interested' ? '🔥' : currentInterest === 'not-interested' ? '💤' : '🖼️'}</div>`;
                }
                card.innerHTML = `
                    ${interestHtml}
                    ${thumbSrc ? `<img src="${thumbSrc}" class="card-thumb" style="object-fit: cover; border-radius: 24px 24px 0 0;">` : '<div class="no-image" style="flex: 1; display:flex; align-items:center; justify-content:center; background:#1a1a1d; border-radius: 24px 24px 0 0;">No Image</div>'}
                    <div class="card-info" style="flex: 1; display: flex; flex-direction: column; justify-content: flex-end; padding: 20px;">
                        <div class="card-title" style="margin-bottom: 12px;">${folderName}</div>
                        <div style="font-size: 0.9rem; color: #ccc; display: flex; flex-direction: column; gap: 6px;">
                            <span>📦 ${formattedSize}</span>
                            <span>🕒 ${creationTime}</span>
                        </div>
                    </div>
                `;
                carousel.appendChild(card);
            }
            const activeFolder = shuffled[activeIndex];
            interestedBtn.onclick = async () => {
                await dataManager_1.dataManager.interest.toggleInterest(activeFolder, 'interested');
                currentIndex = nextIndex;
                updateCarousel();
            };
            notInterestedBtn.onclick = async () => {
                await dataManager_1.dataManager.interest.toggleInterest(activeFolder, 'not-interested');
                currentIndex = nextIndex;
                updateCarousel();
            };
            noImageBtn.onclick = async () => {
                await dataManager_1.dataManager.interest.toggleInterest(activeFolder, 'no-image');
                currentIndex = nextIndex;
                updateCarousel();
            };
        };
        prevBtn.onclick = () => {
            currentIndex = (currentIndex - 1 + shuffled.length) % shuffled.length;
            updateCarousel();
        };
        nextBtn.onclick = () => {
            currentIndex = (currentIndex + 1) % shuffled.length;
            updateCarousel();
        };
        updateCarousel();
    }
    async createCard(folder) {
        const card = document.createElement('div');
        card.className = 'folder-card glass fade-in';
        const folderName = folder.split('/').pop() || '';
        const folderSize = await fileSystem.getFolderSize(folder);
        const creationTime = await fileSystem.getFolderCreationTime(folder);
        const interest = dataManager_1.dataManager.interest.getInterest(folder);
        const header = document.createElement('div');
        header.className = 'card-header';
        // 兴趣标签
        if (interest !== 'all') {
            const tag = document.createElement('div');
            tag.className = `interest-tag ${interest}`;
            tag.innerHTML = interest === 'interested' ? '🔥' : '💎';
            card.appendChild(tag);
        }
        header.innerHTML = `
            <div class="card-title" title="${folderName}">${folderName}</div>
            <div class="card-meta">
                <span class="badge">📅 ${creationTime}</span>
                <span class="badge">📦 ${fileSystem.formatFileSize(folderSize)}</span>
            </div>
        `;
        // 类别图标
        const collections = dataManager_1.dataManager.favorites.getCollections(folder);
        config_1.config.fixedCollections.forEach((fixed) => {
            if (collections.includes(fixed.name)) {
                const categoryIcon = document.createElement('span');
                categoryIcon.className = `category-icon ${fixed.class}`;
                categoryIcon.innerHTML = `<span class="category-icon-symbol">${fixed.icon}</span><span class="category-icon-text">${fixed.text}</span>`;
                categoryIcon.title = fixed.name;
                header.appendChild(categoryIcon);
            }
        });
        card.appendChild(header);
        // 快捷方式
        const shortcuts = await fileSystem.getShortcutsInFolder(folder);
        if (shortcuts.length > 0) {
            const sBtn = document.createElement('button');
            sBtn.className = 'shortcut-btn';
            sBtn.innerHTML = '🔗';
            sBtn.title = shortcuts[0].name;
            sBtn.onclick = async () => {
                const target = await fileSystem.getShortcutTarget(shortcuts[0].path);
                if (target)
                    window.electronAPI.shell.openPath(target);
            };
            header.appendChild(sBtn);
        }
        // 加载图片预览
        await this.loadPreviews(folder, card);
        const actions = document.createElement('div');
        actions.className = 'card-actions';
        // 右对齐操作按钮
        actions.style.display = 'flex';
        actions.style.justifyContent = 'flex-end';
        actions.style.gap = '8px';
        actions.style.padding = '12px 20px';
        const openBtn = document.createElement('button');
        openBtn.className = 'action-btn primary';
        openBtn.innerHTML = `📂 打开 <span class="open-count">${dataManager_1.dataManager.openCounts.getCount(folder)}</span>`;
        openBtn.onclick = (e) => {
            e.stopPropagation();
            dataManager_1.dataManager.openCounts.increment(folder);
            openBtn.innerHTML = `📂 打开 <span class="open-count">${dataManager_1.dataManager.openCounts.getCount(folder)}</span>`;
            fileSystem.openFolder(folder);
            if (components_1.uiComponents.sortMode !== 'shuffle')
                this.render();
        };
        const likeBtn = document.createElement('button');
        likeBtn.className = 'action-btn';
        likeBtn.innerHTML = `👍 ${dataManager_1.dataManager.likes.getCount(folder)}`;
        likeBtn.onclick = async (e) => {
            e.stopPropagation();
            await dataManager_1.dataManager.likes.increment(folder);
            likeBtn.innerHTML = `👍 ${dataManager_1.dataManager.likes.getCount(folder)}`;
            if (components_1.uiComponents.sortMode !== 'shuffle')
                this.render();
        };
        const dislikeBtn = document.createElement('button');
        dislikeBtn.className = 'action-btn';
        dislikeBtn.innerHTML = `👎 ${dataManager_1.dataManager.dislikes.getCount(folder)}`;
        dislikeBtn.onclick = async (e) => {
            e.stopPropagation();
            await dataManager_1.dataManager.dislikes.increment(folder);
            dislikeBtn.innerHTML = `👎 ${dataManager_1.dataManager.dislikes.getCount(folder)}`;
            if (components_1.uiComponents.sortMode !== 'shuffle')
                this.render();
        };
        const favBtn = document.createElement('button');
        favBtn.className = `action-btn favorite ${dataManager_1.dataManager.favorites.isFavorite(folder) ? 'active' : ''}`;
        favBtn.innerHTML = '⭐';
        favBtn.onclick = (e) => {
            e.stopPropagation();
            components_1.uiComponents.handleFavoriteClick(folder, favBtn);
        };
        // 兴趣切换
        const interestBtn = document.createElement('button');
        interestBtn.className = 'action-btn';
        interestBtn.innerHTML = interest === 'interested' ? '🔥' : '🤍';
        interestBtn.onclick = async (e) => {
            e.stopPropagation();
            const currentInterest = dataManager_1.dataManager.interest.getInterest(folder);
            const nextType = currentInterest === 'interested' ? 'all' : 'interested';
            await dataManager_1.dataManager.interest.toggleInterest(folder, nextType);
            interestBtn.innerHTML = nextType === 'interested' ? '🔥' : '🤍';
            if (components_1.uiComponents.sortMode !== 'shuffle')
                this.render();
        };
        actions.appendChild(openBtn);
        actions.appendChild(likeBtn);
        actions.appendChild(dislikeBtn);
        actions.appendChild(favBtn);
        actions.appendChild(interestBtn);
        card.appendChild(actions);
        return card;
    }
    async loadPreviews(folder, card) {
        const { images, videos } = await fileSystem.getFilesInFolder(folder);
        if (images.length > 0) {
            const preview = document.createElement('div');
            preview.className = 'image-preview-container collapsed';
            images.slice(0, 8).forEach((img, idx) => {
                const thumb = document.createElement('img');
                thumb.src = `file:///${img.replace(/\\/g, '/')}`;
                thumb.className = 'preview-thumb';
                thumb.onclick = () => imageViewer_1.imageViewer.openImage(images, idx);
                preview.appendChild(thumb);
            });
            card.appendChild(preview);
        }
        if (videos.length > 0) {
            const videoList = document.createElement('div');
            videoList.className = 'video-list';
            videoList.style.padding = '10px 20px';
            videos.slice(0, 5).forEach(v => {
                const wrapper = document.createElement('div');
                wrapper.style.marginBottom = '8px';
                const btn = document.createElement('button');
                btn.className = 'action-btn';
                btn.style.width = '100%';
                btn.style.display = 'flex';
                btn.style.justifyContent = 'space-between';
                btn.style.alignItems = 'center';
                const vName = v.split('/').pop() || '';
                const vNameNoExt = vName.substring(0, vName.lastIndexOf('.')) || vName;
                const ext = vName.includes('.') ? vName.substring(vName.lastIndexOf('.')) : '.mp4';
                btn.innerHTML = `<span style="text-align: left; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 80%;">🎬 ${vName}</span><span class="video-size" style="font-size: 0.8rem; opacity: 0.7;">计算中...</span>`;
                btn.onclick = () => fileSystem.openVideo(v);
                wrapper.appendChild(btn);
                // 异步获取视频大小
                window.electronAPI.fs.stat(v).then((stat) => {
                    const sizeStr = fileSystem.formatFileSize(stat.size);
                    const sizeSpan = btn.querySelector('.video-size');
                    if (sizeSpan)
                        sizeSpan.textContent = sizeStr;
                }).catch(() => {
                    const sizeSpan = btn.querySelector('.video-size');
                    if (sizeSpan)
                        sizeSpan.textContent = '未知';
                });
                // 添加 ffmpeg 命令
                const cmdRow = document.createElement('div');
                cmdRow.className = 'ffmpeg-row';
                const cmdText = document.createElement('div');
                cmdText.className = 'ffmpeg-cmd';
                const outPath = `${folder.replace(/\\/g, '/')}/${vNameNoExt}_剪辑${ext}`;
                const cmdString = `ffmpeg -ss 00:00:00 -i "${v.replace(/\\/g, '/')}" -to 00:37:49 -c copy "${outPath}"`;
                cmdText.innerText = cmdString;
                cmdText.title = cmdString;
                const copyBtn = document.createElement('button');
                copyBtn.className = 'copy-cmd-btn';
                copyBtn.innerText = '复制片段命令';
                copyBtn.onclick = (e) => {
                    e.stopPropagation();
                    navigator.clipboard.writeText(cmdString);
                    const originalText = copyBtn.innerText;
                    copyBtn.innerText = '已复制!';
                    setTimeout(() => copyBtn.innerText = originalText, 1500);
                };
                cmdRow.appendChild(cmdText);
                cmdRow.appendChild(copyBtn);
                wrapper.appendChild(cmdRow);
                videoList.appendChild(wrapper);
            });
            card.appendChild(videoList);
        }
    }
    async showCardModal(folder) {
        // 创建模态框容器
        const modalOverlay = document.createElement('div');
        modalOverlay.style.position = 'fixed';
        modalOverlay.style.top = '0';
        modalOverlay.style.left = '0';
        modalOverlay.style.width = '100vw';
        modalOverlay.style.height = '100vh';
        modalOverlay.style.backgroundColor = 'rgba(0,0,0,0.85)';
        modalOverlay.style.backdropFilter = 'blur(10px)';
        modalOverlay.style.zIndex = '10000';
        modalOverlay.style.display = 'flex';
        modalOverlay.style.alignItems = 'center';
        modalOverlay.style.justifyContent = 'center';
        modalOverlay.style.opacity = '0';
        modalOverlay.style.transition = 'opacity 0.3s ease';
        // 点击遮罩层关闭
        modalOverlay.onclick = (e) => {
            if (e.target === modalOverlay) {
                modalOverlay.style.opacity = '0';
                setTimeout(() => document.body.removeChild(modalOverlay), 300);
            }
        };
        // 创建原始卡片内容
        const cardContent = await this.createCard(folder);
        cardContent.className = 'folder-card glass'; // 移除 fade-in 避免冲突
        cardContent.style.width = '80vw';
        cardContent.style.maxWidth = '1000px';
        cardContent.style.maxHeight = '90vh';
        cardContent.style.overflowY = 'auto';
        cardContent.style.margin = '0';
        cardContent.style.cursor = 'default';
        cardContent.style.transform = 'scale(0.95)';
        cardContent.style.transition = 'transform 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
        cardContent.onclick = (e) => e.stopPropagation(); // 阻止冒泡到 overlay
        modalOverlay.appendChild(cardContent);
        document.body.appendChild(modalOverlay);
        // 触发动画
        requestAnimationFrame(() => {
            modalOverlay.style.opacity = '1';
            cardContent.style.transform = 'scale(1)';
        });
    }
}
const app = new AppState();
if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', () => app.init());
}
else {
    app.init();
}


/***/ },

/***/ "./src/renderer/js/config.ts"
/*!***********************************!*\
  !*** ./src/renderer/js/config.ts ***!
  \***********************************/
(__unused_webpack_module, exports, __webpack_require__) {


Object.defineProperty(exports, "__esModule", ({ value: true }));
exports.config = void 0;
// renderer/js/config.ts
const configManager_1 = __webpack_require__(/*! ./configManager */ "./src/renderer/js/configManager.ts");
exports.config = {
    // 动态获取扫描路径
    get directoryPaths() {
        return configManager_1.configManager.get('directoryPaths');
    },
    set directoryPaths(value) {
        configManager_1.configManager.set('directoryPaths', value);
    },
    // 播放器路径
    get playerPath() {
        return configManager_1.configManager.get('playerPath');
    },
    set playerPath(value) {
        configManager_1.configManager.set('playerPath', value);
    },
    // 布局列数
    get layoutColumns() {
        return configManager_1.configManager.get('layoutColumns');
    },
    set layoutColumns(value) {
        configManager_1.configManager.set('layoutColumns', value);
    },
    // 数据文件路径 (这些现在是动态获取的)
    dataFiles: {
        get output() { return 'folders.txt'; }, // 占位，之后在 dataManager 中动态获取
        get favorites() { return 'favorites.json'; },
        get likes() { return 'likes.json'; },
        get dislikes() { return 'dislikes.json'; },
        get openCounts() { return 'openCounts.json'; },
        localMetadataFile: '.movie_data.json'
    },
    // 分页配置
    get pagination() {
        return configManager_1.configManager.get('pagination');
    },
    // 文件类型
    get fileTypes() {
        return configManager_1.configManager.get('fileTypes');
    },
    // 固定收藏夹
    get fixedCollections() {
        return configManager_1.configManager.get('fixedCollections');
    },
    set fixedCollections(value) {
        configManager_1.configManager.set('fixedCollections', value);
    },
    // 默认收藏夹名称
    get defaultCollection() {
        return configManager_1.configManager.get('defaultCollection');
    },
    // 暴露初始化和保存方法
    async init() {
        await configManager_1.configManager.init();
    },
    save() {
        return configManager_1.configManager.save();
    }
};


/***/ },

/***/ "./src/renderer/js/configManager.ts"
/*!******************************************!*\
  !*** ./src/renderer/js/configManager.ts ***!
  \******************************************/
(__unused_webpack_module, exports) {


// renderer/js/configManager.ts
Object.defineProperty(exports, "__esModule", ({ value: true }));
exports.configManager = void 0;
const DEFAULT_CONFIG = {
    directoryPaths: [],
    playerPath: '',
    layoutColumns: 1,
    pagination: {
        foldersPerPage: 10
    },
    fixedCollections: [
        { name: '无码', icon: '○', class: 'category-uncensored', text: '无' },
        { name: 'AI去码', icon: '◐', class: 'category-ai-decensored', text: '半' },
        { name: '有码', icon: '●', class: 'category-censored', text: '有' },
        { name: 'd.待删', icon: '🗑️', class: 'category-delete', text: '删' }
    ],
    defaultCollection: '默认收藏夹',
    fileTypes: {
        videos: ['.mp4', '.avi', '.mkv', '.wmv', '.mov', '.flv'],
        images: ['.jpg', '.jpeg', '.png', '.gif', '.webp']
    }
};
class ConfigManager {
    config = { ...DEFAULT_CONFIG };
    configFilePath = '';
    constructor() {
        // 构造函数中无法执行异步 load，所以提供 init 方法
    }
    async init() {
        const userDataPath = await window.electronAPI.getUserDataPath();
        this.configFilePath = `${userDataPath}/local-movie-browser/user-config.json`.replace(/\/+/g, '/');
        await this.load();
    }
    async load() {
        try {
            if (await window.electronAPI.fs.exists(this.configFilePath)) {
                const data = await window.electronAPI.fs.readFile(this.configFilePath);
                const userConfig = JSON.parse(data);
                this.config = { ...DEFAULT_CONFIG, ...userConfig };
                // 兼容性处理：如果缺少待删分类，自动补全
                const hasDelete = this.config.fixedCollections.some(c => c.name === 'd.待删');
                if (!hasDelete) {
                    this.config.fixedCollections.push({ name: 'd.待删', icon: '🗑️', class: 'category-delete', text: '删' });
                    await this.save();
                }
            }
        }
        catch (e) {
            console.error('加载配置失败:', e);
        }
    }
    async save() {
        try {
            const content = JSON.stringify(this.config, null, 2);
            await window.electronAPI.fs.writeFile(this.configFilePath, content);
            return true;
        }
        catch (e) {
            console.error('保存配置失败:', e);
            return false;
        }
    }
    get(key) {
        return this.config[key];
    }
    async set(key, value) {
        this.config[key] = value;
        await this.save();
    }
    // 获取数据文件路径
    async getDataFilePath(filename) {
        const userDataPath = await window.electronAPI.getUserDataPath();
        return `${userDataPath}/local-movie-browser/${filename}`.replace(/\/+/g, '/');
    }
}
exports.configManager = new ConfigManager();


/***/ },

/***/ "./src/renderer/js/dataManager.ts"
/*!****************************************!*\
  !*** ./src/renderer/js/dataManager.ts ***!
  \****************************************/
(__unused_webpack_module, exports, __webpack_require__) {


Object.defineProperty(exports, "__esModule", ({ value: true }));
exports.dataManager = exports.interest = exports.openCounts = exports.favorites = exports.dislikes = exports.likes = exports.DataStore = void 0;
exports.indexAllFolders = indexAllFolders;
exports.initAllData = initAllData;
// renderer/js/dataManager.ts
const configManager_1 = __webpack_require__(/*! ./configManager */ "./src/renderer/js/configManager.ts");
class DataStore {
    fileName;
    data = {};
    filePath = '';
    constructor(fileName) {
        this.fileName = fileName;
    }
    async init() {
        this.filePath = await configManager_1.configManager.getDataFilePath(this.fileName);
        await this.load();
    }
    async load() {
        try {
            if (await window.electronAPI.fs.exists(this.filePath)) {
                const content = await window.electronAPI.fs.readFile(this.filePath);
                this.data = JSON.parse(content);
            }
        }
        catch (e) {
            console.error(`加载 ${this.fileName} 失败:`, e);
            this.data = {};
        }
    }
    async save() {
        try {
            await window.electronAPI.fs.writeFile(this.filePath, JSON.stringify(this.data, null, 2));
            return true;
        }
        catch (e) {
            console.error(`保存 ${this.fileName} 失败:`, e);
            return false;
        }
    }
    get(key) {
        return this.data[key];
    }
    async set(key, value) {
        this.data[key] = value;
        await this.save();
    }
    getAll() {
        return this.data;
    }
}
exports.DataStore = DataStore;
// 具体的数据管理类
exports.likes = new class extends DataStore {
    constructor() { super('likes.json'); }
    getCount(folder) { return this.get(folder) || 0; }
    increment(folder) { this.set(folder, this.getCount(folder) + 1); }
};
exports.dislikes = new class extends DataStore {
    constructor() { super('dislikes.json'); }
    getCount(folder) { return this.get(folder) || 0; }
    increment(folder) { this.set(folder, this.getCount(folder) + 1); }
};
exports.favorites = new class extends DataStore {
    constructor() { super('favorites.json'); }
    isFavorite(folder) { return !!this.get(folder); }
    getCollections(folder) { return this.get(folder) || []; }
    async add(folder, collection) {
        const collections = this.getCollections(folder);
        if (!collections.includes(collection)) {
            collections.push(collection);
            await this.set(folder, collections);
        }
    }
    async remove(folder, collection) {
        let collections = this.getCollections(folder);
        collections = collections.filter(c => c !== collection);
        if (collections.length === 0) {
            const data = this.getAll();
            delete data[folder];
            await this.save();
        }
        else {
            await this.set(folder, collections);
        }
    }
    getAllCollections() {
        const data = this.getAll();
        const counts = {};
        for (const folder in data) {
            for (const col of data[folder]) {
                counts[col] = (counts[col] || 0) + 1;
            }
        }
        return Object.entries(counts)
            .map(([name, count]) => ({ name, count }))
            .sort((a, b) => b.count - a.count);
    }
};
exports.openCounts = new class extends DataStore {
    constructor() { super('openCounts.json'); }
    getCount(folder) { return this.get(folder)?.count || 0; }
    getLastOpenTime(folder) { return this.get(folder)?.lastOpen || 0; }
    async increment(folder) {
        const data = this.get(folder) || { count: 0 };
        data.count++;
        data.lastOpen = Date.now();
        await this.set(folder, data);
    }
};
exports.interest = new class extends DataStore {
    constructor() { super('interest.json'); }
    getInterest(folder) { return this.get(folder) || 'all'; }
    async toggleInterest(folder, type) {
        const current = this.getInterest(folder);
        if (current === type) {
            const data = this.getAll();
            delete data[folder];
            await this.save();
        }
        else {
            await this.set(folder, type);
        }
    }
};
// 搜索缓存与索引
let folderIndex = {};
function indexAllFolders(folders) {
    folderIndex = {};
    folders.forEach(f => {
        const name = f.split('/').pop()?.toLowerCase() || '';
        folderIndex[f] = name;
    });
}
async function initAllData() {
    await exports.likes.init();
    await exports.dislikes.init();
    await exports.favorites.init();
    await exports.openCounts.init();
    await exports.interest.init();
}
exports.dataManager = {
    likes: exports.likes,
    dislikes: exports.dislikes,
    favorites: exports.favorites,
    openCounts: exports.openCounts,
    interest: exports.interest,
    initAllData,
    indexAllFolders,
    get folderIndex() { return folderIndex; }
};


/***/ },

/***/ "./src/renderer/js/fileSystem.ts"
/*!***************************************!*\
  !*** ./src/renderer/js/fileSystem.ts ***!
  \***************************************/
(__unused_webpack_module, exports, __webpack_require__) {


Object.defineProperty(exports, "__esModule", ({ value: true }));
exports.getFolders = getFolders;
exports.getFoldersFromMultiplePaths = getFoldersFromMultiplePaths;
exports.saveFoldersToFile = saveFoldersToFile;
exports.getFilesInFolder = getFilesInFolder;
exports.getShortcutsInFolder = getShortcutsInFolder;
exports.getShortcutTarget = getShortcutTarget;
exports.getFolderSize = getFolderSize;
exports.formatFileSize = formatFileSize;
exports.getFolderCreationTime = getFolderCreationTime;
exports.openFolder = openFolder;
exports.openVideo = openVideo;
exports.truncateText = truncateText;
// renderer/js/fileSystem.ts
const config_1 = __webpack_require__(/*! ./config */ "./src/renderer/js/config.ts");
const electronAPI = window.electronAPI;
// 递归获取指定目录下的所有文件夹
async function getFolders(dir) {
    let results = [];
    try {
        const list = await electronAPI.fs.readdir(dir);
        for (const file of list) {
            const filePath = `${dir}/${file}`.replace(/\/+/g, '/'); // 简单 Path 处理
            const stat = await electronAPI.fs.stat(filePath);
            if (stat && stat.isDirectory) {
                results.push(filePath);
                const subFolders = await getFolders(filePath);
                results = results.concat(subFolders);
            }
        }
    }
    catch (error) {
        console.error('读取文件夹失败:', error);
    }
    return results;
}
// 从多个目录路径获取所有文件夹
async function getFoldersFromMultiplePaths(directoryPaths) {
    let allFolders = [];
    for (const dirPath of directoryPaths) {
        try {
            if (await electronAPI.fs.exists(dirPath)) {
                allFolders.push(dirPath);
                const folders = await getFolders(dirPath);
                allFolders = allFolders.concat(folders);
                console.log(`从 ${dirPath} 扫描到 ${folders.length + 1} 个文件夹`);
            }
        }
        catch (error) {
            console.error(`扫描路径 ${dirPath} 失败:`, error);
        }
    }
    return allFolders;
}
// 将文件夹列表保存至应用数据目录
async function saveFoldersToFile(folders) {
    try {
        const folderList = folders.join('\n');
        await electronAPI.fs.writeFile(config_1.config.dataFiles.output, folderList);
        console.log(`文件夹列表已保存至: ${config_1.config.dataFiles.output}`);
    }
    catch (error) {
        console.error('保存文件夹列表失败:', error);
    }
}
// 获取当前文件夹中的文件（图片和视频）
async function getFilesInFolder(folder) {
    const files = { videos: [], images: [] };
    try {
        const list = await electronAPI.fs.readdir(folder);
        for (const file of list) {
            const filePath = `${folder}/${file}`.replace(/\/+/g, '/');
            const ext = `.${file.split('.').pop()?.toLowerCase() || ''}`;
            if (config_1.config.fileTypes.videos.includes(ext)) {
                files.videos.push(filePath);
            }
            else if (config_1.config.fileTypes.images.includes(ext)) {
                files.images.push(filePath);
            }
        }
    }
    catch (error) {
        console.error('读取文件夹文件失败:', error);
    }
    return files;
}
// 获取文件夹中的快捷方式 (暂时不做深度解析)
async function getShortcutsInFolder(folder) {
    const shortcuts = [];
    try {
        const list = await electronAPI.fs.readdir(folder);
        for (const file of list) {
            const ext = `.${file.split('.').pop()?.toLowerCase() || ''}`;
            if (ext === '.lnk') {
                shortcuts.push({
                    name: file.replace('.lnk', ''),
                    path: `${folder}/${file}`.replace(/\/+/g, '/')
                });
            }
        }
    }
    catch (error) {
        console.error('读取快捷方式失败:', error);
    }
    return shortcuts;
}
// 读取Windows快捷方式的目标路径
async function getShortcutTarget(shortcutPath) {
    const psCommand = `$shell = New-Object -ComObject WScript.Shell; $shortcut = $shell.CreateShortcut("${shortcutPath.replace(/\//g, '\\\\')}"); $shortcut.TargetPath`;
    const result = await electronAPI.exec(`powershell -Command "${psCommand}"`);
    if (result.error) {
        console.error('读取快捷方式目标失败:', result.error);
        return null;
    }
    return result.stdout.trim() || null;
}
// 递归计算文件夹大小
async function getFolderSize(folderPath) {
    let totalSize = 0;
    try {
        const items = await electronAPI.fs.readdir(folderPath);
        for (const item of items) {
            const itemPath = `${folderPath}/${item}`.replace(/\/+/g, '/');
            try {
                const stat = await electronAPI.fs.stat(itemPath);
                if (stat.isDirectory) {
                    totalSize += await getFolderSize(itemPath);
                }
                else {
                    totalSize += stat.size;
                }
            }
            catch (error) {
                // 忽略
            }
        }
    }
    catch (error) {
        // console.error(`无法读取文件夹: ${folderPath}`, error);
    }
    return totalSize;
}
// 格式化文件大小
function formatFileSize(bytes) {
    const mb = bytes / (1024 * 1024);
    if (mb >= 1024) {
        const gb = mb / 1024;
        return `${gb.toFixed(1)}G`;
    }
    else {
        return `${Math.round(mb)}M`;
    }
}
// 获取文件夹创建时间
async function getFolderCreationTime(folderPath) {
    try {
        const stats = await electronAPI.fs.stat(folderPath);
        const date = new Date(stats.birthtime || stats.ctime);
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }
    catch (error) {
        console.error('获取文件夹创建时间失败:', error);
        return '';
    }
}
// 打开文件夹
function openFolder(folder) {
    electronAPI.shell.openPath(folder);
}
// 打开视频文件
function openVideo(videoPath) {
    if (config_1.config.playerPath) {
        electronAPI.exec(`"${config_1.config.playerPath}" "${videoPath}"`);
    }
    else {
        electronAPI.shell.openPath(videoPath);
    }
}
// 截断文本
function truncateText(text, maxLength = 100) {
    if (!text)
        return '';
    if (text.length <= maxLength)
        return text;
    return text.substring(0, maxLength) + '...';
}


/***/ },

/***/ "./src/renderer/js/ui/components.ts"
/*!******************************************!*\
  !*** ./src/renderer/js/ui/components.ts ***!
  \******************************************/
(__unused_webpack_module, exports, __webpack_require__) {


Object.defineProperty(exports, "__esModule", ({ value: true }));
exports.uiComponents = exports.UIComponents = void 0;
const dataManager_1 = __webpack_require__(/*! ../dataManager */ "./src/renderer/js/dataManager.ts");
const favoriteDialog_1 = __webpack_require__(/*! ./favoriteDialog */ "./src/renderer/js/ui/favoriteDialog.ts");
class UIComponents {
    searchKeyword = '';
    viewMode = 'grid';
    sortMode = 'shuffle';
    likeSortMode = 'likes';
    interestFilter = 'all';
    selectedCollection = null;
    isSidebarMini = false;
    paginationDiv = null;
    searchBar = null;
    constructor() { }
    initSearchBar(onSearch) {
        if (this.searchBar)
            return;
        const topBar = document.getElementById('topBar');
        if (!topBar)
            return;
        const menuBtn = document.createElement('button');
        menuBtn.className = 'menu-btn';
        menuBtn.innerHTML = '☰';
        menuBtn.onclick = () => window.electronAPI.showAppMenu();
        topBar.appendChild(menuBtn);
        this.searchBar = document.createElement('div');
        this.searchBar.className = 'search-wrapper';
        const input = document.createElement('input');
        input.type = 'text';
        input.placeholder = '探索文件夹...';
        input.className = 'search-input';
        input.oninput = (e) => {
            this.searchKeyword = e.target.value;
            onSearch(this.searchKeyword);
        };
        this.searchBar.appendChild(input);
        const clearBtn = document.createElement('button');
        clearBtn.innerText = '清空';
        clearBtn.className = 'action-btn';
        clearBtn.onclick = () => {
            input.value = '';
            this.searchKeyword = '';
            onSearch('');
        };
        topBar.appendChild(this.searchBar);
        topBar.appendChild(clearBtn);
    }
    initPagination(onSortChange, onPageChange) {
        const sidebar = document.getElementById('sidebar');
        if (!sidebar)
            return;
        sidebar.innerHTML = '';
        const toggleBtn = document.createElement('button');
        toggleBtn.className = 'sidebar-toggle';
        toggleBtn.innerHTML = this.isSidebarMini ? '➡️' : '⬅️ 收起';
        toggleBtn.onclick = () => {
            this.isSidebarMini = !this.isSidebarMini;
            document.querySelector('.app-container')?.classList.toggle('sidebar-mini', this.isSidebarMini);
            toggleBtn.innerHTML = this.isSidebarMini ? '➡️' : '⬅️ 收起';
        };
        sidebar.appendChild(toggleBtn);
        const tabs = [
            { id: 'favorites', text: '⭐ 收藏夹', mode: 'favorites', icon: '⭐' },
            { id: 'default', text: '🏠 默认', mode: 'default', icon: '🏠' },
            { id: 'likes', text: '👍 按点赞', mode: 'likes', icon: '👍' },
            { id: 'recent-open', text: '🕒 最近打开', mode: 'recent-open', icon: '🕒' },
            { id: 'shuffle', text: '🔀 随机推荐', mode: 'shuffle', icon: '🔀' }
        ];
        tabs.forEach(tab => {
            const btn = document.createElement('button');
            btn.className = `nav-item ${this.sortMode === tab.mode ? 'active' : ''}`;
            btn.id = `sort-tab-${tab.id}`;
            btn.innerHTML = `<i>${tab.icon}</i> <span>${tab.text.substring(2)}</span>`;
            btn.onclick = () => {
                this.sortMode = tab.mode;
                this.updateSortTab();
                onSortChange();
            };
            sidebar.appendChild(btn);
        });
        const settingsBtn = document.createElement('button');
        settingsBtn.className = 'nav-item settings-nav-btn';
        settingsBtn.innerHTML = `<i>⚙️</i> <span>软件设置</span>`;
        settingsBtn.onclick = () => this.showSettingsModal();
        sidebar.appendChild(settingsBtn);
        this.paginationDiv = document.createElement('div');
        this.paginationDiv.className = 'pagination-sidebar';
        sidebar.appendChild(this.paginationDiv);
    }
    updateSortTab() {
        const tabs = ['favorites', 'default', 'likes', 'recent-open', 'shuffle'];
        tabs.forEach(t => {
            const el = document.getElementById(`sort-tab-${t}`);
            el?.classList.toggle('active', this.sortMode === t);
        });
    }
    updatePagination(currentPage, totalPages, onPageChange) {
        if (!this.paginationDiv)
            return;
        this.paginationDiv.innerHTML = '';
        if (totalPages <= 1)
            return;
        const prev = document.createElement('button');
        prev.innerText = '‹';
        prev.className = 'pagination-btn';
        prev.disabled = currentPage === 0;
        prev.onclick = () => onPageChange(currentPage - 1);
        this.paginationDiv.appendChild(prev);
        const current = document.createElement('span');
        current.innerText = `${currentPage + 1} / ${totalPages}`;
        current.style.color = 'var(--text-secondary)';
        this.paginationDiv.appendChild(current);
        const next = document.createElement('button');
        next.innerText = '›';
        next.className = 'pagination-btn';
        next.disabled = currentPage >= totalPages - 1;
        next.onclick = () => onPageChange(currentPage + 1);
        this.paginationDiv.appendChild(next);
    }
    handleFavoriteClick(folder, btn) {
        favoriteDialog_1.favoriteDialog.show(folder, () => {
            const isFav = dataManager_1.dataManager.favorites.isFavorite(folder);
            btn.classList.toggle('active', isFav);
        });
    }
    showSettingsModal() {
        // 实现设置窗口逻辑
        alert('设置功能正在恢复中...');
    }
}
exports.UIComponents = UIComponents;
exports.uiComponents = new UIComponents();


/***/ },

/***/ "./src/renderer/js/ui/favoriteDialog.ts"
/*!**********************************************!*\
  !*** ./src/renderer/js/ui/favoriteDialog.ts ***!
  \**********************************************/
(__unused_webpack_module, exports, __webpack_require__) {


Object.defineProperty(exports, "__esModule", ({ value: true }));
exports.favoriteDialog = exports.FavoriteDialog = void 0;
// renderer/js/ui/favoriteDialog.ts
const dataManager_1 = __webpack_require__(/*! ../dataManager */ "./src/renderer/js/dataManager.ts");
function getColorForCollection(name) {
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
        hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    const h = Math.abs(hash) % 360;
    // 使用鲜艳亮丽的颜色方案匹配截图
    return `hsl(${h}, 100%, 45%)`;
}
class FavoriteDialog {
    currentFolder = '';
    dialog = null;
    onUpdate = null;
    show(folder, onUpdate) {
        this.currentFolder = folder;
        this.onUpdate = onUpdate;
        this.createDialog();
    }
    get currentCollections() {
        return dataManager_1.dataManager.favorites.getCollections(this.currentFolder);
    }
    get allCollections() {
        return dataManager_1.dataManager.favorites.getAllCollections();
    }
    async toggleCollection(collectionName) {
        const collections = this.currentCollections;
        if (collections.includes(collectionName)) {
            await dataManager_1.dataManager.favorites.remove(this.currentFolder, collectionName);
        }
        else {
            await dataManager_1.dataManager.favorites.add(this.currentFolder, collectionName);
        }
        this.renderCollections();
        if (this.onUpdate)
            this.onUpdate();
        const refreshEvent = new CustomEvent('favorites-updated');
        window.dispatchEvent(refreshEvent);
    }
    async createDialog() {
        if (this.dialog)
            document.body.removeChild(this.dialog);
        this.dialog = document.createElement('div');
        this.dialog.className = 'favorite-dialog fade-in';
        const content = document.createElement('div');
        content.className = 'favorite-dialog-content glass';
        content.style.width = '80vw';
        content.style.maxWidth = '1000px';
        content.style.maxHeight = '90vh';
        content.style.overflowY = 'auto';
        content.style.padding = '30px 40px';
        content.style.display = 'flex';
        content.style.flexDirection = 'column';
        const folderName = this.currentFolder.split('/').pop() || '';
        content.innerHTML = `
            <h3 style="text-align: center; margin-bottom: 15px; font-size: 1.4rem; font-weight: 600;">收藏管理</h3>
            <p class="favorite-folder-name" style="text-align: center; color: var(--text-muted); font-size: 0.9rem; margin-bottom: 30px;">${folderName}</p>
            
            <div class="fixed-collections-section" style="margin-bottom: 25px;">
                <p class="favorite-label" style="font-weight: 600; font-size: 14px; margin-bottom: 12px; border-left: 3px solid var(--accent-emerald); padding-left: 8px;">快速收藏：</p>
                <div class="fixed-collections-list" id="fixed-collections-list" style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;"></div>
            </div>
            
            <div id="current-collections-container" style="margin-bottom: 25px;"></div>
            
            <div id="other-collections-container" style="margin-bottom: 25px;"></div>
            
            <div class="favorite-new-collection" style="margin-top: auto; display: flex; gap: 10px; width: 100%; border-top: 1px solid rgba(255,255,255,0.05); padding-top: 20px;">
                <input type="text" id="new-collection-name" placeholder="输入新收藏夹名称" class="favorite-new-input" style="flex: 1; padding: 12px 16px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.1); background: rgba(0,0,0,0.3); color: white; outline: none;">
                <button id="add-new-collection" class="favorite-create-btn" style="padding: 12px 24px; border-radius: 8px; background: var(--accent-emerald); color: #000; border: none; font-weight: bold; cursor: pointer;">创建并收藏</button>
            </div>
        `;
        this.dialog.appendChild(content);
        document.body.appendChild(this.dialog);
        this.renderCollections();
        // 绑定事件
        this.dialog.addEventListener('click', (e) => {
            if (e.target === this.dialog)
                this.close();
        });
        content.querySelector('#add-new-collection')?.addEventListener('click', () => this.createNewCollection());
        const input = content.querySelector('#new-collection-name');
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter')
                this.createNewCollection();
        });
        // 渲染完再聚焦，避免页面跳动
        requestAnimationFrame(() => input.focus());
    }
    renderCollections() {
        if (!this.dialog)
            return;
        const fixedCollectionsList = this.dialog.querySelector('#fixed-collections-list');
        const currentContainer = this.dialog.querySelector('#current-collections-container');
        const otherContainer = this.dialog.querySelector('#other-collections-container');
        if (fixedCollectionsList)
            fixedCollectionsList.innerHTML = '';
        if (currentContainer)
            currentContainer.innerHTML = '';
        if (otherContainer)
            otherContainer.innerHTML = '';
        const currentTags = this.currentCollections;
        const allTags = this.allCollections;
        // 1. 快速收藏
        const fixedCollections = [
            { name: '无码', icon: '○' },
            { name: 'AI去码', icon: '◐' },
            { name: '有码', icon: '●' },
            { name: 'd.待删', icon: '🗑' }
        ];
        fixedCollections.forEach(fixed => {
            const fixedBtn = document.createElement('button');
            const isActive = currentTags.includes(fixed.name);
            fixedBtn.className = 'fixed-collection-btn';
            fixedBtn.style.padding = '12px';
            fixedBtn.style.textAlign = 'left';
            fixedBtn.style.borderRadius = '6px';
            fixedBtn.style.border = '1px solid rgba(255,255,255,0.1)';
            fixedBtn.style.background = isActive ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.2)';
            fixedBtn.style.color = isActive ? 'white' : 'var(--text-secondary)';
            fixedBtn.style.cursor = 'pointer';
            fixedBtn.style.display = 'flex';
            fixedBtn.style.alignItems = 'center';
            fixedBtn.style.gap = '8px';
            fixedBtn.innerHTML = `<span>${fixed.icon}</span> <span>${fixed.name}</span>`;
            fixedBtn.onclick = () => this.toggleCollection(fixed.name);
            fixedCollectionsList?.appendChild(fixedBtn);
        });
        const fixedCollectionNames = fixedCollections.map(f => f.name);
        const otherCurrentTags = currentTags.filter(c => !fixedCollectionNames.includes(c));
        // 2. 已收藏到
        if (otherCurrentTags.length > 0 && currentContainer) {
            const currentLabel = document.createElement('p');
            currentLabel.innerText = '已收藏到：';
            currentLabel.className = 'favorite-label';
            currentLabel.style.fontWeight = '600';
            currentLabel.style.fontSize = '14px';
            currentLabel.style.marginBottom = '12px';
            currentLabel.style.borderLeft = '3px solid var(--accent-emerald)';
            currentLabel.style.paddingLeft = '8px';
            currentContainer.appendChild(currentLabel);
            const collectionsList = document.createElement('div');
            collectionsList.style.display = 'flex';
            collectionsList.style.flexWrap = 'wrap';
            collectionsList.style.gap = '10px';
            otherCurrentTags.forEach(collection => {
                const collectionItem = document.createElement('div');
                collectionItem.style.background = 'rgba(255,255,255,0.1)';
                collectionItem.style.padding = '6px 14px';
                collectionItem.style.borderRadius = '6px';
                collectionItem.style.display = 'flex';
                collectionItem.style.alignItems = 'center';
                collectionItem.style.gap = '8px';
                collectionItem.style.fontSize = '0.9rem';
                // Fetch count if possible
                const tagData = allTags.find(t => t.name === collection);
                const count = tagData ? tagData.count : 0;
                collectionItem.innerHTML = `<span>${collection} (${count})</span>`;
                const removeBtn = document.createElement('button');
                removeBtn.innerText = '×';
                removeBtn.style.background = 'transparent';
                removeBtn.style.border = 'none';
                removeBtn.style.color = 'var(--text-muted)';
                removeBtn.style.cursor = 'pointer';
                removeBtn.style.padding = '0';
                removeBtn.style.fontSize = '1.1rem';
                removeBtn.onclick = () => this.toggleCollection(collection);
                collectionItem.appendChild(removeBtn);
                collectionsList.appendChild(collectionItem);
            });
            currentContainer.appendChild(collectionsList);
        }
        // 3. 添加到收藏夹
        const notAddedTags = allTags.filter(c => !fixedCollectionNames.includes(c.name) && !currentTags.includes(c.name));
        if (notAddedTags.length > 0 && otherContainer) {
            const addLabel = document.createElement('p');
            addLabel.innerText = '添加到收藏夹：';
            addLabel.className = 'favorite-label';
            addLabel.style.fontWeight = '600';
            addLabel.style.fontSize = '14px';
            addLabel.style.marginBottom = '12px';
            addLabel.style.borderLeft = '3px solid var(--accent-emerald)';
            addLabel.style.paddingLeft = '8px';
            otherContainer.appendChild(addLabel);
            const addCollectionsList = document.createElement('div');
            addCollectionsList.style.display = 'flex';
            addCollectionsList.style.flexWrap = 'wrap';
            addCollectionsList.style.gap = '10px';
            notAddedTags.forEach(tagData => {
                const bgColor = getColorForCollection(tagData.name);
                const collectionBtn = document.createElement('button');
                collectionBtn.style.background = bgColor;
                collectionBtn.style.color = 'white';
                collectionBtn.style.border = 'none';
                collectionBtn.style.padding = '8px 16px';
                collectionBtn.style.borderRadius = '6px';
                collectionBtn.style.cursor = 'pointer';
                collectionBtn.style.fontSize = '0.9rem';
                collectionBtn.style.display = 'flex';
                collectionBtn.style.alignItems = 'center';
                collectionBtn.style.fontWeight = '500';
                collectionBtn.innerText = `${tagData.name} (${tagData.count})`;
                collectionBtn.onclick = () => this.toggleCollection(tagData.name);
                // Add hover effect
                collectionBtn.onmouseover = () => { collectionBtn.style.filter = 'brightness(1.2)'; };
                collectionBtn.onmouseout = () => { collectionBtn.style.filter = 'brightness(1)'; };
                addCollectionsList.appendChild(collectionBtn);
            });
            otherContainer.appendChild(addCollectionsList);
        }
    }
    async createNewCollection() {
        const input = this.dialog?.querySelector('#new-collection-name');
        const name = input.value.trim();
        if (name) {
            await dataManager_1.dataManager.favorites.add(this.currentFolder, name);
            input.value = '';
            this.renderCollections();
            if (this.onUpdate)
                this.onUpdate();
            const refreshEvent = new CustomEvent('favorites-updated');
            window.dispatchEvent(refreshEvent);
        }
    }
    close() {
        if (this.dialog) {
            document.body.removeChild(this.dialog);
            this.dialog = null;
        }
    }
}
exports.FavoriteDialog = FavoriteDialog;
exports.favoriteDialog = new FavoriteDialog();


/***/ },

/***/ "./src/renderer/js/ui/imageViewer.ts"
/*!*******************************************!*\
  !*** ./src/renderer/js/ui/imageViewer.ts ***!
  \*******************************************/
(__unused_webpack_module, exports) {


// renderer/js/ui/imageViewer.ts
Object.defineProperty(exports, "__esModule", ({ value: true }));
exports.imageViewer = exports.ImageViewer = void 0;
class ImageViewer {
    currentImages = [];
    currentIndex = 0;
    modal = null;
    constructor() { }
    openImage(images, index) {
        this.currentImages = images;
        this.currentIndex = index;
        this.createModal();
    }
    createModal() {
        if (this.modal) {
            document.body.removeChild(this.modal);
        }
        this.modal = document.createElement('div');
        this.modal.className = 'image-modal';
        this.modal.onclick = (e) => {
            if (e.target === this.modal)
                this.closeImageModal();
        };
        const img = document.createElement('img');
        img.className = 'modal-image';
        img.src = `file:///${this.currentImages[this.currentIndex].replace(/\\/g, '/')}`;
        this.modal.appendChild(img);
        // 关闭按钮
        const closeBtn = document.createElement('button');
        closeBtn.className = 'modal-close-btn';
        closeBtn.innerHTML = '×';
        closeBtn.onclick = () => this.closeImageModal();
        this.modal.appendChild(closeBtn);
        // 导航按钮
        if (this.currentImages.length > 1) {
            const prevBtn = document.createElement('button');
            prevBtn.className = 'modal-nav-btn prev';
            prevBtn.innerHTML = '‹';
            prevBtn.onclick = (e) => {
                e.stopPropagation();
                this.navigate(-1);
            };
            this.modal.appendChild(prevBtn);
            const nextBtn = document.createElement('button');
            nextBtn.className = 'modal-nav-btn next';
            nextBtn.innerHTML = '›';
            nextBtn.onclick = (e) => {
                e.stopPropagation();
                this.navigate(1);
            };
            this.modal.appendChild(nextBtn);
        }
        document.body.appendChild(this.modal);
        document.body.style.overflow = 'hidden';
    }
    navigate(direction) {
        this.currentIndex = (this.currentIndex + direction + this.currentImages.length) % this.currentImages.length;
        const img = this.modal?.querySelector('.modal-image');
        if (img) {
            img.src = `file:///${this.currentImages[this.currentIndex].replace(/\\/g, '/')}`;
        }
    }
    closeImageModal() {
        if (this.modal) {
            document.body.removeChild(this.modal);
            this.modal = null;
            document.body.style.overflow = '';
        }
    }
}
exports.ImageViewer = ImageViewer;
exports.imageViewer = new ImageViewer();


/***/ }

/******/ 	});
/************************************************************************/
/******/ 	// The module cache
/******/ 	var __webpack_module_cache__ = {};
/******/ 	
/******/ 	// The require function
/******/ 	function __webpack_require__(moduleId) {
/******/ 		// Check if module is in cache
/******/ 		var cachedModule = __webpack_module_cache__[moduleId];
/******/ 		if (cachedModule !== undefined) {
/******/ 			return cachedModule.exports;
/******/ 		}
/******/ 		// Create a new module (and put it into the cache)
/******/ 		var module = __webpack_module_cache__[moduleId] = {
/******/ 			// no module.id needed
/******/ 			// no module.loaded needed
/******/ 			exports: {}
/******/ 		};
/******/ 	
/******/ 		// Execute the module function
/******/ 		if (!(moduleId in __webpack_modules__)) {
/******/ 			delete __webpack_module_cache__[moduleId];
/******/ 			var e = new Error("Cannot find module '" + moduleId + "'");
/******/ 			e.code = 'MODULE_NOT_FOUND';
/******/ 			throw e;
/******/ 		}
/******/ 		__webpack_modules__[moduleId].call(module.exports, module, module.exports, __webpack_require__);
/******/ 	
/******/ 		// Return the exports of the module
/******/ 		return module.exports;
/******/ 	}
/******/ 	
/************************************************************************/
/******/ 	
/******/ 	// startup
/******/ 	// Load entry module and return exports
/******/ 	// This entry module is referenced by other modules so it can't be inlined
/******/ 	var __webpack_exports__ = __webpack_require__("./src/renderer/index.ts");
/******/ 	
/******/ })()
;
//# sourceMappingURL=renderer.bundle.js.map