// renderer/js/ui/favoriteDialog.ts
import { dataManager } from '../dataManager';
import { config } from '../config';

function getColorForCollection(name: string): string {
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
        hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    const h = Math.abs(hash) % 360;
    // 使用鲜艳亮丽的颜色方案匹配截图
    return `hsl(${h}, 100%, 45%)`;
}

export class FavoriteDialog {
    private currentFolder: string = '';
    private dialog: HTMLDivElement | null = null;
    private onUpdate: (() => void) | null = null;

    show(folder: string, onUpdate: () => void) {
        this.currentFolder = folder;
        this.onUpdate = onUpdate;
        this.createDialog();
    }

    private get currentCollections() {
        return dataManager.favorites.getCollections(this.currentFolder);
    }

    private get allCollections() {
        return dataManager.favorites.getAllCollections();
    }

    private async toggleCollection(collectionName: string) {
        const collections = this.currentCollections;
        if (collections.includes(collectionName)) {
            await dataManager.favorites.remove(this.currentFolder, collectionName);
        } else {
            await dataManager.favorites.add(this.currentFolder, collectionName);
        }
        this.renderCollections();
        if (this.onUpdate) this.onUpdate();
        
        const refreshEvent = new CustomEvent('favorites-updated');
        window.dispatchEvent(refreshEvent);
    }

    private async createDialog() {
        if (this.dialog) document.body.removeChild(this.dialog);

        this.dialog = document.createElement('div');
        this.dialog.className = 'favorite-dialog fade-in';
        
        const content = document.createElement('div');
        content.className = 'favorite-dialog-content glass';
        content.style.width = '80vw';
        content.style.maxWidth = '1000px';
        content.style.maxHeight = '90vh';
        content.style.overflowY = 'auto';
        content.style.padding = '30px 40px';
        content.style.display = 'flex';
        content.style.flexDirection = 'column';
        
        const folderName = this.currentFolder.split('/').pop() || '';
        
        content.innerHTML = `
            <h3 style="text-align: center; margin-bottom: 15px; font-size: 1.4rem; font-weight: 600;">收藏管理</h3>
            <p class="favorite-folder-name" style="text-align: center; color: var(--text-muted); font-size: 0.9rem; margin-bottom: 30px;">${folderName}</p>
            
            <div class="fixed-collections-section" style="margin-bottom: 25px;">
                <p class="favorite-label" style="font-weight: 600; font-size: 14px; margin-bottom: 12px; border-left: 3px solid var(--accent-emerald); padding-left: 8px;">快速收藏：</p>
                <div class="fixed-collections-list" id="fixed-collections-list" style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;"></div>
            </div>
            
            <div id="current-collections-container" style="margin-bottom: 25px;"></div>
            
            <div id="other-collections-container" style="margin-bottom: 25px;"></div>
            
            <div class="favorite-new-collection" style="margin-top: auto; display: flex; gap: 10px; width: 100%; border-top: 1px solid rgba(255,255,255,0.05); padding-top: 20px;">
                <input type="text" id="new-collection-name" placeholder="输入新收藏夹名称" class="favorite-new-input" style="flex: 1; padding: 12px 16px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.1); background: rgba(0,0,0,0.3); color: white; outline: none;">
                <button id="add-new-collection" class="favorite-create-btn" style="padding: 12px 24px; border-radius: 8px; background: var(--accent-emerald); color: #000; border: none; font-weight: bold; cursor: pointer;">创建并收藏</button>
            </div>
        `;

        this.dialog.appendChild(content);
        document.body.appendChild(this.dialog);

        this.renderCollections();

        // 绑定事件
        this.dialog.addEventListener('click', (e) => {
            if (e.target === this.dialog) this.close();
        });
        
        content.querySelector('#add-new-collection')?.addEventListener('click', () => this.createNewCollection());
        
        const input = content.querySelector('#new-collection-name') as HTMLInputElement;
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') this.createNewCollection();
        });
        
        // 渲染完再聚焦，避免页面跳动
        requestAnimationFrame(() => input.focus());
    }

    private renderCollections() {
        if (!this.dialog) return;

        const fixedCollectionsList = this.dialog.querySelector('#fixed-collections-list');
        const currentContainer = this.dialog.querySelector('#current-collections-container');
        const otherContainer = this.dialog.querySelector('#other-collections-container');
        
        if (fixedCollectionsList) fixedCollectionsList.innerHTML = '';
        if (currentContainer) currentContainer.innerHTML = '';
        if (otherContainer) otherContainer.innerHTML = '';

        const currentTags = this.currentCollections;
        const allTags = this.allCollections;

        // 1. 快速收藏
        const fixedCollections = [
            { name: '无码', icon: '○' },
            { name: 'AI去码', icon: '◐' },
            { name: '有码', icon: '●' },
            { name: 'd.待删', icon: '🗑' }
        ];

        fixedCollections.forEach(fixed => {
            const fixedBtn = document.createElement('button');
            const isActive = currentTags.includes(fixed.name);
            fixedBtn.className = 'fixed-collection-btn';
            fixedBtn.style.padding = '12px';
            fixedBtn.style.textAlign = 'left';
            fixedBtn.style.borderRadius = '6px';
            fixedBtn.style.border = '1px solid rgba(255,255,255,0.1)';
            fixedBtn.style.background = isActive ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.2)';
            fixedBtn.style.color = isActive ? 'white' : 'var(--text-secondary)';
            fixedBtn.style.cursor = 'pointer';
            fixedBtn.style.display = 'flex';
            fixedBtn.style.alignItems = 'center';
            fixedBtn.style.gap = '8px';
            
            fixedBtn.innerHTML = `<span>${fixed.icon}</span> <span>${fixed.name}</span>`;
            
            fixedBtn.onclick = () => this.toggleCollection(fixed.name);
            fixedCollectionsList?.appendChild(fixedBtn);
        });

        const fixedCollectionNames = fixedCollections.map(f => f.name);
        const otherCurrentTags = currentTags.filter(c => !fixedCollectionNames.includes(c));

        // 2. 已收藏到
        if (otherCurrentTags.length > 0 && currentContainer) {
            const currentLabel = document.createElement('p');
            currentLabel.innerText = '已收藏到：';
            currentLabel.className = 'favorite-label';
            currentLabel.style.fontWeight = '600';
            currentLabel.style.fontSize = '14px';
            currentLabel.style.marginBottom = '12px';
            currentLabel.style.borderLeft = '3px solid var(--accent-emerald)';
            currentLabel.style.paddingLeft = '8px';
            currentContainer.appendChild(currentLabel);
            
            const collectionsList = document.createElement('div');
            collectionsList.style.display = 'flex';
            collectionsList.style.flexWrap = 'wrap';
            collectionsList.style.gap = '10px';
            
            otherCurrentTags.forEach(collection => {
                const collectionItem = document.createElement('div');
                collectionItem.style.background = 'rgba(255,255,255,0.1)';
                collectionItem.style.padding = '6px 14px';
                collectionItem.style.borderRadius = '6px';
                collectionItem.style.display = 'flex';
                collectionItem.style.alignItems = 'center';
                collectionItem.style.gap = '8px';
                collectionItem.style.fontSize = '0.9rem';
                
                // Fetch count if possible
                const tagData = allTags.find(t => t.name === collection);
                const count = tagData ? tagData.count : 0;
                
                collectionItem.innerHTML = `<span>${collection} (${count})</span>`;
                
                const removeBtn = document.createElement('button');
                removeBtn.innerText = '×';
                removeBtn.style.background = 'transparent';
                removeBtn.style.border = 'none';
                removeBtn.style.color = 'var(--text-muted)';
                removeBtn.style.cursor = 'pointer';
                removeBtn.style.padding = '0';
                removeBtn.style.fontSize = '1.1rem';
                
                removeBtn.onclick = () => this.toggleCollection(collection);
                collectionItem.appendChild(removeBtn);
                
                collectionsList.appendChild(collectionItem);
            });
            currentContainer.appendChild(collectionsList);
        }

        // 3. 添加到收藏夹
        const notAddedTags = allTags.filter(c => !fixedCollectionNames.includes(c.name) && !currentTags.includes(c.name));
        
        if (notAddedTags.length > 0 && otherContainer) {
            const addLabel = document.createElement('p');
            addLabel.innerText = '添加到收藏夹：';
            addLabel.className = 'favorite-label';
            addLabel.style.fontWeight = '600';
            addLabel.style.fontSize = '14px';
            addLabel.style.marginBottom = '12px';
            addLabel.style.borderLeft = '3px solid var(--accent-emerald)';
            addLabel.style.paddingLeft = '8px';
            otherContainer.appendChild(addLabel);
            
            const addCollectionsList = document.createElement('div');
            addCollectionsList.style.display = 'flex';
            addCollectionsList.style.flexWrap = 'wrap';
            addCollectionsList.style.gap = '10px';
            
            notAddedTags.forEach(tagData => {
                const bgColor = getColorForCollection(tagData.name);
                const collectionBtn = document.createElement('button');
                collectionBtn.style.background = bgColor;
                collectionBtn.style.color = 'white';
                collectionBtn.style.border = 'none';
                collectionBtn.style.padding = '8px 16px';
                collectionBtn.style.borderRadius = '6px';
                collectionBtn.style.cursor = 'pointer';
                collectionBtn.style.fontSize = '0.9rem';
                collectionBtn.style.display = 'flex';
                collectionBtn.style.alignItems = 'center';
                collectionBtn.style.fontWeight = '500';
                
                collectionBtn.innerText = `${tagData.name} (${tagData.count})`;
                collectionBtn.onclick = () => this.toggleCollection(tagData.name);
                
                // Add hover effect
                collectionBtn.onmouseover = () => { collectionBtn.style.filter = 'brightness(1.2)'; };
                collectionBtn.onmouseout = () => { collectionBtn.style.filter = 'brightness(1)'; };
                
                addCollectionsList.appendChild(collectionBtn);
            });
            otherContainer.appendChild(addCollectionsList);
        }
    }

    private async createNewCollection() {
        const input = this.dialog?.querySelector('#new-collection-name') as HTMLInputElement;
        const name = input.value.trim();
        if (name) {
            await dataManager.favorites.add(this.currentFolder, name);
            input.value = '';
            this.renderCollections();
            if (this.onUpdate) this.onUpdate();
            const refreshEvent = new CustomEvent('favorites-updated');
            window.dispatchEvent(refreshEvent);
        }
    }

    close() {
        if (this.dialog) {
            document.body.removeChild(this.dialog);
            this.dialog = null;
        }
    }
}

export const favoriteDialog = new FavoriteDialog();
