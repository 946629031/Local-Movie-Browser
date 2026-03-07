// renderer/js/config.ts
import { configManager, AppConfig } from './configManager';

export const config = {
    // 动态获取扫描路径
    get directoryPaths(): string[] {
        return configManager.get('directoryPaths');
    },
    set directoryPaths(value: string[]) {
        configManager.set('directoryPaths', value);
    },

    // 播放器路径
    get playerPath(): string {
        return configManager.get('playerPath');
    },
    set playerPath(value: string) {
        configManager.set('playerPath', value);
    },
    
    // 布局列数
    get layoutColumns(): number {
        return configManager.get('layoutColumns');
    },
    set layoutColumns(value: number) {
        configManager.set('layoutColumns', value);
    },

    // 数据文件路径 (这些现在是动态获取的)
    dataFiles: {
        get output(): string { return 'folders.txt'; }, // 占位，之后在 dataManager 中动态获取
        get favorites(): string { return 'favorites.json'; },
        get likes(): string { return 'likes.json'; },
        get dislikes(): string { return 'dislikes.json'; },
        get openCounts(): string { return 'openCounts.json'; },
        localMetadataFile: '.movie_data.json'
    },
    
    // 分页配置
    get pagination() {
        return configManager.get('pagination');
    },
    
    // 文件类型
    get fileTypes() {
        return configManager.get('fileTypes');
    },
    
    // 固定收藏夹
    get fixedCollections() {
        return configManager.get('fixedCollections');
    },
    set fixedCollections(value: any) {
        configManager.set('fixedCollections', value);
    },
    
    // 默认收藏夹名称
    get defaultCollection(): string {
        return configManager.get('defaultCollection');
    },

    // 暴露初始化和保存方法
    async init() {
        await configManager.init();
    },

    save() {
        return configManager.save();
    }
};
