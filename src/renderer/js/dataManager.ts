// renderer/js/dataManager.ts
import { configManager } from './configManager';

export class DataStore<T extends Record<string, any>> {
    private data: T = {} as T;
    private filePath: string = '';

    constructor(private fileName: string) {}

    async init() {
        this.filePath = await configManager.getDataFilePath(this.fileName);
        await this.load();
    }

    private async load() {
        try {
            if (await window.electronAPI.fs.exists(this.filePath)) {
                const content = await window.electronAPI.fs.readFile(this.filePath);
                this.data = JSON.parse(content);
            }
        } catch (e) {
            console.error(`加载 ${this.fileName} 失败:`, e);
            this.data = {} as T;
        }
    }

    async save() {
        try {
            await window.electronAPI.fs.writeFile(this.filePath, JSON.stringify(this.data, null, 2));
            return true;
        } catch (e) {
            console.error(`保存 ${this.fileName} 失败:`, e);
            return false;
        }
    }

    get(key: string): any {
        return this.data[key];
    }

    async set(key: string, value: any) {
        (this.data as any)[key] = value;
        await this.save();
    }

    getAll(): T {
        return this.data;
    }
}

// 具体的数据管理类
export const likes = new class extends DataStore<Record<string, number>> {
    constructor() { super('likes.json'); }
    getCount(folder: string) { return this.get(folder) || 0; }
    increment(folder: string) { this.set(folder, this.getCount(folder) + 1); }
};

export const dislikes = new class extends DataStore<Record<string, number>> {
    constructor() { super('dislikes.json'); }
    getCount(folder: string) { return this.get(folder) || 0; }
    increment(folder: string) { this.set(folder, this.getCount(folder) + 1); }
};

export const favorites = new class extends DataStore<Record<string, string[]>> {
    constructor() { super('favorites.json'); }
    isFavorite(folder: string) { return !!this.get(folder); }
    getCollections(folder: string): string[] { return this.get(folder) || []; }
    async add(folder: string, collection: string) {
        const collections = this.getCollections(folder);
        if (!collections.includes(collection)) {
            collections.push(collection);
            await this.set(folder, collections);
        }
    }
    async remove(folder: string, collection: string) {
        let collections = this.getCollections(folder);
        collections = collections.filter(c => c !== collection);
        if (collections.length === 0) {
            const data = this.getAll();
            delete data[folder];
            await this.save();
        } else {
            await this.set(folder, collections);
        }
    }
    getAllCollections(): {name: string, count: number}[] {
        const data = this.getAll();
        const counts: Record<string, number> = {};
        for (const folder in data) {
            for (const col of data[folder]) {
                counts[col] = (counts[col] || 0) + 1;
            }
        }
        return Object.entries(counts)
            .map(([name, count]) => ({name, count}))
            .sort((a, b) => b.count - a.count);
    }
};

export const openCounts = new class extends DataStore<Record<string, { count: number; lastOpen?: number }>> {
    constructor() { super('openCounts.json'); }
    getCount(folder: string) { return this.get(folder)?.count || 0; }
    getLastOpenTime(folder: string) { return this.get(folder)?.lastOpen || 0; }
    async increment(folder: string) {
        const data = this.get(folder) || { count: 0 };
        data.count++;
        data.lastOpen = Date.now();
        await this.set(folder, data);
    }
};

export const interest = new class extends DataStore<Record<string, string>> {
    constructor() { super('interest.json'); }
    getInterest(folder: string): string { return this.get(folder) || 'all'; }
    async toggleInterest(folder: string, type: string) {
        const current = this.getInterest(folder);
        if (current === type) {
            const data = this.getAll();
            delete data[folder];
            await this.save();
        } else {
            await this.set(folder, type);
        }
    }
};

// 搜索缓存与索引
let folderIndex: Record<string, string> = {};

export function indexAllFolders(folders: string[]) {
    folderIndex = {};
    folders.forEach(f => {
        const name = f.split('/').pop()?.toLowerCase() || '';
        folderIndex[f] = name;
    });
}

export async function initAllData() {
    await likes.init();
    await dislikes.init();
    await favorites.init();
    await openCounts.init();
    await interest.init();
}

export const dataManager = {
    likes,
    dislikes,
    favorites,
    openCounts,
    interest,
    initAllData,
    indexAllFolders,
    get folderIndex() { return folderIndex; }
};
