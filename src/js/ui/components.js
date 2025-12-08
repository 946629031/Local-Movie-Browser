const path = require('path');
const { clipboard } = require('electron');
const config = require('../config');
const dataManager = require('../dataManager');
const fileSystem = require('../fileSystem');
const search = require('../search');
const favoriteDialog = require('./favoriteDialog');
const shortcutTooltip = require('./shortcutTooltip');
const imageViewer = require('./imageViewer');

// UI组件管理
class UIComponents {
    constructor() {
        this.searchBar = null;
        this.paginationDiv = null;
        this.sortMode = 'likes';
        this.likeSortMode = 'likes';
        this.searchKeyword = '';
        this.filteredFolders = [];
        this.selectedCollection = null; // 当前选中的收藏夹
    }

    // 初始化搜索栏
    initSearchBar(onSearch) {
        if (this.searchBar) return;
        
        this.searchBar = document.createElement('div');
        this.searchBar.className = 'search-bar';
        
        const searchInput = document.createElement('input');
        searchInput.type = 'text';
        searchInput.placeholder = '搜索文件夹...';
        searchInput.className = 'search-input';
        searchInput.id = 'searchInput';
        
        let searchTimeout;
        searchInput.addEventListener('input', (e) => {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                this.searchKeyword = e.target.value;
                if (onSearch) onSearch(this.searchKeyword);
            }, 300);
        });
        
        const pasteButton = document.createElement('button');
        pasteButton.innerHTML = '📋 粘贴';
        pasteButton.className = 'search-paste-btn';
        pasteButton.onclick = () => {
            try {
                // 使用 Electron 的 clipboard API
                const text = clipboard.readText();
                if (text) {
                    searchInput.value = text;
                    this.searchKeyword = text;
                    if (onSearch) onSearch(text);
                }
            } catch (err) {
                console.error('粘贴失败:', err);
                // 备用方案：尝试使用 Web API
                if (navigator.clipboard && navigator.clipboard.readText) {
                    navigator.clipboard.readText().then(text => {
                        if (text) {
                            searchInput.value = text;
                            this.searchKeyword = text;
                            if (onSearch) onSearch(text);
                        }
                    }).catch(err => {
                        console.error('Web 剪贴板 API 失败:', err);
                    });
                }
            }
        };
        
        const clearButton = document.createElement('button');
        clearButton.innerText = '清空';
        clearButton.className = 'search-clear-btn';
        clearButton.onclick = () => {
            searchInput.value = '';
            this.searchKeyword = '';
            this.filteredFolders = [];
            if (onSearch) onSearch('');
        };
        
        this.searchBar.appendChild(searchInput);
        this.searchBar.appendChild(pasteButton);
        this.searchBar.appendChild(clearButton);
        document.body.insertBefore(this.searchBar, document.body.firstChild);
    }

    // 初始化分页和排序
    initPagination(onSortChange, onPageChange) {
        if (this.paginationDiv) return;

        // 创建排序切换tab，添加到顶部容器中
        const sortTabDiv = document.createElement('div');
        sortTabDiv.className = 'sort-tab';
        
        // 收藏夹tab（最上面）
        const favoritesTab = document.createElement('button');
        favoritesTab.id = 'sort-tab-favorites';
        favoritesTab.innerText = '收藏夹';
        favoritesTab.className = 'sort-tab-btn';
        favoritesTab.onclick = () => {
            this.sortMode = 'favorites';
            this.selectedCollection = null;
            this.updateSortTab();
            if (onSortChange) onSortChange();
        };
        sortTabDiv.appendChild(favoritesTab);
        
        const defaultTab = document.createElement('button');
        defaultTab.id = 'sort-tab-default';
        defaultTab.innerText = '默认';
        defaultTab.className = 'sort-tab-btn';
        defaultTab.onclick = () => {
            this.sortMode = 'default';
            this.selectedCollection = null;
            this.updateSortTab();
            if (onSortChange) onSortChange();
        };
        sortTabDiv.appendChild(defaultTab);
        
        const likesTab = document.createElement('button');
        likesTab.id = 'sort-tab-likes';
        likesTab.innerText = '按点赞';
        likesTab.className = 'sort-tab-btn active';
        likesTab.onclick = () => {
            this.sortMode = 'likes';
            this.selectedCollection = null;
            this.updateSortTab();
            if (onSortChange) onSortChange();
        };
        sortTabDiv.appendChild(likesTab);
        
        const recentOpenTab = document.createElement('button');
        recentOpenTab.id = 'sort-tab-recent-open';
        recentOpenTab.innerText = '最近打开';
        recentOpenTab.className = 'sort-tab-btn';
        recentOpenTab.onclick = () => {
            this.sortMode = 'recent-open';
            this.selectedCollection = null;
            this.updateSortTab();
            if (onSortChange) onSortChange();
        };
        sortTabDiv.appendChild(recentOpenTab);
        
        // 将排序 tab 添加到 body，固定在左侧
        document.body.appendChild(sortTabDiv);
        
        // 创建点赞排序子选项
        const likeSortSubTabDiv = document.createElement('div');
        likeSortSubTabDiv.id = 'like-sort-sub-tab';
        likeSortSubTabDiv.className = 'like-sort-sub-tab';
        
        const likesSortBtn = document.createElement('button');
        likesSortBtn.id = 'like-sort-likes';
        likesSortBtn.innerText = '点赞';
        likesSortBtn.className = 'like-sort-sub-btn active';
        likesSortBtn.onclick = () => {
            this.likeSortMode = 'likes';
            this.updateLikeSortTab();
            if (onSortChange) onSortChange();
        };
        likeSortSubTabDiv.appendChild(likesSortBtn);
        
        const dislikesSortBtn = document.createElement('button');
        dislikesSortBtn.id = 'like-sort-dislikes';
        dislikesSortBtn.innerText = '点踩';
        dislikesSortBtn.className = 'like-sort-sub-btn';
        dislikesSortBtn.onclick = () => {
            this.likeSortMode = 'dislikes';
            this.updateLikeSortTab();
            if (onSortChange) onSortChange();
        };
        likeSortSubTabDiv.appendChild(dislikesSortBtn);
        
        // 将子排序 tab 添加到 body，固定在左侧
        document.body.appendChild(likeSortSubTabDiv);

        this.paginationDiv = document.createElement('div');
        this.paginationDiv.className = 'pagination';
        document.body.appendChild(this.paginationDiv);
    }

    // 更新排序tab状态
    updateSortTab() {
        const favoritesTab = document.getElementById('sort-tab-favorites');
        const defaultTab = document.getElementById('sort-tab-default');
        const likesTab = document.getElementById('sort-tab-likes');
        const recentOpenTab = document.getElementById('sort-tab-recent-open');
        const likeSortSubTab = document.getElementById('like-sort-sub-tab');
        
        if (favoritesTab && defaultTab && likesTab && recentOpenTab) {
            // 重置所有tab
            favoritesTab.classList.remove('active');
            defaultTab.classList.remove('active');
            likesTab.classList.remove('active');
            recentOpenTab.classList.remove('active');
            
            if (this.sortMode === 'favorites') {
                favoritesTab.classList.add('active');
                if (likeSortSubTab) {
                    likeSortSubTab.style.display = 'none';
                    likeSortSubTab.classList.remove('flex');
                }
            } else if (this.sortMode === 'default') {
                defaultTab.classList.add('active');
                if (likeSortSubTab) {
                    likeSortSubTab.style.display = 'none';
                    likeSortSubTab.classList.remove('flex');
                }
            } else if (this.sortMode === 'recent-open') {
                recentOpenTab.classList.add('active');
                if (likeSortSubTab) {
                    likeSortSubTab.style.display = 'none';
                    likeSortSubTab.classList.remove('flex');
                }
            } else {
                likesTab.classList.add('active');
                if (likeSortSubTab) {
                    likeSortSubTab.style.display = 'flex';
                    likeSortSubTab.classList.add('flex');
                }
            }
        }
    }

    // 更新点赞排序子tab状态
    updateLikeSortTab() {
        const likesSortBtn = document.getElementById('like-sort-likes');
        const dislikesSortBtn = document.getElementById('like-sort-dislikes');
        
        if (likesSortBtn && dislikesSortBtn) {
            if (this.likeSortMode === 'likes') {
                likesSortBtn.classList.add('active');
                dislikesSortBtn.classList.remove('active');
            } else {
                likesSortBtn.classList.remove('active');
                dislikesSortBtn.classList.add('active');
            }
        }
    }

    // 更新分页按钮
    updatePagination(currentPage, totalPages, onPageChange, onCollectionChange) {
        if (!this.paginationDiv) return;

        this.paginationDiv.innerHTML = '';

        // 如果是收藏夹模式，显示收藏夹列表
        if (this.sortMode === 'favorites') {
            const dataManager = require('../dataManager');
            const allCollections = dataManager.favorites.getAllCollections();
            
            if (allCollections.length === 0) {
                const emptyMsg = document.createElement('div');
                emptyMsg.innerText = '暂无收藏夹';
                emptyMsg.style.padding = '10px';
                emptyMsg.style.textAlign = 'center';
                emptyMsg.style.color = '#999';
                this.paginationDiv.appendChild(emptyMsg);
                return;
            }
            
            // 按收藏数量从多到少排序
            const collectionsWithCount = allCollections.map(collection => ({
                name: collection,
                count: dataManager.favorites.getCollectionCount(collection)
            })).sort((a, b) => b.count - a.count);
            
            collectionsWithCount.forEach(({ name: collection, count }) => {
                const collectionBtn = document.createElement('button');
                collectionBtn.className = 'pagination-btn';
                
                // 创建按钮内容
                const btnText = document.createElement('span');
                btnText.innerText = collection;
                collectionBtn.appendChild(btnText);
                
                // 添加收藏数量
                const countSpan = document.createElement('span');
                countSpan.className = 'pagination-collection-count';
                countSpan.innerText = ` (${count})`;
                collectionBtn.appendChild(countSpan);
                
                if (this.selectedCollection === collection) {
                    collectionBtn.classList.add('active');
                }
                collectionBtn.onclick = () => {
                    if (onCollectionChange) {
                        this.selectedCollection = collection;
                        onCollectionChange(collection);
                    }
                };
                this.paginationDiv.appendChild(collectionBtn);
            });
            return;
        }

        // 普通分页模式
        const prevButton = document.createElement('button');
        prevButton.innerText = '上一页';
        prevButton.className = 'pagination-btn';
        prevButton.disabled = currentPage === 0;
        prevButton.onclick = () => {
            if (currentPage > 0 && onPageChange) {
                onPageChange(currentPage - 1);
            }
        };
        this.paginationDiv.appendChild(prevButton);

        for (let i = 0; i < totalPages; i++) {
            const pageButton = document.createElement('button');
            pageButton.innerText = i + 1;
            pageButton.className = 'pagination-btn';
            if (i === currentPage) {
                pageButton.classList.add('active');
            }
            pageButton.onclick = () => {
                if (onPageChange) onPageChange(i);
            };
            this.paginationDiv.appendChild(pageButton);
        }

        const nextButton = document.createElement('button');
        nextButton.innerText = '下一页';
        nextButton.className = 'pagination-btn';
        nextButton.disabled = (currentPage + 1) >= totalPages;
        nextButton.onclick = () => {
            if ((currentPage + 1) < totalPages && onPageChange) {
                onPageChange(currentPage + 1);
            }
        };
        this.paginationDiv.appendChild(nextButton);
    }

    // 搜索文件夹
    searchFolders(allFolders, keyword) {
        if (!keyword || keyword.trim() === '') {
            this.filteredFolders = [];
            return [];
        }
        this.filteredFolders = search.searchFolders(allFolders, keyword);
        return this.filteredFolders;
    }

    // 处理收藏按钮点击
    handleFavoriteClick(folderPath, buttonElement) {
        const isFav = dataManager.favorites.isFavorite(folderPath);
        
        if (!isFav) {
            dataManager.favorites.add(folderPath, config.defaultCollection);
            buttonElement.innerHTML = '⭐';
            buttonElement.className = 'favorite-btn favorited';
            buttonElement.title = '已收藏';
        } else {
            favoriteDialog.showFavoriteDialog(folderPath, () => {
                this.updateFavoriteButton(folderPath);
            });
        }
    }

    // 更新收藏按钮状态
    updateFavoriteButton(folderPath) {
        const favoriteButton = document.querySelector(`.favorite-btn[data-folder-path="${CSS.escape(folderPath)}"]`);
        if (favoriteButton) {
            const isFav = dataManager.favorites.isFavorite(folderPath);
            favoriteButton.innerHTML = isFav ? '⭐' : '☆';
            favoriteButton.className = isFav ? 'favorite-btn favorited' : 'favorite-btn';
            favoriteButton.title = isFav ? '已收藏' : '收藏';
        }
    }
}

module.exports = new UIComponents();

