const path = require('path');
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
        this.searchBar.appendChild(clearButton);
        document.body.insertBefore(this.searchBar, document.body.firstChild);
    }

    // 初始化分页和排序
    initPagination(onSortChange, onPageChange) {
        if (this.paginationDiv) return;

        // 创建排序切换tab
        const sortTabDiv = document.createElement('div');
        sortTabDiv.className = 'sort-tab';
        
        const defaultTab = document.createElement('button');
        defaultTab.id = 'sort-tab-default';
        defaultTab.innerText = '默认';
        defaultTab.className = 'sort-tab-btn';
        defaultTab.onclick = () => {
            this.sortMode = 'default';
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
            this.updateSortTab();
            if (onSortChange) onSortChange();
        };
        sortTabDiv.appendChild(likesTab);
        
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
        
        document.body.appendChild(likeSortSubTabDiv);

        this.paginationDiv = document.createElement('div');
        this.paginationDiv.className = 'pagination';
        document.body.appendChild(this.paginationDiv);
    }

    // 更新排序tab状态
    updateSortTab() {
        const defaultTab = document.getElementById('sort-tab-default');
        const likesTab = document.getElementById('sort-tab-likes');
        const likeSortSubTab = document.getElementById('like-sort-sub-tab');
        
        if (defaultTab && likesTab) {
            if (this.sortMode === 'default') {
                defaultTab.classList.add('active');
                likesTab.classList.remove('active');
                if (likeSortSubTab) {
                    likeSortSubTab.style.display = 'none';
                }
            } else {
                defaultTab.classList.remove('active');
                likesTab.classList.add('active');
                if (likeSortSubTab) {
                    likeSortSubTab.style.display = 'flex';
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
    updatePagination(currentPage, totalPages, onPageChange) {
        if (!this.paginationDiv) return;

        this.paginationDiv.innerHTML = '';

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

