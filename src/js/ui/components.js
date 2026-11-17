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

        // 添加应用菜单按钮 (三横线)
        const menuBtn = document.createElement('button');
        menuBtn.className = 'menu-btn';
        menuBtn.innerHTML = '☰';
        menuBtn.title = '打开应用菜单';
        menuBtn.onclick = () => {
            const { ipcRenderer } = require('electron');
            ipcRenderer.send('show-app-menu');
        };
        topBar.appendChild(menuBtn);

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
            { id: 'recent-added', text: '🆕 最新添加', mode: 'recent-added', icon: '🆕' },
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
                // “最新添加”每次点击都重新扫描一次绑定目录
                if (tab.mode === 'recent-added' && typeof window.startRescan === 'function') {
                    window.startRescan();
                }
            };
            sidebar.appendChild(btn);
        });

        // 整理影片入口（批量拆分多视频文件夹）
        const organizeBtn = document.createElement('button');
        organizeBtn.className = 'nav-item organize-nav-btn';
        organizeBtn.style.marginTop = '20px';
        organizeBtn.innerHTML = `<i>🗂</i> <span>整理影片</span>`;
        organizeBtn.onclick = () => {
            const { showOrganizeDialog } = require('./organizeDialog');
            const folders = (typeof window.getAllFolders === 'function')
                ? window.getAllFolders()
                : fileSystem.getFoldersFromMultiplePaths(config.directoryPaths);

            showOrganizeDialog({
                folders,
                onDone: () => {
                    if (typeof window.refreshAfterOrganize === 'function') {
                        window.refreshAfterOrganize();
                    }
                }
            });
        };
        sidebar.appendChild(organizeBtn);

        // 设置按钮 (底部)
        const settingsBtn = document.createElement('button');
        settingsBtn.className = 'nav-item settings-nav-btn';
        settingsBtn.style.marginTop = '20px';
        settingsBtn.innerHTML = `<i>⚙️</i> <span>软件设置</span>`;
        settingsBtn.onclick = () => this.showSettingsModal();
        sidebar.appendChild(settingsBtn);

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
            'recent-added': document.getElementById('sort-tab-recent-added'),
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
            // 如果未收藏，点击直接加入默认收藏夹
            dataManager.favorites.add(folderPath, config.defaultCollection);
            this.updateFavoriteButton(folderPath);
        } else {
            // 如果已收藏，再次点击打开详细对话框（打标签/移动分类）
            favoriteDialog.showFavoriteDialog(folderPath, () => {
                this.updateFavoriteButton(folderPath);
            });
        }
    }

    // 更新收藏按钮状态
    updateFavoriteButton(folderPath) {
        // 在网格中查找并更新按钮
        const buttons = document.querySelectorAll(`.action-btn.favorite[data-folder-path="${CSS.escape(folderPath)}"]`);
        buttons.forEach(btn => {
            const isFav = dataManager.favorites.isFavorite(folderPath);
            btn.innerHTML = '⭐';
            btn.classList.toggle('active', isFav);
            btn.title = isFav ? '已收藏' : '收藏';
        });
    }

    // --- 设置面板相关实现 ---
    
    showSettingsModal() {
        const dialog = document.createElement('div');
        dialog.className = 'favorite-dialog settings-dialog';
        dialog.id = 'settingsModal';
        
        const content = document.createElement('div');
        content.className = 'favorite-dialog-content settings-content';
        content.style.maxWidth = '800px';
        content.style.width = '90vw';

        const header = document.createElement('div');
        header.className = 'dialog-header';
        header.innerHTML = `<h2>⚙️ 软件设置</h2>`;
        content.appendChild(header);

        const body = document.createElement('div');
        body.className = 'dialog-body';
        body.style.padding = '20px';
        body.style.maxHeight = '70vh';
        body.style.overflowY = 'auto';

        // 1. 扫描路径管理
        const pathSection = document.createElement('div');
        pathSection.className = 'settings-section';
        pathSection.innerHTML = `
            <h3>📂 扫描目录管理</h3>
            <p class="settings-hint">应用将递归扫描以下文件夹中的影片和图片。</p>
            <div id="settings-path-list" class="settings-path-list"></div>
            <div style="display:flex; gap:10px; margin-top:10px;">
                <button id="add-path-btn" class="action-btn primary" style="flex:1;">➕ 添加扫描目录</button>
                <button onclick="window.startRescan()" class="action-btn" style="flex:1;">🔄 强制重新扫描</button>
            </div>
        `;
        body.appendChild(pathSection);

        // 2. 显示设置
        const displaySection = document.createElement('div');
        displaySection.className = 'settings-section';
        displaySection.style.marginTop = '30px';
        displaySection.innerHTML = `
            <h3>🖥️ 显示设置</h3>
            <div class="settings-row">
                <label>每页显示文件夹数量:</label>
                <input type="number" id="setting-page-size" value="${config.pagination.foldersPerPage}" min="1" max="100" class="search-input settings-input-number" style="width:100px;">
            </div>
            <div class="settings-row" style="margin-top:10px;">
                <label>网格模式显示列数:</label>
                <select id="setting-layout-cols" class="search-input" style="width:120px; padding: 4px 12px;">
                    <option value="1" ${config.layoutColumns == 1 ? 'selected' : ''}>1 列 (全宽)</option>
                    <option value="2" ${config.layoutColumns == 2 ? 'selected' : ''}>2 列</option>
                    <option value="3" ${config.layoutColumns == 3 ? 'selected' : ''}>3 列 (网格)</option>
                    <option value="4" ${config.layoutColumns == 4 ? 'selected' : ''}>4 列</option>
                </select>
            </div>
            <div class="settings-row" style="margin-top:10px;">
                <label>外部播放器路径:</label>
                <div style="display:flex; flex:1; gap:10px; align-items:center;">
                    <input type="text" id="setting-player-path" value="${config.playerPath || ''}" class="search-input" readonly placeholder="默认系统自带播放器" style="flex:1;">
                    <button id="select-player-btn" class="action-btn" style="padding:4px 12px; font-size:12px;">选择 .exe</button>
                    <button id="clear-player-btn" class="action-btn dislike" style="padding:4px 12px; font-size:12px;">清除</button>
                </div>
            </div>
            <p class="settings-hint" style="margin-top:5px;">留空则使用 Windows 默认关联的播放器打开视频。</p>
        `;
        body.appendChild(displaySection);

        // 3. 分类标签设置
        const categorySection = document.createElement('div');
        categorySection.className = 'settings-section';
        categorySection.style.marginTop = '30px';
        categorySection.innerHTML = `
            <h3>🏷️ 分类标签设置</h3>
            <p class="settings-hint">修改预设的快捷分类名称。</p>
            <div id="settings-category-list" class="settings-category-list"></div>
        `;
        body.appendChild(categorySection);

        content.appendChild(body);

        // 底部按钮
        const footer = document.createElement('div');
        footer.className = 'dialog-footer';
        footer.style.display = 'flex';
        footer.style.justifyContent = 'flex-end';
        footer.style.gap = '12px';
        footer.style.padding = '20px';

        const saveBtn = document.createElement('button');
        saveBtn.className = 'action-btn primary';
        saveBtn.innerText = '确认保存';
        saveBtn.onclick = () => {
            this.saveAllSettings(dialog);
        };

        const cancelBtn = document.createElement('button');
        cancelBtn.className = 'action-btn';
        cancelBtn.innerText = '取消';
        cancelBtn.onclick = () => document.body.removeChild(dialog);

        footer.appendChild(cancelBtn);
        footer.appendChild(saveBtn);
        content.appendChild(footer);

        dialog.appendChild(content);
        document.body.appendChild(dialog);

        // 初始渲染列表
        this.renderSettingsPathList();
        this.renderSettingsCategoryList();

        // 绑定添加路径事件
        document.getElementById('add-path-btn').onclick = async () => {
            const { ipcRenderer } = require('electron');
            const newPath = await ipcRenderer.invoke('select-folder');
            if (newPath) {
                const paths = [...config.directoryPaths];
                if (!paths.includes(newPath)) {
                    paths.push(newPath);
                    config.directoryPaths = paths;
                    this.renderSettingsPathList();
                }
            }
        };

        // 绑定播放器选择事件
        document.getElementById('select-player-btn').onclick = async () => {
            const { ipcRenderer } = require('electron');
            const currentPath = document.getElementById('setting-player-path').value;
            const newPath = await ipcRenderer.invoke('select-file', currentPath);
            if (newPath) {
                document.getElementById('setting-player-path').value = newPath;
            }
        };

        document.getElementById('clear-player-btn').onclick = () => {
            document.getElementById('setting-player-path').value = '';
        };
    }

    renderSettingsPathList() {
        const listContainer = document.getElementById('settings-path-list');
        if (!listContainer) return;
        listContainer.innerHTML = '';
        
        const paths = config.directoryPaths || [];
        if (paths.length === 0) {
            listContainer.innerHTML = '<div style="color:#888; padding:10px;">尚未添加任何扫描目录</div>';
        }

        paths.forEach((p, index) => {
            const item = document.createElement('div');
            item.className = 'settings-path-item';
            item.style.cssText = 'display:flex; align-items:center; gap:10px; padding:8px; background:rgba(255,255,255,0.05); margin-bottom:5px; border-radius:4px;';
            item.innerHTML = `
                <span style="flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${p}">${p}</span>
                <button class="action-btn" style="padding:2px 8px; font-size:12px;">修改</button>
                <button class="action-btn dislike" style="padding:2px 8px; font-size:12px;">删除</button>
            `;
            
            // 修改
            item.querySelectorAll('button')[0].onclick = async () => {
                const { ipcRenderer } = require('electron');
                const newPath = await ipcRenderer.invoke('select-folder', p);
                if (newPath && newPath !== p) {
                    const paths = [...config.directoryPaths];
                    paths[index] = newPath;
                    config.directoryPaths = paths;
                    this.renderSettingsPathList();
                }
            };
            
            // 删除
            item.querySelectorAll('button')[1].onclick = () => {
                const paths = [...config.directoryPaths];
                paths.splice(index, 1);
                config.directoryPaths = paths;
                this.renderSettingsPathList();
            };
            
            listContainer.appendChild(item);
        });
    }

    renderSettingsCategoryList() {
        const listContainer = document.getElementById('settings-category-list');
        if (!listContainer) return;
        listContainer.innerHTML = '';

        config.fixedCollections.forEach((cat, index) => {
            const row = document.createElement('div');
            row.className = 'settings-row';
            row.style.marginBottom = '10px';
            row.innerHTML = `
                <span>${cat.icon} 分类名:</span>
                <input type="text" value="${cat.name}" class="search-input cat-input" data-index="${index}" style="width:150px; margin-left:10px;">
            `;
            listContainer.appendChild(row);
        });
    }

    saveAllSettings(dialog) {
        // 1. 保存分页
        const pageSize = parseInt(document.getElementById('setting-page-size').value);
        if (pageSize > 0) {
            config.pagination.foldersPerPage = pageSize;
        }

        // 2. 保存布局列数
        const layoutCols = parseInt(document.getElementById('setting-layout-cols').value);
        if (layoutCols > 0) {
            config.layoutColumns = layoutCols;
        }

        // 3. 保存分类名
        const catInputs = document.querySelectorAll('.cat-input');
        const newCats = [...config.fixedCollections];
        catInputs.forEach(input => {
            const idx = parseInt(input.dataset.index);
            newCats[idx].name = input.value;
        });
        config.fixedCollections = newCats;

        // 3. 保存播放器路径
        const playerPath = document.getElementById('setting-player-path').value;
        config.playerPath = playerPath;

        // 保存到文件 (config.js 会自动保存通过 setter)
        config.save();

        showToast('设置已成功保存，正在重新加载...', 'success');

        // 关闭弹窗并稍后刷新主界面
        setTimeout(() => {
            document.body.removeChild(dialog);
            location.reload(); 
        }, 800);
    }
}


module.exports = new UIComponents();
