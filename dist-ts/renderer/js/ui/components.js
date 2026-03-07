"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.uiComponents = exports.UIComponents = void 0;
const dataManager_1 = require("../dataManager");
const favoriteDialog_1 = require("./favoriteDialog");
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
//# sourceMappingURL=components.js.map