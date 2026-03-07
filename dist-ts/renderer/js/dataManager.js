"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.dataManager = exports.interest = exports.openCounts = exports.favorites = exports.dislikes = exports.likes = exports.DataStore = void 0;
exports.indexAllFolders = indexAllFolders;
exports.initAllData = initAllData;
// renderer/js/dataManager.ts
const configManager_1 = require("./configManager");
class DataStore {
    fileName;
    data = {};
    filePath = '';
    constructor(fileName) {
        this.fileName = fileName;
    }
    async init() {
        this.filePath = await configManager_1.configManager.getDataFilePath(this.fileName);
        await this.load();
    }
    async load() {
        try {
            if (await window.electronAPI.fs.exists(this.filePath)) {
                const content = await window.electronAPI.fs.readFile(this.filePath);
                this.data = JSON.parse(content);
            }
        }
        catch (e) {
            console.error(`加载 ${this.fileName} 失败:`, e);
            this.data = {};
        }
    }
    async save() {
        try {
            await window.electronAPI.fs.writeFile(this.filePath, JSON.stringify(this.data, null, 2));
            return true;
        }
        catch (e) {
            console.error(`保存 ${this.fileName} 失败:`, e);
            return false;
        }
    }
    get(key) {
        return this.data[key];
    }
    async set(key, value) {
        this.data[key] = value;
        await this.save();
    }
    getAll() {
        return this.data;
    }
}
exports.DataStore = DataStore;
// 具体的数据管理类
exports.likes = new class extends DataStore {
    constructor() { super('likes.json'); }
    getCount(folder) { return this.get(folder) || 0; }
    increment(folder) { this.set(folder, this.getCount(folder) + 1); }
};
exports.dislikes = new class extends DataStore {
    constructor() { super('dislikes.json'); }
    getCount(folder) { return this.get(folder) || 0; }
    increment(folder) { this.set(folder, this.getCount(folder) + 1); }
};
exports.favorites = new class extends DataStore {
    constructor() { super('favorites.json'); }
    isFavorite(folder) { return !!this.get(folder); }
    getCollections(folder) { return this.get(folder) || []; }
    async add(folder, collection) {
        const collections = this.getCollections(folder);
        if (!collections.includes(collection)) {
            collections.push(collection);
            await this.set(folder, collections);
        }
    }
    async remove(folder, collection) {
        let collections = this.getCollections(folder);
        collections = collections.filter(c => c !== collection);
        if (collections.length === 0) {
            const data = this.getAll();
            delete data[folder];
            await this.save();
        }
        else {
            await this.set(folder, collections);
        }
    }
    getAllCollections() {
        const data = this.getAll();
        const counts = {};
        for (const folder in data) {
            for (const col of data[folder]) {
                counts[col] = (counts[col] || 0) + 1;
            }
        }
        return Object.entries(counts)
            .map(([name, count]) => ({ name, count }))
            .sort((a, b) => b.count - a.count);
    }
};
exports.openCounts = new class extends DataStore {
    constructor() { super('openCounts.json'); }
    getCount(folder) { return this.get(folder)?.count || 0; }
    getLastOpenTime(folder) { return this.get(folder)?.lastOpen || 0; }
    async increment(folder) {
        const data = this.get(folder) || { count: 0 };
        data.count++;
        data.lastOpen = Date.now();
        await this.set(folder, data);
    }
};
exports.interest = new class extends DataStore {
    constructor() { super('interest.json'); }
    getInterest(folder) { return this.get(folder) || 'all'; }
    async toggleInterest(folder, type) {
        const current = this.getInterest(folder);
        if (current === type) {
            const data = this.getAll();
            delete data[folder];
            await this.save();
        }
        else {
            await this.set(folder, type);
        }
    }
};
// 搜索缓存与索引
let folderIndex = {};
function indexAllFolders(folders) {
    folderIndex = {};
    folders.forEach(f => {
        const name = f.split('/').pop()?.toLowerCase() || '';
        folderIndex[f] = name;
    });
}
async function initAllData() {
    await exports.likes.init();
    await exports.dislikes.init();
    await exports.favorites.init();
    await exports.openCounts.init();
    await exports.interest.init();
}
exports.dataManager = {
    likes: exports.likes,
    dislikes: exports.dislikes,
    favorites: exports.favorites,
    openCounts: exports.openCounts,
    interest: exports.interest,
    initAllData,
    indexAllFolders,
    get folderIndex() { return folderIndex; }
};
//# sourceMappingURL=dataManager.js.map