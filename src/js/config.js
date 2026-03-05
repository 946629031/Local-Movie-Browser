const path = require('path');

// 配置常量
module.exports = {
    // 目录路径（支持多个路径）
    directoryPaths: [
        'H:\\new',
        'G:\\new'
    ],
    
    // 数据文件路径
    dataFiles: {
        output: path.join(__dirname, '../folders.txt'),
        favorites: path.join(__dirname, '../favorites.json'),
        likes: path.join(__dirname, '../likes.json'),
        dislikes: path.join(__dirname, '../dislikes.json'),
        openCounts: path.join(__dirname, '../openCounts.json'),
        localMetadataFile: '.movie_data.json' // 每个文件夹下的本地数据文件
    },
    
    // 分页配置
    pagination: {
        foldersPerPage: 10
    },
    
    // 文件类型
    fileTypes: {
        videos: ['.mp4', '.avi', '.mkv'],
        images: ['.jpg', '.jpeg', '.png', '.gif']
    },
    
    // 固定收藏夹
    fixedCollections: [
        { name: '无码', icon: '○', class: 'category-uncensored', text: '无' },
        { name: 'AI去码', icon: '◐', class: 'category-ai-decensored', text: '半' },
        { name: '有码', icon: '●', class: 'category-censored', text: '有' }
    ],
    
    // 默认收藏夹名称
    defaultCollection: '默认收藏夹'
};

