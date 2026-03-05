// 主入口文件 - 模块化版本
const path = require('path');
const config = require('./js/config');
const dataManager = require('./js/dataManager');
const fileSystem = require('./js/fileSystem');
const search = require('./js/search');
const uiComponents = require('./js/ui/components');
const favoriteDialog = require('./js/ui/favoriteDialog');
const shortcutTooltip = require('./js/ui/shortcutTooltip');
const imageViewer = require('./js/ui/imageViewer');
const styles = require('./js/styles');

// 应用状态
class AppState {
    constructor() {
        this.currentPage = 0;
        this.totalPages = 0;
        this.allFolders = [];
        this.scrollToNextButton = null;
        this.scrollToTopButton = null;
        this.scrollHandler = null;
    }
}

const appState = new AppState();

// 初始化数据
dataManager.initAllData();

// 更新点赞按钮
function updateLikeButton(folderPath) {
    const likeButton = document.querySelector(`.action-btn.like[data-folder-path="${CSS.escape(folderPath)}"]`);
    if (likeButton) {
        const likeCount = dataManager.likes.getCount(folderPath);
        likeButton.innerHTML = `👍 <span>${likeCount}</span>`;
    }
}

// 更新点踩按钮
function updateDislikeButton(folderPath) {
    const dislikeButton = document.querySelector(`.action-btn.dislike[data-folder-path="${CSS.escape(folderPath)}"]`);
    if (dislikeButton) {
        const dislikeCount = dataManager.dislikes.getCount(folderPath);
        dislikeButton.innerHTML = `👎 <span>${dislikeCount}</span>`;
    }
}

// 时间格式化
function formatDateTime(timestamp) {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

// 更新打开按钮
function updateOpenButton(folderPath) {
    const openButton = document.querySelector(`.open-btn[data-folder-path="${CSS.escape(folderPath)}"]`);
    if (openButton) {
        const openCount = dataManager.openCounts.getCount(folderPath);
        const countSpan = openButton.querySelector('span');
        if (countSpan) countSpan.innerText = openCount;
    }
}

// 点赞文件夹
function likeFolder(folderPath, event) {
    if (event) event.stopPropagation();
    dataManager.likes.increment(folderPath);
    updateLikeButton(folderPath);
}

// 点踩文件夹
function dislikeFolder(folderPath, event) {
    if (event) event.stopPropagation();
    dataManager.dislikes.increment(folderPath);
    updateDislikeButton(folderPath);
}

// 创建文件夹项 (兼容网格与列表)
function createFolderItem(folder) {
    const isList = uiComponents.viewMode === 'list';
    const card = document.createElement('div');
    card.className = isList ? 'folder-card list-view glass' : 'folder-card glass';
    
    const folderName = path.basename(folder);
    const creationTime = fileSystem.getFolderCreationTime(folder);
    const folderSize = fileSystem.getFolderSize(folder);
    const formattedSize = fileSystem.formatFileSize(folderSize);
    const openCount = dataManager.openCounts.getCount(folder);

    // 卡片头部
    const header = document.createElement('div');
    header.className = 'card-header';
    header.innerHTML = `
        <div class="card-title" title="${folderName}">${folderName}</div>
        <div class="card-meta">
            <span class="badge">${formattedSize}</span>
            <span class="badge">${creationTime}</span>
        </div>
    `;
    card.appendChild(header);

    // 图片和视频
    const { videos, images } = fileSystem.getFilesInFolder(folder);
    
    // 图片渲染区域
    if (images.length > 0) {
        const previewContainer = document.createElement('div');
        previewContainer.className = 'image-preview-container';
        
        // 网格模式显示前 12 张，列表模式显示所有
        const imagesToShow = isList ? images : images.slice(0, 12);
        
        imagesToShow.forEach((image, index) => {
            const imgElement = document.createElement('img');
            imgElement.src = `file:///${image.replace(/\\/g, '/')}`;
            imgElement.className = 'preview-thumb';
            imgElement.onclick = () => imageViewer.openImage(images, index);
            previewContainer.appendChild(imgElement);
        });
        card.appendChild(previewContainer);
    }

    // 列表模式下的视频列表改进展示
    if (videos.length > 0) {
        const videoList = document.createElement('div');
        videoList.style.padding = '0 20px 15px';
        videoList.style.fontSize = '0.8rem';
        videoList.style.color = 'var(--text-secondary)';
        videoList.innerHTML = `<div style="margin-bottom:5px; font-weight:600;">🎬 视频 (${videos.length}):</div>`;
        
        const videosToShow = isList ? videos : videos.slice(0, 2);
        videosToShow.forEach(v => {
            const vName = path.basename(v);
            videoList.innerHTML += `<div style="margin-bottom:2px; display:flex; align-items:center; gap:8px;">
                <span style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis; flex:1;" title="${vName}">• ${vName}</span>
                <button class="action-btn" style="padding:2px 8px; font-size:11px;" onclick="window.openVideo('${v.replace(/'/g, "\\'")}')">播放</button>
            </div>`;
        });
        card.appendChild(videoList);
    }

    // 卡片底部操作栏
    const actions = document.createElement('div');
    actions.className = 'card-actions';
    
    // 打开按钮
    const openBtn = document.createElement('button');
    openBtn.className = 'action-btn primary open-btn';
    openBtn.setAttribute('data-folder-path', folder);
    openBtn.innerHTML = `📂 打开 <span>${openCount}</span>`;
    openBtn.onclick = () => {
        dataManager.openCounts.increment(folder);
        updateOpenButton(folder);
        fileSystem.openFolder(folder);
    };

    // 右侧按钮组
    const rightGroup = document.createElement('div');
    rightGroup.style.display = 'flex';
    rightGroup.style.gap = '8px';

    const likeBtn = document.createElement('button');
    likeBtn.className = 'action-btn like';
    likeBtn.setAttribute('data-folder-path', folder);
    likeBtn.innerHTML = `👍 <span>${dataManager.likes.getCount(folder)}</span>`;
    likeBtn.onclick = (e) => likeFolder(folder, e);

    const dislikeBtn = document.createElement('button');
    dislikeBtn.className = 'action-btn dislike';
    dislikeBtn.setAttribute('data-folder-path', folder);
    dislikeBtn.innerHTML = `👎 <span>${dataManager.dislikes.getCount(folder)}</span>`;
    dislikeBtn.onclick = (e) => dislikeFolder(folder, e);

    const isFav = dataManager.favorites.isFavorite(folder);
    const favBtn = document.createElement('button');
    favBtn.className = `action-btn favorite ${isFav ? 'active' : ''}`;
    favBtn.setAttribute('data-folder-path', folder);
    favBtn.innerHTML = isFav ? '⭐' : '☆';
    favBtn.onclick = (e) => {
        e.stopPropagation();
        uiComponents.handleFavoriteClick(folder, favBtn);
    };

    rightGroup.appendChild(likeBtn);
    rightGroup.appendChild(dislikeBtn);
    rightGroup.appendChild(favBtn);

    actions.appendChild(openBtn);
    actions.appendChild(rightGroup);
    card.appendChild(actions);

    return card;
}

// 显示内容
function displayContent() {
    const contentDiv = document.getElementById('content');
    
    if (appState.allFolders.length === 0) {
        appState.allFolders = fileSystem.getFoldersFromMultiplePaths(config.directoryPaths);
        fileSystem.saveFoldersToFile(appState.allFolders);
        uiComponents.initSearchBar((keyword) => {
            if (keyword && keyword.trim() !== '') {
                uiComponents.sortMode = 'default';
                uiComponents.selectedCollection = null;
                uiComponents.updateSortTab();
            }
            appState.currentPage = 0;
            displayContent();
        });
        uiComponents.initPagination(() => {
            appState.currentPage = 0;
            displayContent();
        }, (page) => {
            appState.currentPage = page;
            displayContent();
        });
    }

    let foldersToUse = (uiComponents.searchKeyword && uiComponents.searchKeyword.trim() !== '') 
        ? uiComponents.searchFolders(appState.allFolders, uiComponents.searchKeyword)
        : appState.allFolders;
    
    if (uiComponents.sortMode === 'favorites' && uiComponents.selectedCollection) {
        foldersToUse = foldersToUse.filter(folder => {
            const collections = dataManager.favorites.getCollections(folder);
            return collections.includes(uiComponents.selectedCollection);
        });
    }
    
    if (uiComponents.sortMode === 'favorites' && uiComponents.selectedCollection) {
        foldersToUse = [...foldersToUse].sort((a, b) => dataManager.likes.getCount(b) - dataManager.likes.getCount(a));
    } else if (uiComponents.sortMode === 'likes') {
        if (uiComponents.likeSortMode === 'likes') {
            foldersToUse = [...foldersToUse].sort((a, b) => dataManager.likes.getCount(b) - dataManager.likes.getCount(a));
        } else {
            foldersToUse = [...foldersToUse].sort((a, b) => dataManager.dislikes.getCount(b) - dataManager.dislikes.getCount(a));
        }
    } else if (uiComponents.sortMode === 'recent-open') {
        foldersToUse = [...foldersToUse].sort((a, b) => dataManager.openCounts.getLastOpenTime(b) - dataManager.openCounts.getLastOpenTime(a));
    }
    
    appState.totalPages = Math.ceil(foldersToUse.length / config.pagination.foldersPerPage);
    if (appState.currentPage >= appState.totalPages && appState.totalPages > 0) appState.currentPage = appState.totalPages - 1;
    
    const foldersToDisplay = foldersToUse.slice(
        appState.currentPage * config.pagination.foldersPerPage,
        (appState.currentPage + 1) * config.pagination.foldersPerPage
    );

    contentDiv.innerHTML = '';
    const container = document.createElement('div');
    container.className = uiComponents.viewMode === 'grid' ? 'folder-grid' : 'folder-grid list-view';

    foldersToDisplay.forEach(folder => {
        container.appendChild(createFolderItem(folder));
    });

    contentDiv.appendChild(container);

    uiComponents.updatePagination(appState.currentPage, appState.totalPages, (page) => {
        appState.currentPage = page;
        displayContent();
    }, (collection) => {
        appState.currentPage = 0;
        displayContent();
    });
    
    uiComponents.updateSortTab();
    window.scrollTo(0, 0);
}

// 初始化滚动到底部按钮
function initScrollToNextButton() {
    if (appState.scrollToNextButton && appState.scrollToNextButton.parentNode) {
        appState.scrollToNextButton.parentNode.removeChild(appState.scrollToNextButton);
    }
    
    if (appState.scrollHandler) {
        window.removeEventListener('scroll', appState.scrollHandler);
        appState.scrollHandler = null;
    }
    
    if (appState.currentPage >= appState.totalPages - 1 || appState.totalPages === 0) {
        return;
    }
    
    appState.scrollToNextButton = document.createElement('button');
    appState.scrollToNextButton.className = 'scroll-to-next-btn';
    appState.scrollToNextButton.innerHTML = '点击去下一页';
    appState.scrollToNextButton.onclick = () => {
        if (appState.currentPage < appState.totalPages - 1) {
            appState.currentPage++;
            displayContent();
        }
    };
    
    document.body.appendChild(appState.scrollToNextButton);
    
    let scrollTimeout;
    appState.scrollHandler = function() {
        clearTimeout(scrollTimeout);
        scrollTimeout = setTimeout(() => {
            if (!appState.scrollToNextButton) return;
            
            const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
            const windowHeight = window.innerHeight;
            const documentHeight = document.documentElement.scrollHeight;
            
            const isNearBottom = scrollTop + windowHeight >= documentHeight - 150;
            
            if (isNearBottom && appState.currentPage < appState.totalPages - 1) {
                appState.scrollToNextButton.style.opacity = '1';
                appState.scrollToNextButton.style.pointerEvents = 'auto';
            } else {
                appState.scrollToNextButton.style.opacity = '0';
                appState.scrollToNextButton.style.pointerEvents = 'none';
            }
            
            if (appState.scrollToTopButton) {
                if (scrollTop > 300) {
                    appState.scrollToTopButton.style.opacity = '1';
                    appState.scrollToTopButton.style.pointerEvents = 'auto';
                } else {
                    appState.scrollToTopButton.style.opacity = '0';
                    appState.scrollToTopButton.style.pointerEvents = 'none';
                }
            }
        }, 100);
    };
    
    window.addEventListener('scroll', appState.scrollHandler);
    appState.scrollHandler();
}

// 初始化回到顶部按钮
function initScrollToTopButton() {
    if (appState.scrollToTopButton && appState.scrollToTopButton.parentNode) {
        appState.scrollToTopButton.parentNode.removeChild(appState.scrollToTopButton);
    }
    
    appState.scrollToTopButton = document.createElement('button');
    appState.scrollToTopButton.className = 'scroll-to-top-btn';
    appState.scrollToTopButton.innerHTML = '↑';
    appState.scrollToTopButton.title = '回到顶部';
    appState.scrollToTopButton.onclick = () => {
        window.scrollTo({
            top: 0,
            behavior: 'smooth'
        });
    };
    
    document.body.appendChild(appState.scrollToTopButton);
    
    appState.scrollToTopButton.style.opacity = '0';
    appState.scrollToTopButton.style.pointerEvents = 'none';
}

// 全局函数（供HTML调用）
window.openVideo = fileSystem.openVideo;

// 初始化
displayContent();

