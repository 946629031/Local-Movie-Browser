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

// 初始化样式
styles.initStyles();

// 初始化数据
dataManager.initAllData();

// 更新点赞按钮
function updateLikeButton(folderPath) {
    const likeButton = document.querySelector(`.like-btn[data-folder-path="${CSS.escape(folderPath)}"]`);
    if (likeButton) {
        const likeCount = dataManager.likes.getCount(folderPath);
        likeButton.innerHTML = `👍 ${likeCount}`;
    }
}

// 更新点踩按钮
function updateDislikeButton(folderPath) {
    const dislikeButton = document.querySelector(`.dislike-btn[data-folder-path="${CSS.escape(folderPath)}"]`);
    if (dislikeButton) {
        const dislikeCount = dataManager.dislikes.getCount(folderPath);
        dislikeButton.innerHTML = `<span class="dislike-icon">👎</span> ${dislikeCount}`;
    }
}

// 时间格式化
function formatDateTime(timestamp) {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    const pad = (n) => String(n).padStart(2, '0');
    const y = date.getFullYear();
    const m = pad(date.getMonth() + 1);
    const d = pad(date.getDate());
    const hh = pad(date.getHours());
    const mm = pad(date.getMinutes());
    return `${y}-${m}-${d} ${hh}:${mm}`;
}

// 更新打开按钮
function updateOpenButton(folderPath) {
    const openButton = document.querySelector(`.open-btn[data-folder-path="${CSS.escape(folderPath)}"]`);
    if (openButton) {
        const openCount = dataManager.openCounts.getCount(folderPath);
        const lastOpenTime = dataManager.openCounts.getLastOpenTime(folderPath);
        const openCountSpan = openButton.querySelector('.open-count');
        if (openCountSpan) {
            openCountSpan.innerText = openCount;
        } else {
            openButton.innerHTML = `打开 <span class="open-count">${openCount}</span>`;
        }

        // 仅在“最近打开”模式显示最近打开时间
        if (uiComponents.sortMode === 'recent-open') {
            let lastOpenSpan = openButton.querySelector('.last-open-time');
            if (!lastOpenSpan) {
                lastOpenSpan = document.createElement('span');
                lastOpenSpan.className = 'last-open-time';
                openButton.appendChild(lastOpenSpan);
            }
            lastOpenSpan.innerText = lastOpenTime ? formatDateTime(lastOpenTime) : '';
        } else {
            // 如果不是该模式，移除显示
            const lastOpenSpan = openButton.querySelector('.last-open-time');
            if (lastOpenSpan) {
                lastOpenSpan.remove();
            }
        }
    }
}

// 点赞文件夹
function likeFolder(folderPath, event) {
    if (event) {
        event.stopPropagation();
    }
    dataManager.likes.increment(folderPath);
    updateLikeButton(folderPath);
}

// 点踩文件夹
function dislikeFolder(folderPath, event) {
    if (event) {
        event.stopPropagation();
    }
    dataManager.dislikes.increment(folderPath);
    updateDislikeButton(folderPath);
}

// 创建文件夹项
function createFolderItem(folder) {
    const folderDiv = document.createElement('div');
    folderDiv.className = 'folder';
    
    const folderName = path.basename(folder);
    const folderTitle = document.createElement('h3');
    folderTitle.innerText = folderName;

    // 创建时间
    const creationTime = fileSystem.getFolderCreationTime(folder);
    const timeSpan = document.createElement('span');
    timeSpan.className = 'folder-time';
    timeSpan.innerText = creationTime;
    
    // 文件夹大小
    const folderSize = fileSystem.getFolderSize(folder);
    const formattedSize = fileSystem.formatFileSize(folderSize);
    const sizeSpan = document.createElement('span');
    sizeSpan.className = 'folder-size';
    sizeSpan.innerText = formattedSize;

    // 打开按钮
    const openCount = dataManager.openCounts.getCount(folder);
    const lastOpenTime = dataManager.openCounts.getLastOpenTime(folder);
    const openButton = document.createElement('button');
    openButton.innerHTML = `打开 <span class="open-count">${openCount}</span>`;
    openButton.className = 'open-btn';
    openButton.setAttribute('data-folder-path', folder);
    openButton.onclick = () => {
        dataManager.openCounts.increment(folder);
        updateOpenButton(folder);
        fileSystem.openFolder(folder);
    };
    if (uiComponents.sortMode === 'recent-open') {
        const lastOpenSpan = document.createElement('span');
        lastOpenSpan.className = 'last-open-time';
        lastOpenSpan.innerText = lastOpenTime ? formatDateTime(lastOpenTime) : '';
        openButton.appendChild(lastOpenSpan);
    }
    
    // 快捷方式按钮
    const shortcuts = fileSystem.getShortcutsInFolder(folder);
    let shortcutButton = null;
    if (shortcuts.length > 0) {
        const shortcut = shortcuts[0];
        const name = fileSystem.truncateText(shortcut.name, 100);
        shortcutButton = document.createElement('button');
        shortcutButton.innerHTML = '🔗';
        shortcutButton.className = 'shortcut-btn';
        shortcutButton.title = '快捷方式';
        shortcutButton.setAttribute('data-shortcut-name', name);
        
        fileSystem.getShortcutTarget(shortcut.path).then(target => {
            const targetPath = target ? fileSystem.truncateText(target, 100) : '无法读取目标路径';
            shortcutButton.setAttribute('data-shortcut-target', targetPath);
            shortcutTooltip.createShortcutTooltip(shortcutButton, name, targetPath);
        }).catch(() => {
            const targetPath = '无法读取目标路径';
            shortcutButton.setAttribute('data-shortcut-target', targetPath);
            shortcutTooltip.createShortcutTooltip(shortcutButton, name, targetPath);
        });
    }
    
    // 点赞按钮
    const likeButton = document.createElement('button');
    const likeCount = dataManager.likes.getCount(folder);
    likeButton.innerHTML = `👍 ${likeCount}`;
    likeButton.className = 'like-btn';
    likeButton.title = '点赞';
    likeButton.setAttribute('data-folder-path', folder);
    likeButton.onclick = (e) => {
        likeFolder(folder, e);
    };
    
    // 点踩按钮
    const dislikeButton = document.createElement('button');
    const dislikeCount = dataManager.dislikes.getCount(folder);
    dislikeButton.innerHTML = `<span class="dislike-icon">👎</span> ${dislikeCount}`;
    dislikeButton.className = 'dislike-btn';
    dislikeButton.title = '点踩';
    dislikeButton.setAttribute('data-folder-path', folder);
    dislikeButton.onclick = (e) => {
        dislikeFolder(folder, e);
    };
    
    // 收藏按钮
    const favoriteButton = document.createElement('button');
    const isFav = dataManager.favorites.isFavorite(folder);
    favoriteButton.innerHTML = isFav ? '⭐' : '☆';
    favoriteButton.className = isFav ? 'favorite-btn favorited' : 'favorite-btn';
    favoriteButton.title = isFav ? '已收藏' : '收藏';
    favoriteButton.setAttribute('data-folder-path', folder);
    favoriteButton.onclick = (e) => {
        e.stopPropagation();
        uiComponents.handleFavoriteClick(folder, favoriteButton);
    };
    
    // 分类图标
    const collections = dataManager.favorites.getCollections(folder);
    let categoryIcon = null;
    config.fixedCollections.forEach(fixed => {
        if (collections.includes(fixed.name)) {
            categoryIcon = document.createElement('span');
            categoryIcon.className = `category-icon ${fixed.class}`;
            categoryIcon.innerHTML = `<span class="category-icon-symbol">${fixed.icon}</span><span class="category-icon-text">${fixed.text}</span>`;
            categoryIcon.title = fixed.name;
            categoryIcon.style.cursor = 'pointer';
            categoryIcon.onclick = (e) => {
                e.stopPropagation();
                favoriteDialog.showFavoriteDialog(folder, () => {
                    uiComponents.updateFavoriteButton(folder);
                    displayContent();
                });
            };
        }
    });
    
    // 标题行
    const titleDiv = document.createElement('div');
    titleDiv.className = 'folder-title';
    titleDiv.appendChild(folderTitle);
    if (shortcutButton) {
        titleDiv.appendChild(shortcutButton);
    }
    if (creationTime) {
        titleDiv.appendChild(timeSpan);
    }
    titleDiv.appendChild(sizeSpan);
    titleDiv.appendChild(openButton);
    titleDiv.appendChild(likeButton);
    titleDiv.appendChild(dislikeButton);
    titleDiv.appendChild(favoriteButton);
    if (categoryIcon) {
        titleDiv.appendChild(categoryIcon);
    }

    folderDiv.appendChild(titleDiv);
    
    // 收藏夹标签
    if (collections.length > 0) {
        const tagsContainer = document.createElement('div');
        tagsContainer.className = 'folder-tags';
        
        collections.forEach(collection => {
            const tag = document.createElement('span');
            tag.className = 'folder-tag';
            tag.innerText = collection;
            tag.onclick = (e) => {
                e.stopPropagation();
                favoriteDialog.showFavoriteDialog(folder, () => {
                    uiComponents.updateFavoriteButton(folder);
                    displayContent();
                });
            };
            tagsContainer.appendChild(tag);
        });
        
        folderDiv.appendChild(tagsContainer);
    }

    // 图片和视频
    const { videos, images } = fileSystem.getFilesInFolder(folder);

    if (images.length > 0) {
        const imagesContainer = document.createElement('div');
        imagesContainer.className = 'images-container';
        
        images.forEach((image, index) => {
            const imgElement = document.createElement('img');
            const imagePath = image.replace(/\\/g, '/');
            imgElement.src = `file:///${imagePath}`;
            imgElement.className = 'image';
            imgElement.onclick = () => imageViewer.openImage(images, index);
            imgElement.onerror = function() {
                this.src = image;
            };
            imagesContainer.appendChild(imgElement);
        });
        
        folderDiv.appendChild(imagesContainer);
    }

    if (videos.length > 0) {
        const videoPathList = document.createElement('div');
        videoPathList.className = 'video-paths';
        videoPathList.innerHTML = `<strong>Videos in ${folderName}:</strong><br>`;
        
        videos.forEach(video => {
            const videoLink = document.createElement('p');
            videoLink.innerHTML = `${video} <button class="open-video-btn" onclick="window.openVideo('${video.replace(/'/g, "\\'")}')">打开</button>`;
            videoPathList.appendChild(videoLink);
        });
        
        folderDiv.appendChild(videoPathList);
    }

    return folderDiv;
}

// 显示内容
function displayContent() {
    const contentDiv = document.getElementById('content');
    
    if (appState.allFolders.length === 0) {
        appState.allFolders = fileSystem.getFoldersFromMultiplePaths(config.directoryPaths);
        fileSystem.saveFoldersToFile(appState.allFolders);
        uiComponents.initSearchBar((keyword) => {
            // 搜索时切换到默认分类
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
        uiComponents.updateSortTab();
        uiComponents.updateLikeSortTab();
    }

    let foldersToUse = (uiComponents.searchKeyword && uiComponents.searchKeyword.trim() !== '') 
        ? uiComponents.searchFolders(appState.allFolders, uiComponents.searchKeyword)
        : appState.allFolders;
    
    // 如果是收藏夹模式，过滤出属于该收藏夹的文件夹
    if (uiComponents.sortMode === 'favorites' && uiComponents.selectedCollection) {
        foldersToUse = foldersToUse.filter(folder => {
            const collections = dataManager.favorites.getCollections(folder);
            return collections.includes(uiComponents.selectedCollection);
        });
    }
    
    // 排序
    if (uiComponents.sortMode === 'favorites' && uiComponents.selectedCollection) {
        // 收藏夹模式：按点赞数从多到少排序
        foldersToUse = [...foldersToUse].sort((a, b) => {
            return dataManager.likes.getCount(b) - dataManager.likes.getCount(a);
        });
    } else if (uiComponents.sortMode === 'likes') {
        if (uiComponents.likeSortMode === 'likes') {
            foldersToUse = [...foldersToUse].sort((a, b) => {
                return dataManager.likes.getCount(b) - dataManager.likes.getCount(a);
            });
        } else if (uiComponents.likeSortMode === 'dislikes') {
            foldersToUse = [...foldersToUse].sort((a, b) => {
                return dataManager.dislikes.getCount(b) - dataManager.dislikes.getCount(a);
            });
        }
    } else if (uiComponents.sortMode === 'recent-open') {
        // 最近打开模式：按最近打开时间从新到旧排序
        foldersToUse = [...foldersToUse].sort((a, b) => {
            const timeA = dataManager.openCounts.getLastOpenTime(a);
            const timeB = dataManager.openCounts.getLastOpenTime(b);
            return timeB - timeA; // 时间戳大的（更新的）排在前面
        });
    }
    
    appState.totalPages = Math.ceil(foldersToUse.length / config.pagination.foldersPerPage);
    
    if (appState.currentPage >= appState.totalPages && appState.totalPages > 0) {
        appState.currentPage = appState.totalPages - 1;
    } else if (appState.totalPages === 0) {
        appState.currentPage = 0;
    }
    
    const foldersToDisplay = foldersToUse.slice(
        appState.currentPage * config.pagination.foldersPerPage,
        (appState.currentPage + 1) * config.pagination.foldersPerPage
    );

    contentDiv.innerHTML = '';

    const folderListDiv = document.createElement('div');
    folderListDiv.className = 'folder-list';

    foldersToDisplay.forEach(folder => {
        folderListDiv.appendChild(createFolderItem(folder));
    });

    contentDiv.appendChild(folderListDiv);

    uiComponents.updatePagination(appState.currentPage, appState.totalPages, (page) => {
        appState.currentPage = page;
        displayContent();
    }, (collection) => {
        appState.currentPage = 0;
        displayContent();
    });
    
    uiComponents.updateSortTab();
    uiComponents.updateLikeSortTab();

    initScrollToNextButton();
    initScrollToTopButton();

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

