const fs = require('fs');
const path = require('path');
const config = require('./config');

// 内部辅助函数：读取文件夹下的本地元数据
function getLocalMetadata(folderPath) {
    const metaPath = path.join(folderPath, config.dataFiles.localMetadataFile);
    try {
        if (fs.existsSync(metaPath)) {
            const data = fs.readFileSync(metaPath, 'utf-8');
            return JSON.parse(data);
        }
    } catch (e) {
        console.error(`读取本地数据失败 [${folderPath}]:`, e);
    }
    return {};
}

// 内部辅助函数：保存元数据到本地
function saveLocalMetadata(folderPath, data) {
    const metaPath = path.join(folderPath, config.dataFiles.localMetadataFile);
    try {
        // 合并现有数据，防止覆盖其他模块的数据
        const existing = getLocalMetadata(folderPath);
        const merged = { ...existing, ...data };
        fs.writeFileSync(metaPath, JSON.stringify(merged, null, 2), 'utf-8');
        return true;
    } catch (e) {
        console.error(`保存本地数据失败 [${folderPath}]:`, e);
        return false;
    }
}

// 收藏数据管理
const favoritesManager = {
    isFavorite(folderPath) {
        const meta = getLocalMetadata(folderPath);
        return meta.favorites && meta.favorites.length > 0;
    },
    
    getCollections(folderPath) {
        const meta = getLocalMetadata(folderPath);
        return meta.favorites || [];
    },
    
    add(folderPath, collectionName) {
        const meta = getLocalMetadata(folderPath);
        const favs = meta.favorites || [];
        if (!favs.includes(collectionName)) {
            favs.push(collectionName);
            saveLocalMetadata(folderPath, { favorites: favs });
        }
    },
    
    remove(folderPath, collectionName) {
        const meta = getLocalMetadata(folderPath);
        let favs = meta.favorites || [];
        favs = favs.filter(c => c !== collectionName);
        saveLocalMetadata(folderPath, { favorites: favs });
    },
    
    // 注意：获取“所有”收藏夹由于去中心化变得耗时，这里可以考虑在扫描时建立缓存
    // 暂时采用空数组，后续由 renderer 在显示时动态统计或由扫描器维护
    getAllCollections() {
        return config.fixedCollections.map(c => c.name); 
    },
    
    getCollectionCount(collectionName) {
        return 0; // 同上，需要全局索引
    }
};

// 点赞数据管理
const likesManager = {
    getCount(folderPath) {
        const meta = getLocalMetadata(folderPath);
        return meta.likes || 0;
    },
    
    increment(folderPath) {
        const meta = getLocalMetadata(folderPath);
        const count = (meta.likes || 0) + 1;
        saveLocalMetadata(folderPath, { likes: count });
    }
};

// 点踩数据管理
const dislikesManager = {
    getCount(folderPath) {
        const meta = getLocalMetadata(folderPath);
        return meta.dislikes || 0;
    },
    
    increment(folderPath) {
        const meta = getLocalMetadata(folderPath);
        const count = (meta.dislikes || 0) + 1;
        saveLocalMetadata(folderPath, { dislikes: count });
    }
};

// 打开次数数据管理
const openCountsManager = {
    getCount(folderPath) {
        const meta = getLocalMetadata(folderPath);
        return meta.openCount || 0;
    },
    
    getLastOpenTime(folderPath) {
        const meta = getLocalMetadata(folderPath);
        return meta.lastOpenTime || 0;
    },
    
    increment(folderPath) {
        const meta = getLocalMetadata(folderPath);
        const count = (meta.openCount || 0) + 1;
        saveLocalMetadata(folderPath, { 
            openCount: count,
            lastOpenTime: Date.now() 
        });
    }
};

// 【核心逻辑】数据迁移：将旧的全局 JSON 数据分配到各个文件夹
function migrateOldData() {
    try {
        console.log('开始检查数据迁移...');
        
        const migrators = [
            { file: config.dataFiles.favorites, key: 'favorites' },
            { file: config.dataFiles.likes, key: 'likes' },
            { file: config.dataFiles.dislikes, key: 'dislikes' },
            { file: config.dataFiles.openCounts, key: 'openCount' }
        ];

        let migratedAny = false;

        migrators.forEach(m => {
            if (fs.existsSync(m.file)) {
                console.log(`正在迁移旧文件: ${m.file}`);
                const raw = fs.readFileSync(m.file, 'utf-8');
                const oldData = JSON.parse(raw);

                Object.keys(oldData).forEach(folderPath => {
                    if (fs.existsSync(folderPath)) {
                        let value = oldData[folderPath];
                        let payload = {};
                        
                        // 特殊处理打开次数的对象结构
                        if (m.key === 'openCount' && typeof value === 'object') {
                            payload.openCount = value.count;
                            payload.lastOpenTime = value.lastOpenTime;
                        } else {
                            payload[m.key] = value;
                        }

                        saveLocalMetadata(folderPath, payload);
                        migratedAny = true;
                    }
                });

                // 迁移完成后重命名旧文件防止重复迁移
                fs.renameSync(m.file, m.file + '.bak');
                console.log(`迁移完成并备份: ${m.file}.bak`);
            }
        });

        if (migratedAny) {
            console.log('数据去中心化迁移成功完成！');
        }
    } catch (e) {
        console.error('迁移过程中出现错误:', e);
    }
}

// 初始化所有数据
function initAllData() {
    migrateOldData();
}

module.exports = {
    favorites: favoritesManager,
    likes: likesManager,
    dislikes: dislikesManager,
    openCounts: openCountsManager,
    initAllData
};

