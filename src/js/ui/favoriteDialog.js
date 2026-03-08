const path = require('path');
const dataManager = require('../dataManager');
const config = require('../config');
const { match } = require('pinyin-pro');

// 显示收藏管理主对话框
function showFavoriteDialog(folderPath, onUpdate, manualValue = null) {
    const existingDialog = document.querySelector('.favorite-dialog');
    let pendingValue = '';
    
    // 状态保持
    if (manualValue !== null) {
        pendingValue = manualValue;
    } else if (existingDialog) {
        const input = existingDialog.querySelector('.favorite-filter-input');
        if (input) pendingValue = input.value;
    }
    
    if (existingDialog) document.body.removeChild(existingDialog);
    
    const dialog = document.createElement('div');
    dialog.className = 'favorite-dialog';
    // 强制设置 z-index 确保覆盖
    dialog.style.zIndex = '10002';
    
    const dialogContent = document.createElement('div');
    dialogContent.className = 'favorite-dialog-content';
    
    const title = document.createElement('h3');
    title.innerText = '收藏管理';
    dialogContent.appendChild(title);
    
    const folderName = document.createElement('p');
    folderName.innerText = path.basename(folderPath);
    folderName.className = 'favorite-folder-name';
    dialogContent.appendChild(folderName);
    
    // 1. 快速收藏固定项 (保持原样)
    const fixedDiv = document.createElement('div');
    fixedDiv.className = 'fixed-collections';
    
    const fixedLabel = document.createElement('p');
    fixedLabel.innerText = '快速收藏：';
    fixedLabel.className = 'favorite-label';
    fixedDiv.appendChild(fixedLabel);
    
    const fixedList = document.createElement('div');
    fixedList.className = 'fixed-collections-list';
    
    config.fixedCollections.forEach(fixed => {
        const fixedBtn = document.createElement('button');
        fixedBtn.className = 'fixed-collection-btn';
        if (dataManager.favorites.getCollections(folderPath).includes(fixed.name)) {
            fixedBtn.classList.add('active');
        }
        
        fixedBtn.innerHTML = `<span class="fixed-collection-icon ${fixed.class}">${fixed.icon}</span><span>${fixed.name}</span>`;
        
        fixedBtn.onclick = () => {
            const current = dataManager.favorites.getCollections(folderPath);
            if (current.includes(fixed.name)) {
                dataManager.favorites.remove(folderPath, fixed.name);
            } else {
                const exclusiveGroup = ['无码', 'AI去码', '有码'];
                if (exclusiveGroup.includes(fixed.name)) {
                    exclusiveGroup.filter(n => n !== fixed.name).forEach(n => dataManager.favorites.remove(folderPath, n));
                }
                dataManager.favorites.add(folderPath, fixed.name);
            }
            showFavoriteDialog(folderPath, onUpdate);
            if (onUpdate) onUpdate();
        };
        fixedList.appendChild(fixedBtn);
    });
    fixedDiv.appendChild(fixedList);
    dialogContent.appendChild(fixedDiv);
    
    // 2. 已选标签
    const currentFavs = dataManager.favorites.getCollections(folderPath);
    const fixedNames = config.fixedCollections.map(c => c.name);
    const otherFavs = currentFavs.filter(c => !fixedNames.includes(c));
    
    if (otherFavs.length > 0) {
        const selLabel = document.createElement('p');
        selLabel.innerText = '已收藏到：';
        selLabel.className = 'favorite-label';
        dialogContent.appendChild(selLabel);
        
        const selList = document.createElement('div');
        selList.className = 'favorite-collections-list favorite-collections-list-small';
        
        otherFavs.forEach(tag => {
            const tagBtn = createTagPill(tag, 'favorite', folderPath, onUpdate);
            selList.appendChild(tagBtn);
        });
        dialogContent.appendChild(selList);
    }

    // 搜索/创建行 (保持原样)
    const addRow = document.createElement('div');
    addRow.className = 'favorite-label-row';
    addRow.innerHTML = `<p class="favorite-label">添加到收藏夹：</p>`;
    
    const filterWrapper = document.createElement('div');
    filterWrapper.className = 'filter-and-create-wrapper';
    
    const inputWrap = document.createElement('div');
    inputWrap.className = 'unified-input-wrapper';
    
    const filterInput = document.createElement('input');
    filterInput.className = 'favorite-filter-input';
    filterInput.placeholder = '搜索已有关键词...';
    filterInput.value = pendingValue;
    inputWrap.appendChild(filterInput);
    
    const clearBtn = document.createElement('span');
    clearBtn.className = 'favorite-filter-clear';
    clearBtn.innerHTML = '×';
    clearBtn.style.display = filterInput.value ? 'flex' : 'none';
    inputWrap.appendChild(clearBtn);
    filterWrapper.appendChild(inputWrap);

    const createBtn = document.createElement('button');
    createBtn.innerText = '创建并收藏';
    createBtn.className = 'favorite-create-btn-unified';
    createBtn.onclick = () => {
        const val = filterInput.value.trim();
        if (val) {
            dataManager.favorites.add(folderPath, val);
            showFavoriteDialog(folderPath, onUpdate, '');
            if (onUpdate) onUpdate();
        }
    };
    filterWrapper.appendChild(createBtn);
    addRow.appendChild(filterWrapper);
    dialogContent.appendChild(addRow);

    // 备选列表 (还原颜色和排序)
    const tagCloud = document.createElement('div');
    tagCloud.className = 'favorite-collections-list favorite-collections-list-small';
    const allFavs = dataManager.favorites.getAllCollections().filter(c => !fixedNames.includes(c));
    
    renderTagCloud(tagCloud, allFavs, otherFavs, 'favorite', folderPath, onUpdate, filterInput, clearBtn);
    dialogContent.appendChild(tagCloud);

    // 3. 演员版块 (保持极简)
    const actorSection = document.createElement('div');
    actorSection.className = 'actor-section-container';
    actorSection.innerHTML = `<p class="favorite-label">演员：</p>`;
    
    const currentActors = dataManager.actors.getActors(folderPath);
    if (currentActors.length > 0) {
        const actorList = document.createElement('div');
        actorList.className = 'favorite-collections-list favorite-collections-list-small';
        currentActors.forEach(actor => {
            const actorBtn = createTagPill(actor, 'actor', folderPath, onUpdate);
            actorList.appendChild(actorBtn);
        });
        
        const addActorBtn = document.createElement('button');
        addActorBtn.className = 'favorite-collection-btn favorite-collection-btn-small';
        addActorBtn.innerHTML = '<span>➕ 添加演员</span>';
        addActorBtn.style.border = '1px dashed var(--accent-blue)';
        addActorBtn.onclick = () => showActorSelector(folderPath, onUpdate);
        actorList.appendChild(addActorBtn);
        actorSection.appendChild(actorList);
    } else {
        const emptyBtn = document.createElement('div');
        emptyBtn.className = 'actor-empty-trigger';
        emptyBtn.innerHTML = `<span>👤</span> 请选择演员...`;
        emptyBtn.onclick = () => showActorSelector(folderPath, onUpdate);
        actorSection.appendChild(emptyBtn);
    }
    dialogContent.appendChild(actorSection);

    // 遮罩关闭
    dialog.onclick = (e) => { if (e.target === dialog) document.body.removeChild(dialog); };
    dialog.appendChild(dialogContent);
    document.body.appendChild(dialog);
    filterInput.focus();
}

/**
 * 标签/演员小药团 (带编辑和删除)
 */
function createTagPill(name, type, folderPath, onUpdate) {
    const btn = document.createElement('button');
    btn.className = 'favorite-collection-btn favorite-collection-btn-active favorite-collection-btn-small';
    if (type === 'actor') {
        btn.style.background = 'linear-gradient(135deg, #3b82f6, #2563eb)';
        btn.style.color = 'white';
        btn.title = `点击查看 ${name} 的全部作品`;
        
        // --- 核心新增：点击跳转作品页 ---
        btn.onclick = () => {
            // 直接获取全局 uiComponents（模块化的单例）
            const uiComponents = require('./components');
            const searchInput = document.getElementById('searchInput'); // 获取搜索框 DOM
            if (searchInput) {
                searchInput.value = name;
                uiComponents.searchKeyword = name;
                // 触发 input 事件以激发 search 逻辑
                searchInput.dispatchEvent(new Event('input'));
                
                // 关闭当前对话框
                const dialogs = document.querySelectorAll('.favorite-dialog');
                dialogs.forEach(d => {
                    if (document.body.contains(d)) document.body.removeChild(d);
                });
                
                // 视觉反馈
                if (window.showToast) window.showToast(`🔍 正在为您检索演员: ${name} 的全部作品...`, 'info');
            }
        };
    }
    
    const text = document.createElement('span');
    text.innerText = name;
    btn.appendChild(text);
    
    const edit = document.createElement('span');
    edit.className = 'edit-label-btn';
    edit.innerHTML = '✏️';
    edit.onclick = (e) => {
        e.stopPropagation();
        text.style.display = 'none';
        const input = document.createElement('input');
        input.className = 'inline-edit-input';
        input.value = name;
        btn.insertBefore(input, text);
        input.focus(); input.select();
        input.onkeydown = (ev) => {
            if (ev.key === 'Enter') {
                const val = input.value.trim();
                if (val && val !== name) {
                    const allFolders = require('../fileSystem').getFoldersFromMultiplePaths(config.directoryPaths);
                    if (type === 'favorite') dataManager.favorites.renameCollection(name, val, allFolders);
                    else dataManager.actors.renameActor(name, val, allFolders);
                }
                showFavoriteDialog(folderPath, onUpdate);
            } else if (ev.key === 'Escape') showFavoriteDialog(folderPath, onUpdate);
        };
        input.onblur = () => showFavoriteDialog(folderPath, onUpdate);
    };
    btn.appendChild(edit);
    
    const del = document.createElement('span');
    del.className = 'favorite-remove-icon';
    del.innerHTML = '×';
    del.onclick = (e) => {
        e.stopPropagation();
        if (type === 'favorite') dataManager.favorites.remove(folderPath, name);
        else dataManager.actors.remove(folderPath, name);
        showFavoriteDialog(folderPath, onUpdate);
        if (onUpdate) onUpdate();
    };
    btn.appendChild(del);
    
    return btn;
}

/**
 * 选择演员的二级弹窗 (深度纠正 Z-Index 层级)
 */
function showActorSelector(folderPath, onUpdate) {
    const dialog = document.createElement('div');
    dialog.className = 'actor-select-dialog';
    // 深度纠正：必须在一切之上，设为 1000000 级
    dialog.style.zIndex = '1000000';
    
    const content = document.createElement('div');
    content.className = 'actor-select-content';
    
    const h3 = document.createElement('h3');
    h3.innerText = '选择或创建演员';
    content.appendChild(h3);
    
    const searchWrap = document.createElement('div');
    searchWrap.className = 'actor-search-wrapper';
    
    const input = document.createElement('input');
    input.className = 'actor-search-input';
    input.placeholder = '输入搜索，回车直接创建新演员...';
    searchWrap.appendChild(input);
    
    const confirm = document.createElement('button');
    confirm.className = 'actor-select-confirm-btn';
    confirm.innerText = '确定';
    confirm.onclick = () => {
        const val = input.value.trim();
        if (val) {
            dataManager.actors.add(folderPath, val);
            if (onUpdate) onUpdate();
        }
        document.body.removeChild(dialog);
        showFavoriteDialog(folderPath, onUpdate);
    };
    searchWrap.appendChild(confirm);
    content.appendChild(searchWrap);
    
    const cloud = document.createElement('div');
    cloud.className = 'actor-tag-cloud';
    content.appendChild(cloud);
    
    const allActors = dataManager.actors.getAllActors();
    const currentActors = dataManager.actors.getActors(folderPath);
    
    const render = () => {
        const val = input.value.toLowerCase().trim();
        cloud.innerHTML = '';
        const filtered = allActors
            .filter(a => !currentActors.includes(a))
            .filter(a => a.toLowerCase().includes(val) || match(a, val));
            
        filtered.forEach(actor => {
            const btn = document.createElement('button');
            btn.className = 'favorite-collection-btn favorite-collection-btn-small';
            const count = dataManager.actors.getActorCount(actor);
            btn.style.background = `rgba(59, 130, 246, ${Math.min(0.2 + (count * 0.1), 0.8)})`;
            btn.style.border = '1px solid rgba(59, 130, 246, 0.4)';
            btn.style.color = '#fff';
            btn.innerHTML = `<span>${actor}</span><span class="favorite-collection-count">(${count})</span>`;
            btn.onclick = () => {
                dataManager.actors.add(folderPath, actor);
                document.body.removeChild(dialog);
                showFavoriteDialog(folderPath, onUpdate);
                if (onUpdate) onUpdate();
            };
            cloud.appendChild(btn);
        });
    };
    
    input.oninput = render;
    input.onkeydown = (e) => { if (e.key === 'Enter') confirm.click(); };
    render();
    
    dialog.onclick = (e) => { if (e.target === dialog) { document.body.removeChild(dialog); showFavoriteDialog(folderPath, onUpdate); } };
    dialog.appendChild(content);
    document.body.appendChild(dialog);
    input.focus();
}

/**
 * 标签云渲染 (还原经典的排序和热力图配色)
 */
function renderTagCloud(container, allTags, currentTags, type, folderPath, onUpdate, filterInput, clearBtn) {
    const update = () => {
        const val = filterInput.value.toLowerCase().trim();
        clearBtn.style.display = val ? 'flex' : 'none';
        container.innerHTML = '';
        
        // 关键逻辑：过滤并带上统计数值
        const tagsWithCount = allTags
            .filter(t => !currentTags.includes(t))
            .map(t => ({ name: t, count: dataManager.favorites.getCollectionCount(t) }))
            .filter(t => t.name.toLowerCase().includes(val) || match(t.name, val))
            .sort((a, b) => b.count - a.count); // 强制数量倒序
            
        const counts = tagsWithCount.map(t => t.count);
        const max = Math.max(...counts, 1);
        const min = Math.min(...counts);

        tagsWithCount.forEach(({ name, count }) => {
            const btn = document.createElement('button');
            btn.className = 'favorite-collection-btn favorite-collection-btn-small';
            
            // 还原经典配色方案：热力图渐变 (Red to Blue)
            const ratio = max === min ? 0 : (count - min) / (max - min);
            const red = Math.round(255 * ratio);
            const blue = Math.round(255 * (1 - ratio));
            btn.style.background = `rgb(${red}, 0, ${blue})`;
            btn.style.color = '#fff';
            
            btn.innerHTML = `<span>${name}</span><span class="favorite-collection-count">(${count})</span>`;
            btn.onclick = () => {
                dataManager.favorites.add(folderPath, name);
                filterInput.value = '';
                showFavoriteDialog(folderPath, onUpdate, '');
                if (onUpdate) onUpdate();
            };
            container.appendChild(btn);
        });
    };
    
    filterInput.oninput = update;
    clearBtn.onclick = () => { filterInput.value = ''; update(); filterInput.focus(); };
    update();
}

module.exports = { showFavoriteDialog };
