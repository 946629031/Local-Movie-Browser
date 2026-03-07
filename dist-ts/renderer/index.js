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
//# sourceMappingURL=index.js.map