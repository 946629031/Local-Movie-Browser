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
        this.sortMode = 'shuffle';
        this.likeSortMode = 'likes';
        this.searchKeyword = '';
        this.filteredFolders = [];
        this.selectedCollection = null; // 当前选中的收藏夹
        this.viewMode = 'grid'; // 新增：'grid' 或 'list'
        this.isSidebarMini = false; // 侧边栏是否处于迷你模式
    }

    // 初始化搜索栏
    initSearchBar(onSearch) {
        if (this.searchBar) return;
        
        const topBar = document.getElementById('topBar');
        if (!topBar) return;

        this.searchBar = document.createElement('div');
        this.searchBar.className = 'search-wrapper';
        
        const searchInput = document.createElement('input');
        searchInput.type = 'text';
        searchInput.placeholder = '探索文件夹...';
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
        
        const buttonGroup = document.createElement('div');
        buttonGroup.style.display = 'flex';
        buttonGroup.style.gap = '8px';
        buttonGroup.style.marginLeft = '12px';

        const pasteButton = document.createElement('button');
        pasteButton.innerHTML = '📋 粘贴';
        pasteButton.className = 'action-btn';
        pasteButton.onclick = () => {
            try {
                const text = clipboard.readText();
                if (text) {
                    searchInput.value = text;
                    this.searchKeyword = text;
                    if (onSearch) onSearch(text);
                }
            } catch (err) {
                console.error('粘贴失败:', err);
            }
        };
        
        const clearButton = document.createElement('button');
        clearButton.innerText = '清空';
        clearButton.className = 'action-btn';
        clearButton.onclick = () => {
            searchInput.value = '';
            this.searchKeyword = '';
            this.filteredFolders = [];
            if (onSearch) onSearch('');
        };
        
        this.searchBar.appendChild(searchInput);
        topBar.appendChild(this.searchBar);
        buttonGroup.appendChild(pasteButton);
        buttonGroup.appendChild(clearButton);
        topBar.appendChild(buttonGroup);
    }

    // 初始化分页和排序
    initPagination(onSortChange, onPageChange) {
        const sidebar = document.getElementById('sidebar');
        if (!sidebar) return;

        sidebar.innerHTML = ''; // 清空

        // 侧边栏展开/收起切换按钮
        const toggleBtn = document.createElement('button');
        toggleBtn.className = 'sidebar-toggle';
        toggleBtn.innerHTML = this.isSidebarMini ? '➡️' : '⬅️ 收起';
        toggleBtn.title = '切换侧边栏状态';
        toggleBtn.onclick = () => {
            this.isSidebarMini = !this.isSidebarMini;
            document.querySelector('.app-container').classList.toggle('sidebar-mini', this.isSidebarMini);
            toggleBtn.innerHTML = this.isSidebarMini ? '➡️' : '⬅️ 收起';
        };
        sidebar.appendChild(toggleBtn);

        const tabs = [
            { id: 'favorites', text: '⭐ 收藏夹', mode: 'favorites', icon: '⭐' },
            { id: 'default', text: '🏠 默认', mode: 'default', icon: '🏠' },
            { id: 'likes', text: '👍 按点赞', mode: 'likes', icon: '👍' },
            { id: 'recent-open', text: '🕒 最近打开', mode: 'recent-open', icon: '🕒' },
            { id: 'long-time-unopened', text: '🏚️ 很久没看', mode: 'long-time-unopened', icon: '🏚️' },
            { id: 'shuffle', text: '🔀 随机推荐', mode: 'shuffle', icon: '🔀' }
        ];

        tabs.forEach(tab => {
            const btn = document.createElement('button');
            btn.id = `sort-tab-${tab.id}`;
            btn.className = `nav-item ${this.sortMode === tab.mode ? 'active' : ''}`;
            btn.innerHTML = `<i>${tab.icon}</i> <span>${tab.text.substring(2)}</span>`;
            btn.onclick = () => {
                this.sortMode = tab.mode;
                this.selectedCollection = null;
                this.updateSortTab();
                if (onSortChange) onSortChange();
            };
            sidebar.appendChild(btn);
        });

        // 视图切换器
        const toggleContainer = document.createElement('div');
        toggleContainer.className = 'view-toggle-container';
        toggleContainer.innerHTML = `
            <div class="view-toggle-label">布局视图</div>
            <div class="toggle-group">
                <button id="view-grid" class="toggle-btn ${this.viewMode === 'grid' ? 'active' : ''}">网格</button>
                <button id="view-list" class="toggle-btn ${this.viewMode === 'list' ? 'active' : ''}">列表</button>
            </div>
        `;
        sidebar.appendChild(toggleContainer);

        toggleContainer.querySelector('#view-grid').onclick = () => {
            this.viewMode = 'grid';
            this.updateViewToggle();
            if (onSortChange) onSortChange();
        };
        toggleContainer.querySelector('#view-list').onclick = () => {
            this.viewMode = 'list';
            this.updateViewToggle();
            if (onSortChange) onSortChange();
        };

        // 兴趣排序子菜单 (默认隐藏)
        const interestSubTab = document.createElement('div');
        interestSubTab.id = 'interest-sort-sub-tab';
        interestSubTab.className = 'interest-sort-sub-tab';
        interestSubTab.innerHTML = `
            <div class="view-toggle-label">兴趣偏好</div>
            <div class="toggle-group">
                <button id="interest-all" class="toggle-btn active">全部</button>
                <button id="interest-only" class="toggle-btn">感兴趣</button>
                <button id="interest-not" class="toggle-btn">没兴趣</button>
                <button id="interest-noimg" class="toggle-btn">没图片</button>
            </div>
        `;
        sidebar.appendChild(interestSubTab);

        this.interestFilter = 'all'; // 'all', 'interested', 'not-interested'
        
        interestSubTab.querySelector('#interest-all').onclick = () => {
            this.interestFilter = 'all';
            this.updateInterestTab();
            if (onSortChange) onSortChange();
        };
        interestSubTab.querySelector('#interest-only').onclick = () => {
            this.interestFilter = 'interested';
            this.updateInterestTab();
            if (onSortChange) onSortChange();
        };
        interestSubTab.querySelector('#interest-not').onclick = () => {
            this.interestFilter = 'not-interested';
            this.updateInterestTab();
            if (onSortChange) onSortChange();
        };
        interestSubTab.querySelector('#interest-noimg').onclick = () => {
            this.interestFilter = 'no-image';
            this.updateInterestTab();
            if (onSortChange) onSortChange();
        };
        
        // 分页容器移动到侧边栏底部
        this.paginationDiv = document.createElement('div');
        this.paginationDiv.className = 'pagination-sidebar';
        this.paginationDiv.style.marginTop = 'auto';
        this.paginationDiv.style.paddingTop = '20px';
        sidebar.appendChild(this.paginationDiv);
    }

    // 更新排序tab状态
    updateSortTab() {
        const tabsMap = {
            'favorites': document.getElementById('sort-tab-favorites'),
            'default': document.getElementById('sort-tab-default'),
            'likes': document.getElementById('sort-tab-likes'),
            'recent-open': document.getElementById('sort-tab-recent-open'),
            'long-time-unopened': document.getElementById('sort-tab-long-time-unopened'),
            'shuffle': document.getElementById('sort-tab-shuffle')
        };
        const likeSortSubTab = document.getElementById('like-sort-sub-tab');
        const interestSubTab = document.getElementById('interest-sort-sub-tab');

        // 重置所有tab
        Object.values(tabsMap).forEach(tab => tab && tab.classList.remove('active'));
        
        // 激活当前tab
        const activeTab = tabsMap[this.sortMode];
        if (activeTab) activeTab.classList.add('active');

        // 这里的逻辑：除了 随机模式 之外，都可以显示兴趣筛选 (或者根据需求定)
        if (interestSubTab) {
            if (this.sortMode !== 'shuffle' && this.sortMode !== 'favorites') {
                interestSubTab.style.display = 'flex';
                interestSubTab.classList.add('flex');
            } else {
                interestSubTab.style.display = 'none';
                interestSubTab.classList.remove('flex');
            }
        }

        // 处理点赞排序子菜单显示
        if (likeSortSubTab) {
            if (this.sortMode === 'likes') {
                likeSortSubTab.style.display = 'flex';
                likeSortSubTab.classList.add('flex');
            } else {
                likeSortSubTab.style.display = 'none';
                likeSortSubTab.classList.remove('flex');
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

    // 更新兴趣筛选状态
    updateInterestTab() {
        const subTab = document.getElementById('interest-sort-sub-tab');
        if (!subTab) return;
        
        const btnAll = subTab.querySelector('#interest-all');
        const btnOnly = subTab.querySelector('#interest-only');
        const btnNot = subTab.querySelector('#interest-not');
        const btnNoImg = subTab.querySelector('#interest-noimg');
        
        btnAll.classList.toggle('active', this.interestFilter === 'all');
        btnOnly.classList.toggle('active', this.interestFilter === 'interested');
        btnNot.classList.toggle('active', this.interestFilter === 'not-interested');
        if (btnNoImg) btnNoImg.classList.toggle('active', this.interestFilter === 'no-image');
    }

    // 更新视图切换按钮状态
    updateViewToggle() {
        const gridBtn = document.getElementById('view-grid');
        const listBtn = document.getElementById('view-list');
        if (gridBtn && listBtn) {
            gridBtn.classList.toggle('active', this.viewMode === 'grid');
            listBtn.classList.toggle('active', this.viewMode === 'list');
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
            pageButton.className = 'pagination-btn pagination-btn-number';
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

