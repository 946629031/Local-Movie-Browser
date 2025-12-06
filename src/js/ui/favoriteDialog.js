const path = require('path');
const dataManager = require('../dataManager');
const config = require('../config');

// 显示收藏对话框
function showFavoriteDialog(folderPath, onUpdate) {
    const existingDialog = document.querySelector('.favorite-dialog');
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
                dataManager.favorites.add(folderPath, fixed.name);
            }
            showFavoriteDialog(folderPath, onUpdate);
            if (onUpdate) onUpdate();
        };
        
        fixedCollectionsList.appendChild(fixedBtn);
    });
    
    fixedCollectionsDiv.appendChild(fixedCollectionsList);
    dialogContent.appendChild(fixedCollectionsDiv);
    
    // 显示当前收藏的收藏夹（排除固定收藏夹）
    const currentCollections = dataManager.favorites.getCollections(folderPath);
    const fixedCollectionNames = config.fixedCollections.map(c => c.name);
    const otherCollections = currentCollections.filter(c => !fixedCollectionNames.includes(c));
    const collectionsList = document.createElement('div');
    collectionsList.className = 'favorite-collections-list';
    
    if (otherCollections.length > 0) {
        const currentLabel = document.createElement('p');
        currentLabel.innerText = '已收藏到：';
        currentLabel.className = 'favorite-label';
        collectionsList.appendChild(currentLabel);
        
        otherCollections.forEach(collection => {
            const collectionItem = document.createElement('div');
            collectionItem.className = 'favorite-collection-item';
            
            const collectionName = document.createElement('span');
            collectionName.innerText = collection;
            collectionItem.appendChild(collectionName);
            
            const removeBtn = document.createElement('button');
            removeBtn.innerText = '移除';
            removeBtn.className = 'favorite-remove-btn';
            removeBtn.onclick = () => {
                dataManager.favorites.remove(folderPath, collection);
                showFavoriteDialog(folderPath, onUpdate);
                if (onUpdate) onUpdate();
            };
            collectionItem.appendChild(removeBtn);
            
            collectionsList.appendChild(collectionItem);
        });
    }
    
    dialogContent.appendChild(collectionsList);
    
    // 添加到现有收藏夹
    const allCollections = dataManager.favorites.getAllCollections();
    const otherAllCollections = allCollections.filter(c => !fixedCollectionNames.includes(c));
    if (otherAllCollections.length > 0) {
        const addLabel = document.createElement('p');
        addLabel.innerText = '添加到收藏夹：';
        addLabel.className = 'favorite-label';
        dialogContent.appendChild(addLabel);
        
        const addCollectionsList = document.createElement('div');
        addCollectionsList.className = 'favorite-collections-list';
        
        otherAllCollections.forEach(collection => {
            if (!otherCollections.includes(collection)) {
                const collectionBtn = document.createElement('button');
                collectionBtn.innerText = collection;
                collectionBtn.className = 'favorite-collection-btn';
                collectionBtn.onclick = () => {
                    dataManager.favorites.add(folderPath, collection);
                    showFavoriteDialog(folderPath, onUpdate);
                    if (onUpdate) onUpdate();
                };
                addCollectionsList.appendChild(collectionBtn);
            }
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
    newCollectionDiv.appendChild(newCollectionInput);
    
    const createBtn = document.createElement('button');
    createBtn.innerText = '创建并收藏';
    createBtn.className = 'favorite-create-btn';
    createBtn.onclick = () => {
        const collectionName = newCollectionInput.value.trim();
        if (collectionName) {
            dataManager.favorites.add(folderPath, collectionName);
            showFavoriteDialog(folderPath, onUpdate);
            if (onUpdate) onUpdate();
            newCollectionInput.value = '';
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

