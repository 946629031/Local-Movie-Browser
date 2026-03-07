"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.config = void 0;
// renderer/js/config.ts
const configManager_1 = require("./configManager");
exports.config = {
    // 动态获取扫描路径
    get directoryPaths() {
        return configManager_1.configManager.get('directoryPaths');
    },
    set directoryPaths(value) {
        configManager_1.configManager.set('directoryPaths', value);
    },
    // 播放器路径
    get playerPath() {
        return configManager_1.configManager.get('playerPath');
    },
    set playerPath(value) {
        configManager_1.configManager.set('playerPath', value);
    },
    // 布局列数
    get layoutColumns() {
        return configManager_1.configManager.get('layoutColumns');
    },
    set layoutColumns(value) {
        configManager_1.configManager.set('layoutColumns', value);
    },
    // 数据文件路径 (这些现在是动态获取的)
    dataFiles: {
        get output() { return 'folders.txt'; }, // 占位，之后在 dataManager 中动态获取
        get favorites() { return 'favorites.json'; },
        get likes() { return 'likes.json'; },
        get dislikes() { return 'dislikes.json'; },
        get openCounts() { return 'openCounts.json'; },
        localMetadataFile: '.movie_data.json'
    },
    // 分页配置
    get pagination() {
        return configManager_1.configManager.get('pagination');
    },
    // 文件类型
    get fileTypes() {
        return configManager_1.configManager.get('fileTypes');
    },
    // 固定收藏夹
    get fixedCollections() {
        return configManager_1.configManager.get('fixedCollections');
    },
    set fixedCollections(value) {
        configManager_1.configManager.set('fixedCollections', value);
    },
    // 默认收藏夹名称
    get defaultCollection() {
        return configManager_1.configManager.get('defaultCollection');
    },
    // 暴露初始化和保存方法
    async init() {
        await configManager_1.configManager.init();
    },
    save() {
        return configManager_1.configManager.save();
    }
};
//# sourceMappingURL=config.js.map