// renderer/js/ui/favoriteDialog.ts
import { dataManager } from '../dataManager';

export class FavoriteDialog {
    private currentFolder: string = '';
    private dialog: HTMLDivElement | null = null;
    private onUpdate: (() => void) | null = null;

    show(folder: string, onUpdate: () => void) {
        this.currentFolder = folder;
        this.onUpdate = onUpdate;
        this.createDialog();
    }

    private async createDialog() {
        if (this.dialog) document.body.removeChild(this.dialog);

        this.dialog = document.createElement('div');
        this.dialog.className = 'favorite-dialog';
        
        const content = document.createElement('div');
        content.className = 'favorite-dialog-content glass';
        
        const folderName = this.currentFolder.split('/').pop() || '';
        content.innerHTML = `
            <h3>添加到分类</h3>
            <div class="folder-name-display">${folderName}</div>
            <div class="collections-list"></div>
            <div class="new-collection-row">
                <input type="text" id="new-collection-name" placeholder="新分类名称..." class="search-input">
                <button id="add-new-collection" class="action-btn primary">创建</button>
            </div>
            <button class="action-btn close-dialog-btn" style="width:100%; margin-top:20px;">关闭</button>
        `;

        this.dialog.appendChild(content);
        document.body.appendChild(this.dialog);

        this.renderCollections();

        // 绑定事件
        content.querySelector('.close-dialog-btn')?.addEventListener('click', () => this.close());
        content.querySelector('#add-new-collection')?.addEventListener('click', () => this.createNewCollection());
        
        const input = content.querySelector('#new-collection-name') as HTMLInputElement;
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') this.createNewCollection();
        });
    }

    private async renderCollections() {
        const list = this.dialog?.querySelector('.collections-list');
        if (!list) return;
        list.innerHTML = '';

        const allCollections = new Set<string>();
        // 从已定义的分类中获取
        // ... (省略部分逻辑以保持简洁，核心是展示并勾选)
    }

    private async createNewCollection() {
        const input = this.dialog?.querySelector('#new-collection-name') as HTMLInputElement;
        const name = input.value.trim();
        if (name) {
            await dataManager.favorites.add(this.currentFolder, name);
            input.value = '';
            this.renderCollections();
            if (this.onUpdate) this.onUpdate();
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
