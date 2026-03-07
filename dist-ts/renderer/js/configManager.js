"use strict";
// renderer/js/configManager.ts
Object.defineProperty(exports, "__esModule", { value: true });
exports.configManager = void 0;
const DEFAULT_CONFIG = {
    directoryPaths: [],
    playerPath: '',
    layoutColumns: 1,
    pagination: {
        foldersPerPage: 10
    },
    fixedCollections: [
        { name: '无码', icon: '○', class: 'category-uncensored', text: '无' },
        { name: 'AI去码', icon: '◐', class: 'category-ai-decensored', text: '半' },
        { name: '有码', icon: '●', class: 'category-censored', text: '有' },
        { name: 'd.待删', icon: '🗑️', class: 'category-delete', text: '删' }
    ],
    defaultCollection: '默认收藏夹',
    fileTypes: {
        videos: ['.mp4', '.avi', '.mkv', '.wmv', '.mov', '.flv'],
        images: ['.jpg', '.jpeg', '.png', '.gif', '.webp']
    }
};
class ConfigManager {
    config = { ...DEFAULT_CONFIG };
    configFilePath = '';
    constructor() {
        // 构造函数中无法执行异步 load，所以提供 init 方法
    }
    async init() {
        const userDataPath = await window.electronAPI.getUserDataPath();
        this.configFilePath = `${userDataPath}/local-movie-browser/user-config.json`.replace(/\/+/g, '/');
        await this.load();
    }
    async load() {
        try {
            if (await window.electronAPI.fs.exists(this.configFilePath)) {
                const data = await window.electronAPI.fs.readFile(this.configFilePath);
                const userConfig = JSON.parse(data);
                this.config = { ...DEFAULT_CONFIG, ...userConfig };
                // 兼容性处理：如果缺少待删分类，自动补全
                const hasDelete = this.config.fixedCollections.some(c => c.name === 'd.待删');
                if (!hasDelete) {
                    this.config.fixedCollections.push({ name: 'd.待删', icon: '🗑️', class: 'category-delete', text: '删' });
                    await this.save();
                }
            }
        }
        catch (e) {
            console.error('加载配置失败:', e);
        }
    }
    async save() {
        try {
            const content = JSON.stringify(this.config, null, 2);
            await window.electronAPI.fs.writeFile(this.configFilePath, content);
            return true;
        }
        catch (e) {
            console.error('保存配置失败:', e);
            return false;
        }
    }
    get(key) {
        return this.config[key];
    }
    async set(key, value) {
        this.config[key] = value;
        await this.save();
    }
    // 获取数据文件路径
    async getDataFilePath(filename) {
        const userDataPath = await window.electronAPI.getUserDataPath();
        return `${userDataPath}/local-movie-browser/${filename}`.replace(/\/+/g, '/');
    }
}
exports.configManager = new ConfigManager();
//# sourceMappingURL=configManager.js.map