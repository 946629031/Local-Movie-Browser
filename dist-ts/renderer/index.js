"use strict";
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
Object.defineProperty(exports, "__esModule", { value: true });
// renderer/index.ts
const config_1 = require("./js/config");
const dataManager_1 = require("./js/dataManager");
const fileSystem = __importStar(require("./js/fileSystem"));
const components_1 = require("./js/ui/components");
const imageViewer_1 = require("./js/ui/imageViewer");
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
        // 实现 3D 轮播逻辑
        const shuffleWrapper = document.createElement('div');
        shuffleWrapper.className = 'shuffle-container fade-in';
        const carousel = document.createElement('div');
        carousel.className = 'shuffle-carousel';
        // 随机选择 3 个文件夹显示
        const shuffled = [...this.allFolders].sort(() => 0.5 - Math.random()).slice(0, 3);
        for (let i = 0; i < shuffled.length; i++) {
            const folder = shuffled[i];
            const card = document.createElement('div');
            card.className = `shuffle-card ${i === 0 ? 'prev' : i === 1 ? 'active' : 'next'}`;
            const folderName = folder.split('/').pop() || '';
            // 获取首张图片作为封面
            const { images } = await fileSystem.getFilesInFolder(folder);
            const thumbSrc = images.length > 0 ? `file:///${images[0].replace(/\\/g, '/')}` : '';
            card.innerHTML = `
                ${thumbSrc ? `<img src="${thumbSrc}" class="card-thumb">` : '<div class="no-image">No Image</div>'}
                <div class="card-info">
                    <div class="card-title">${folderName}</div>
                </div>
            `;
            carousel.appendChild(card);
        }
        shuffleWrapper.appendChild(carousel);
        container.appendChild(shuffleWrapper);
        // 添加刷新按钮
        const controls = document.createElement('div');
        controls.className = 'shuffle-controls';
        const refreshBtn = document.createElement('button');
        refreshBtn.className = 'shuffle-btn interested';
        refreshBtn.innerHTML = '🔀 换一批';
        refreshBtn.onclick = () => this.render();
        controls.appendChild(refreshBtn);
        shuffleWrapper.appendChild(controls);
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
        const openBtn = document.createElement('button');
        openBtn.className = 'action-btn primary';
        openBtn.innerHTML = `📂 打开 <span class="open-count">${dataManager_1.dataManager.openCounts.getCount(folder)}</span>`;
        openBtn.onclick = () => {
            dataManager_1.dataManager.openCounts.increment(folder);
            fileSystem.openFolder(folder);
            this.render(); // 刷新以更新次数
        };
        const likeBtn = document.createElement('button');
        likeBtn.className = 'action-btn';
        likeBtn.innerHTML = `👍 ${dataManager_1.dataManager.likes.getCount(folder)}`;
        likeBtn.onclick = async () => {
            await dataManager_1.dataManager.likes.increment(folder);
            this.render();
        };
        const dislikeBtn = document.createElement('button');
        dislikeBtn.className = 'action-btn';
        dislikeBtn.innerHTML = `👎 ${dataManager_1.dataManager.dislikes.getCount(folder)}`;
        dislikeBtn.onclick = async () => {
            await dataManager_1.dataManager.dislikes.increment(folder);
            this.render();
        };
        const favBtn = document.createElement('button');
        favBtn.className = `action-btn favorite ${dataManager_1.dataManager.favorites.isFavorite(folder) ? 'active' : ''}`;
        favBtn.innerHTML = '⭐';
        favBtn.onclick = (e) => {
            components_1.uiComponents.handleFavoriteClick(folder, favBtn);
        };
        // 兴趣切换
        const interestBtn = document.createElement('button');
        interestBtn.className = 'action-btn';
        interestBtn.innerHTML = interest === 'interested' ? '🔥' : '🤍';
        interestBtn.onclick = async () => {
            const nextType = interest === 'interested' ? 'all' : 'interested';
            await dataManager_1.dataManager.interest.toggleInterest(folder, nextType);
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
            videoList.style.padding = '10px';
            videos.slice(0, 2).forEach(v => {
                const btn = document.createElement('button');
                btn.className = 'action-btn';
                btn.style.width = '100%';
                btn.style.marginTop = '4px';
                btn.style.justifyContent = 'flex-start';
                btn.innerText = `🎬 ${v.split('/').pop()}`;
                btn.onclick = () => fileSystem.openVideo(v);
                videoList.appendChild(btn);
            });
            card.appendChild(videoList);
        }
    }
}
const app = new AppState();
if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', () => app.init());
}
else {
    app.init();
}
//# sourceMappingURL=index.js.map