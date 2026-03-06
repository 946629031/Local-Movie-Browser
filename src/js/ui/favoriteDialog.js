const path = require('path');
const dataManager = require('../dataManager');
const config = require('../config');

// 显示收藏对话框
function showFavoriteDialog(folderPath, onUpdate, manualValue = null) {
    const existingDialog = document.querySelector('.favorite-dialog');
    let pendingValue = '';
    
    // 如果没有手动指定值（比如成功创建后想清空），则尝试从旧 DOM 中回收还没确认的文字内容
    if (manualValue !== null) {
        pendingValue = manualValue;
    } else if (existingDialog) {
        const input = existingDialog.querySelector('.favorite-new-input');
        if (input) pendingValue = input.value;
    }
    
    if (existingDialog) {
        document.body.removeChild(existingDialog);
    }
    
    const dialog = document.createElement('div');
    dialog.className = 'favorite-dialog';
    
    const dialogContent = document.createElement('div');
    dialogContent.className = 'favorite-dialog-content';
    
    const title = document.createElement('h3');
    title.innerText = '收藏管理';
    dialogContent.appendChild(title);
    
    const folderName = document.createElement('p');
    folderName.innerText = path.basename(folderPath);
    folderName.className = 'favorite-folder-name';
    dialogContent.appendChild(folderName);
    
    // 添加固定收藏夹
    const fixedCollectionsDiv = document.createElement('div');
    fixedCollectionsDiv.className = 'fixed-collections';
    
    const fixedLabel = document.createElement('p');
    fixedLabel.innerText = '快速收藏：';
    fixedLabel.className = 'favorite-label';
    fixedCollectionsDiv.appendChild(fixedLabel);
    
    const fixedCollectionsList = document.createElement('div');
    fixedCollectionsList.className = 'fixed-collections-list';
    
    config.fixedCollections.forEach(fixed => {
        const fixedBtn = document.createElement('button');
        fixedBtn.className = 'fixed-collection-btn';
        const isInCollection = dataManager.favorites.getCollections(folderPath).includes(fixed.name);
        if (isInCollection) {
            fixedBtn.classList.add('active');
        }
        
        const iconSpan = document.createElement('span');
        iconSpan.className = `fixed-collection-icon ${fixed.class}`;
        iconSpan.innerText = fixed.icon;
        fixedBtn.appendChild(iconSpan);
        
        const nameSpan = document.createElement('span');
        nameSpan.innerText = fixed.name;
        fixedBtn.appendChild(nameSpan);
        
        fixedBtn.onclick = () => {
            const currentCollections = dataManager.favorites.getCollections(folderPath);
            const isCurrentlyInCollection = currentCollections.includes(fixed.name);
            
            if (isCurrentlyInCollection) {
                dataManager.favorites.remove(folderPath, fixed.name);
            } else {
                // 实现互斥逻辑：移除其他的固定分类
                const otherFixedNames = config.fixedCollections
                    .map(c => c.name)
                    .filter(name => name !== fixed.name);
                
                otherFixedNames.forEach(name => {
                    if (currentCollections.includes(name)) {
                        dataManager.favorites.remove(folderPath, name);
                    }
                });
                
                dataManager.favorites.add(folderPath, fixed.name);
            }
            showFavoriteDialog(folderPath, onUpdate);
            if (onUpdate) onUpdate();
            showToast(window.getRandomMsg ? window.getRandomMsg('favorite') : '收藏成功', 'success');
        };
        
        fixedCollectionsList.appendChild(fixedBtn);
    });
    
    fixedCollectionsDiv.appendChild(fixedCollectionsList);
    dialogContent.appendChild(fixedCollectionsDiv);
    
    // 显示当前收藏的收藏夹（排除固定收藏夹）
    const currentCollections = dataManager.favorites.getCollections(folderPath);
    const fixedCollectionNames = config.fixedCollections.map(c => c.name);
    const otherCollections = currentCollections.filter(c => !fixedCollectionNames.includes(c));
    
    if (otherCollections.length > 0) {
        const currentLabel = document.createElement('p');
        currentLabel.innerText = '已收藏到：';
        currentLabel.className = 'favorite-label';
        dialogContent.appendChild(currentLabel);
        
        const currentCollectionsList = document.createElement('div');
        currentCollectionsList.className = 'favorite-collections-list favorite-collections-list-small';
        
        otherCollections.forEach(collection => {
            const collectionBtn = document.createElement('button');
            collectionBtn.className = 'favorite-collection-btn favorite-collection-btn-active favorite-collection-btn-small';
            
            const btnText = document.createElement('span');
            btnText.innerText = collection;
            collectionBtn.appendChild(btnText);
            
            // 小铅笔编辑图标
            const editIcon = document.createElement('span');
            editIcon.className = 'edit-label-btn';
            editIcon.innerHTML = '✏️';
            editIcon.title = '重命名标签';
            editIcon.onclick = (e) => {
                e.stopPropagation();
                // 变为输入框模式
                btnText.style.display = 'none';
                const input = document.createElement('input');
                input.className = 'inline-edit-input';
                input.value = collection;
                collectionBtn.insertBefore(input, btnText);
                input.focus();
                input.select();
                
                input.onkeydown = (ev) => {
                    if (ev.key === 'Enter') {
                        const newName = input.value.trim();
                        if (newName && newName !== collection) {
                            const allFolders = require('../fileSystem').getFoldersFromMultiplePaths(config.directoryPaths);
                            dataManager.favorites.renameCollection(collection, newName, allFolders);
                            showFavoriteDialog(folderPath, onUpdate);
                            if (onUpdate) onUpdate();
                        } else {
                            showFavoriteDialog(folderPath, onUpdate);
                        }
                    } else if (ev.key === 'Escape') {
                        showFavoriteDialog(folderPath, onUpdate);
                    }
                };
                
                input.onblur = () => {
                    showFavoriteDialog(folderPath, onUpdate);
                };
            };
            collectionBtn.appendChild(editIcon);

            const count = dataManager.favorites.getCollectionCount(collection);
            if (count > 0) {
                const countSpan = document.createElement('span');
                countSpan.className = 'favorite-collection-count';
                countSpan.innerText = `(${count})`;
                collectionBtn.appendChild(countSpan);
            }
            
            // 右上角小红叉
            const removeIcon = document.createElement('span');
            removeIcon.className = 'favorite-remove-icon';
            removeIcon.innerHTML = '×';
            removeIcon.onclick = (e) => {
                e.stopPropagation();
                dataManager.favorites.remove(folderPath, collection);
                showFavoriteDialog(folderPath, onUpdate);
                if (onUpdate) onUpdate();
                showToast('已移除标签');
            };
            collectionBtn.appendChild(removeIcon);
            
            currentCollectionsList.appendChild(collectionBtn);
        });
        
        dialogContent.appendChild(currentCollectionsList);
    }
    
    // 添加到现有收藏夹
    const allCollections = dataManager.favorites.getAllCollections();
    const otherAllCollections = allCollections.filter(c => !fixedCollectionNames.includes(c));
    if (otherAllCollections.length > 0) {
        const addLabel = document.createElement('p');
        addLabel.innerText = '添加到收藏夹：';
        addLabel.className = 'favorite-label';
        dialogContent.appendChild(addLabel);
        
        const addCollectionsList = document.createElement('div');
        addCollectionsList.className = 'favorite-collections-list favorite-collections-list-small';
        
        // 按收藏数量排序
        const collectionsWithCount = otherAllCollections
            .filter(c => !otherCollections.includes(c))
            .map(collection => ({
                name: collection,
                count: dataManager.favorites.getCollectionCount(collection)
            }))
            .sort((a, b) => b.count - a.count);
        
        // 计算最大和最小数量，用于颜色渐变
        const counts = collectionsWithCount.map(c => c.count);
        const maxCount = Math.max(...counts, 1); // 至少为1，避免除零
        const minCount = Math.min(...counts);
        
        // 颜色渐变函数：从红色（数量多）到蓝色（数量少）
        function getHeatmapColor(count, max, min) {
            if (max === min) {
                // 如果所有数量相同，使用中间色（紫色）
                return 'rgb(128, 0, 128)';
            }
            
            // 归一化到 0-1 范围
            const ratio = (count - min) / (max - min);
            
            // 从红色(255,0,0)渐变到蓝色(0,0,255)
            // ratio=1时是红色（数量最多），ratio=0时是蓝色（数量最少）
            const red = Math.round(255 * ratio);
            const green = 0;
            const blue = Math.round(255 * (1 - ratio));
            
            return `rgb(${red}, ${green}, ${blue})`;
        }
        
        collectionsWithCount.forEach(({ name: collection, count }) => {
            const collectionBtn = document.createElement('button');
            collectionBtn.className = 'favorite-collection-btn favorite-collection-btn-small';
            
            // 设置热力图背景色
            const heatmapColor = getHeatmapColor(count, maxCount, minCount);
            collectionBtn.style.backgroundColor = heatmapColor;
            collectionBtn.style.color = 'white';
            
            collectionBtn.onclick = () => {
                dataManager.favorites.add(folderPath, collection);
                showFavoriteDialog(folderPath, onUpdate);
                if (onUpdate) onUpdate();
            };
            
            const btnText = document.createElement('span');
            btnText.innerText = collection;
            collectionBtn.appendChild(btnText);

            // 待选区的标签也要有小铅笔
            const editIcon = document.createElement('span');
            editIcon.className = 'edit-label-btn';
            editIcon.innerHTML = '✏️';
            editIcon.title = '重命名标签';
            editIcon.onclick = (e) => {
                e.stopPropagation();
                btnText.style.display = 'none';
                const input = document.createElement('input');
                input.className = 'inline-edit-input';
                input.value = collection;
                collectionBtn.insertBefore(input, btnText);
                input.focus();
                input.select();
                
                input.onkeydown = (ev) => {
                    if (ev.key === 'Enter') {
                        const newName = input.value.trim();
                        if (newName && newName !== collection) {
                            const allFolders = require('../fileSystem').getFoldersFromMultiplePaths(config.directoryPaths);
                            dataManager.favorites.renameCollection(collection, newName, allFolders);
                            showFavoriteDialog(folderPath, onUpdate);
                            if (onUpdate) onUpdate();
                        } else {
                            showFavoriteDialog(folderPath, onUpdate);
                        }
                    } else if (ev.key === 'Escape') {
                        showFavoriteDialog(folderPath, onUpdate);
                    }
                };
                input.onblur = () => showFavoriteDialog(folderPath, onUpdate);
            };
            collectionBtn.appendChild(editIcon);

            if (count > 0) {
                const countSpan = document.createElement('span');
                countSpan.className = 'favorite-collection-count';
                countSpan.innerText = `(${count})`;
                collectionBtn.appendChild(countSpan);
            }
            
            addCollectionsList.appendChild(collectionBtn);
        });
        
        dialogContent.appendChild(addCollectionsList);
    }
    
    // 创建新收藏夹
    const newCollectionDiv = document.createElement('div');
    newCollectionDiv.className = 'favorite-new-collection';
    
    const newCollectionInput = document.createElement('input');
    newCollectionInput.type = 'text';
    newCollectionInput.placeholder = '输入新收藏夹名称';
    newCollectionInput.className = 'favorite-new-input';
    newCollectionInput.value = pendingValue; // 恢复之前的输入内容
    newCollectionDiv.appendChild(newCollectionInput);
    
    const createBtn = document.createElement('button');
    createBtn.innerText = '创建并收藏';
    createBtn.className = 'favorite-create-btn';
    createBtn.onclick = () => {
        const collectionName = newCollectionInput.value.trim();
        if (collectionName) {
            dataManager.favorites.add(folderPath, collectionName);
            // 成功后传入空字符串，显式清空输入框
            showFavoriteDialog(folderPath, onUpdate, '');
            if (onUpdate) onUpdate();
            showToast(window.getRandomMsg ? window.getRandomMsg('favorite') : '已收藏', 'success');
        }
    };
    newCollectionDiv.appendChild(createBtn);
    
    dialogContent.appendChild(newCollectionDiv);
    
    // 关闭按钮
    const closeBtn = document.createElement('button');
    closeBtn.innerText = '关闭';
    closeBtn.className = 'favorite-close-btn';
    closeBtn.onclick = () => {
        document.body.removeChild(dialog);
    };
    dialogContent.appendChild(closeBtn);
    
    dialog.onclick = (e) => {
        if (e.target === dialog) {
            document.body.removeChild(dialog);
        }
    };
    
    dialog.appendChild(dialogContent);
    document.body.appendChild(dialog);
    
    newCollectionInput.focus();
}

module.exports = {
    showFavoriteDialog
};

