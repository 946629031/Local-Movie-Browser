const fs = require('fs');
const config = require('./config');

// 数据存储
let favoritesData = {};
let likesData = {};
let dislikesData = {};
let openCountsData = {};

// 收藏数据管理
const favoritesManager = {
    load() {
        try {
            if (fs.existsSync(config.dataFiles.favorites)) {
                const data = fs.readFileSync(config.dataFiles.favorites, 'utf-8');
                favoritesData = JSON.parse(data);
            } else {
                favoritesData = {};
            }
        } catch (error) {
            console.error('加载收藏数据失败:', error);
            favoritesData = {};
        }
    },
    
    save() {
        try {
            fs.writeFileSync(config.dataFiles.favorites, JSON.stringify(favoritesData, null, 2), 'utf-8');
        } catch (error) {
            console.error('保存收藏数据失败:', error);
        }
    },
    
    isFavorite(folderPath) {
        return favoritesData[folderPath] && favoritesData[folderPath].length > 0;
    },
    
    getCollections(folderPath) {
        return favoritesData[folderPath] || [];
    },
    
    add(folderPath, collectionName) {
        if (!favoritesData[folderPath]) {
            favoritesData[folderPath] = [];
        }
        if (!favoritesData[folderPath].includes(collectionName)) {
            favoritesData[folderPath].push(collectionName);
            this.save();
        }
    },
    
    remove(folderPath, collectionName) {
        if (favoritesData[folderPath]) {
            favoritesData[folderPath] = favoritesData[folderPath].filter(c => c !== collectionName);
            if (favoritesData[folderPath].length === 0) {
                delete favoritesData[folderPath];
            }
            this.save();
        }
    },
    
    getAllCollections() {
        const collections = new Set();
        Object.values(favoritesData).forEach(collectionsList => {
            collectionsList.forEach(c => collections.add(c));
        });
        return Array.from(collections).sort();
    },
    
    getCollectionCount(collectionName) {
        let count = 0;
        Object.values(favoritesData).forEach(collectionsList => {
            if (collectionsList.includes(collectionName)) {
                count++;
            }
        });
        return count;
    },
    
    getData() {
        return favoritesData;
    }
};

// 点赞数据管理
const likesManager = {
    load() {
        try {
            if (fs.existsSync(config.dataFiles.likes)) {
                const data = fs.readFileSync(config.dataFiles.likes, 'utf-8');
                likesData = JSON.parse(data);
            } else {
                likesData = {};
            }
        } catch (error) {
            console.error('加载点赞数据失败:', error);
            likesData = {};
        }
    },
    
    save() {
        try {
            const sortedEntries = Object.entries(likesData).sort((a, b) => b[1] - a[1]);
            const sortedData = {};
            sortedEntries.forEach(([key, value]) => {
                sortedData[key] = value;
            });
            fs.writeFileSync(config.dataFiles.likes, JSON.stringify(sortedData, null, 2), 'utf-8');
        } catch (error) {
            console.error('保存点赞数据失败:', error);
        }
    },
    
    getCount(folderPath) {
        return likesData[folderPath] || 0;
    },
    
    increment(folderPath) {
        if (!likesData[folderPath]) {
            likesData[folderPath] = 0;
        }
        likesData[folderPath]++;
        this.save();
    },
    
    getData() {
        return likesData;
    }
};

// 点踩数据管理
const dislikesManager = {
    load() {
        try {
            if (fs.existsSync(config.dataFiles.dislikes)) {
                const data = fs.readFileSync(config.dataFiles.dislikes, 'utf-8');
                dislikesData = JSON.parse(data);
            } else {
                dislikesData = {};
            }
        } catch (error) {
            console.error('加载点踩数据失败:', error);
            dislikesData = {};
        }
    },
    
    save() {
        try {
            const sortedEntries = Object.entries(dislikesData).sort((a, b) => b[1] - a[1]);
            const sortedData = {};
            sortedEntries.forEach(([key, value]) => {
                sortedData[key] = value;
            });
            fs.writeFileSync(config.dataFiles.dislikes, JSON.stringify(sortedData, null, 2), 'utf-8');
        } catch (error) {
            console.error('保存点踩数据失败:', error);
        }
    },
    
    getCount(folderPath) {
        return dislikesData[folderPath] || 0;
    },
    
    increment(folderPath) {
        if (!dislikesData[folderPath]) {
            dislikesData[folderPath] = 0;
        }
        dislikesData[folderPath]++;
        this.save();
    },
    
    getData() {
        return dislikesData;
    }
};

// 打开次数数据管理
const openCountsManager = {
    load() {
        try {
            if (fs.existsSync(config.dataFiles.openCounts)) {
                const data = fs.readFileSync(config.dataFiles.openCounts, 'utf-8');
                const parsedData = JSON.parse(data);
                // 兼容旧数据格式：如果是数字，转换为新格式
                openCountsData = {};
                Object.keys(parsedData).forEach(folderPath => {
                    const value = parsedData[folderPath];
                    if (typeof value === 'number') {
                        // 旧格式：只有数字，转换为新格式
                        openCountsData[folderPath] = {
                            count: value,
                            lastOpenTime: 0 // 旧数据没有时间戳，设为0
                        };
                    } else {
                        // 新格式：对象 {count, lastOpenTime}
                        openCountsData[folderPath] = value;
                    }
                });
            } else {
                openCountsData = {};
            }
        } catch (error) {
            console.error('加载打开次数数据失败:', error);
            openCountsData = {};
        }
    },
    
    save() {
        try {
            fs.writeFileSync(config.dataFiles.openCounts, JSON.stringify(openCountsData, null, 2), 'utf-8');
        } catch (error) {
            console.error('保存打开次数数据失败:', error);
        }
    },
    
    getCount(folderPath) {
        const data = openCountsData[folderPath];
        if (!data) return 0;
        return typeof data === 'number' ? data : data.count || 0;
    },
    
    getLastOpenTime(folderPath) {
        const data = openCountsData[folderPath];
        if (!data) return 0;
        return typeof data === 'number' ? 0 : (data.lastOpenTime || 0);
    },
    
    increment(folderPath) {
        if (!openCountsData[folderPath]) {
            openCountsData[folderPath] = {
                count: 0,
                lastOpenTime: 0
            };
        } else if (typeof openCountsData[folderPath] === 'number') {
            // 兼容旧格式
            openCountsData[folderPath] = {
                count: openCountsData[folderPath],
                lastOpenTime: 0
            };
        }
        openCountsData[folderPath].count++;
        openCountsData[folderPath].lastOpenTime = Date.now();
        this.save();
    },
    
    getData() {
        return openCountsData;
    }
};

// 初始化所有数据
function initAllData() {
    favoritesManager.load();
    likesManager.load();
    dislikesManager.load();
    openCountsManager.load();
}

module.exports = {
    favorites: favoritesManager,
    likes: likesManager,
    dislikes: dislikesManager,
    openCounts: openCountsManager,
    initAllData
};

