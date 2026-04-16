const configManager = require('./configManager');

// 导出动态配置
module.exports = {
    // 动态获取扫描路径
    get directoryPaths() {
        return configManager.get('directoryPaths');
    },
    set directoryPaths(value) {
        configManager.set('directoryPaths', value);
    },

    // 播放器路径
    get playerPath() {
        return configManager.get('playerPath');
    },
    set playerPath(value) {
        configManager.set('playerPath', value);
    },
    
    // 数据文件路径（从 userData 目录获取）

    dataFiles: {
        get output() { return configManager.getDataFilePath('folders.txt'); },
        get favorites() { return configManager.getDataFilePath('favorites.json'); },
        get likes() { return configManager.getDataFilePath('likes.json'); },
        get dislikes() { return configManager.getDataFilePath('dislikes.json'); },
        get openCounts() { return configManager.getDataFilePath('openCounts.json'); },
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
    set fixedCollections(value) {
        configManager.set('fixedCollections', value);
    },
    
    // 默认收藏夹名称
    get defaultCollection() {
        return configManager.get('defaultCollection');
    },
    
    // 布局列数
    get layoutColumns() {
        return configManager.get('layoutColumns');
    },
    set layoutColumns(value) {
        configManager.set('layoutColumns', value);
    },

    // 暴露保存方法
    save() {
        return configManager.save();
    }
};
