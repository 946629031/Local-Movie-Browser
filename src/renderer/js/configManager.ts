// renderer/js/configManager.ts

export interface AppConfig {
    directoryPaths: string[];
    playerPath: string;
    layoutColumns: number;
    pagination: {
        foldersPerPage: number;
    };
    fixedCollections: Array<{
        name: string;
        icon: string;
        class: string;
        text: string;
    }>;
    defaultCollection: string;
    fileTypes: {
        videos: string[];
        images: string[];
    };
}

const DEFAULT_CONFIG: AppConfig = {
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
    private config: AppConfig = { ...DEFAULT_CONFIG };
    private configFilePath: string = '';

    constructor() {
        // 构造函数中无法执行异步 load，所以提供 init 方法
    }

    async init() {
        const userDataPath = await window.electronAPI.getUserDataPath();
        this.configFilePath = `${userDataPath}/local-movie-browser/user-config.json`.replace(/\/+/g, '/');
        await this.load();
    }

    private async load() {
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
        } catch (e) {
            console.error('加载配置失败:', e);
        }
    }

    async save() {
        try {
            const content = JSON.stringify(this.config, null, 2);
            await window.electronAPI.fs.writeFile(this.configFilePath, content);
            return true;
        } catch (e) {
            console.error('保存配置失败:', e);
            return false;
        }
    }

    get<K extends keyof AppConfig>(key: K): AppConfig[K] {
        return this.config[key];
    }

    async set<K extends keyof AppConfig>(key: K, value: AppConfig[K]) {
        this.config[key] = value;
        await this.save();
    }

    // 获取数据文件路径
    async getDataFilePath(filename: string): Promise<string> {
        const userDataPath = await window.electronAPI.getUserDataPath();
        return `${userDataPath}/local-movie-browser/${filename}`.replace(/\/+/g, '/');
    }
}

export const configManager = new ConfigManager();
