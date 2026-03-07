const fs = require('fs');
const path = require('path');
const { ipcRenderer } = require('electron');

// 通过同步 IPC 获取数据存储路径
const getAppDataPath = () => {
    try {
        // 尝试通过 IPC 获取，这在 nodeIntegration 开启时有效
        const syncPath = ipcRenderer.sendSync('get-user-data-path-sync');
        if (syncPath && syncPath !== 'get-user-data-path-sync') return syncPath;
    } catch (e) {
        console.warn('无法通过 IPC 获取 paths，尝试环境变量 fallback');
    }
    
    // Fallback: 环境变量或项目根目录
    return process.env.APPDATA || path.join(__dirname, '../../');
};

const CONFIG_FILE = path.join(getAppDataPath(), 'local-movie-browser', 'user-config.json');

const DEFAULT_CONFIG = {
    directoryPaths: [],
    playerPath: '', // 播放器路径，为空表示使用系统默认
    pagination: {

        foldersPerPage: 10
    },
    fixedCollections: [
        { name: '无码', icon: '○', class: 'category-uncensored', text: '无' },
        { name: 'AI去码', icon: '◐', class: 'category-ai-decensored', text: '半' },
        { name: '有码', icon: '●', class: 'category-censored', text: '有' },
        { name: 'd.待删', icon: '🗑️', class: 'category-delete', text: '删' }
    ],
    layoutColumns: 1,
    defaultCollection: '默认收藏夹',
    fileTypes: {
        videos: ['.mp4', '.avi', '.mkv', '.wmv', '.mov', '.flv'],
        images: ['.jpg', '.jpeg', '.png', '.gif', '.webp']
    }
};

class ConfigManager {
    constructor() {
        this.config = this.load();
    }

    load() {
        try {
            if (fs.existsSync(CONFIG_FILE)) {
                const data = fs.readFileSync(CONFIG_FILE, 'utf-8');
                const userConfig = JSON.parse(data);
                
                // 基础合并
                const merged = { ...DEFAULT_CONFIG, ...userConfig };
                
                // UX 补强：确保新的固定分类能自动同步
                if (merged.fixedCollections) {
                    const hasDelete = merged.fixedCollections.some(c => c.name === 'd.待删');
                    if (!hasDelete) {
                        merged.fixedCollections.push({ name: 'd.待删', icon: '🗑️', class: 'category-delete', text: '删' });
                        // 触发一次异步保存
                        setTimeout(() => {
                            this.config = merged;
                            this.save();
                        }, 0);
                    }
                }
                
                return merged;
            }
        } catch (e) {
            console.error('加载配置失败:', e);
        }
        return { ...DEFAULT_CONFIG };
    }

    save() {
        try {
            const dir = path.dirname(CONFIG_FILE);
            if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
            
            fs.writeFileSync(CONFIG_FILE, JSON.stringify(this.config, null, 2), 'utf-8');
            return true;
        } catch (e) {
            console.error('保存配置失败:', e);
            return false;
        }
    }

    get(key) {
        return this.config[key];
    }

    set(key, value) {
        this.config[key] = value;
        this.save();
    }

    getDataFilePath(filename) {
        return path.join(getAppDataPath(), 'local-movie-browser', filename);
    }
}

module.exports = new ConfigManager();
