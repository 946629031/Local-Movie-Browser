const fs = require('fs');
const path = require('path');
const config = require('./config');

// 全局元数据缓存（内存索引）
let _fullCache = new Map(); // folderPath -> metadata object
let _collectionsCache = new Map(); // collectionName -> count
let _actorsCache = new Map(); // actorName -> count

// 内部辅助函数：读取文件夹下的本地元数据
function getLocalMetadata(folderPath) {
    // 优先从缓存读取
    if (_fullCache.has(folderPath)) {
        return _fullCache.get(folderPath);
    }

    let meta = {};
    const metaPath = path.join(folderPath, config.dataFiles.localMetadataFile);
    try {
        if (fs.existsSync(metaPath)) {
            const data = fs.readFileSync(metaPath, 'utf-8');
            meta = JSON.parse(data);
        }
        // 注入创建时间用于排序
        const stats = fs.statSync(folderPath);
        meta.birthtimeMs = stats.birthtimeMs || stats.ctimeMs;
    } catch (e) {
        console.error(`读取数据或状态失败 [${folderPath}]:`, e);
    }
    _fullCache.set(folderPath, meta);
    return meta;
}

// 内部辅助函数：保存元数据到本地并更新缓存
function saveLocalMetadata(folderPath, data) {
    const metaPath = path.join(folderPath, config.dataFiles.localMetadataFile);
    try {
        const existing = getLocalMetadata(folderPath);
        const merged = { ...existing, ...data };
        
        // 写入磁盘
        fs.writeFileSync(metaPath, JSON.stringify(merged, null, 2), 'utf-8');
        
        // 更新内存缓存
        _fullCache.set(folderPath, merged);
        
        // 如果涉及收藏夹变更，需重新计算标签统计（简单处理：置为失效并在下次展示时重建，或增量更新）
        // 这里采用增量更新逻辑
        if (data.favorites) {
            // 重新索引所有标签统计
            rebuildCollectionsCache();
        }
        
        if (data.actors) {
            // 重新索引演员统计
            rebuildActorsCache();
        }
        
        return true;
    } catch (e) {
        console.error(`保存本地数据失败 [${folderPath}]:`, e);
        return false;
    }
}

// 构建收藏标签统计缓存
function rebuildCollectionsCache() {
    _collectionsCache.clear();
    _fullCache.forEach((meta) => {
        if (meta.favorites) {
            meta.favorites.forEach(c => {
                _collectionsCache.set(c, (_collectionsCache.get(c) || 0) + 1);
            });
        }
    });
}

// 构建演员标签统计缓存
function rebuildActorsCache() {
    _actorsCache.clear();
    _fullCache.forEach((meta) => {
        if (meta.actors) {
            meta.actors.forEach(a => {
                _actorsCache.set(a, (_actorsCache.get(a) || 0) + 1);
            });
        }
    });
}

// 核心改进：扫描影片时一次性索引所有数据
function indexAllFolders(folders) {
    console.log(`正在索引 ${folders.length} 个文件夹的数据...`);
    _fullCache.clear();
    folders.forEach(folder => {
        getLocalMetadata(folder); // 这会填充 _fullCache
    });
    rebuildCollectionsCache();
    rebuildActorsCache();
    console.log('索引构建完成。');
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
        if (favs.includes(collectionName)) {
            favs = favs.filter(c => c !== collectionName);
            saveLocalMetadata(folderPath, { favorites: favs });
        }
    },
    
    getAllCollections() {
        const collections = new Set(config.fixedCollections.map(c => c.name));
        _collectionsCache.forEach((count, name) => collections.add(name));
        return Array.from(collections);
    },
    
    getCollectionCount(collectionName) {
        return _collectionsCache.get(collectionName) || 0;
    },

    // 全局重命名标签
    renameCollection(oldName, newName, allFolders) {
        if (!oldName || !newName || oldName === newName) return;
        console.log(`正在将标签 [${oldName}] 重命名为 [${newName}]...`);
        
        allFolders.forEach(folder => {
            const meta = getLocalMetadata(folder);
            if (meta.favorites && meta.favorites.includes(oldName)) {
                let favs = meta.favorites.map(c => c === oldName ? newName : c);
                // 去重
                favs = Array.from(new Set(favs));
                saveLocalMetadata(folder, { favorites: favs });
            }
        });
        
        rebuildCollectionsCache();
        console.log('重命名完成。');
    }
};

// 演员数据管理
const actorsManager = {
    getActors(folderPath) {
        const meta = getLocalMetadata(folderPath);
        return meta.actors || [];
    },
    
    add(folderPath, actorName) {
        const meta = getLocalMetadata(folderPath);
        const actors = meta.actors || [];
        if (!actors.includes(actorName)) {
            actors.push(actorName);
            saveLocalMetadata(folderPath, { actors: actors });
        }
    },
    
    remove(folderPath, actorName) {
        const meta = getLocalMetadata(folderPath);
        let actors = meta.actors || [];
        if (actors.includes(actorName)) {
            actors = actors.filter(a => a !== actorName);
            saveLocalMetadata(folderPath, { actors: actors });
        }
    },
    
    getAllActors() {
        const actors = new Set();
        _actorsCache.forEach((count, name) => actors.add(name));
        return Array.from(actors);
    },
    
    getActorCount(actorName) {
        return _actorsCache.get(actorName) || 0;
    },

    // 全局重命名演员
    renameActor(oldName, newName, allFolders) {
        if (!oldName || !newName || oldName === newName) return;
        console.log(`正在将演员 [${oldName}] 重命名为 [${newName}]...`);
        
        allFolders.forEach(folder => {
            const meta = getLocalMetadata(folder);
            if (meta.actors && meta.actors.includes(oldName)) {
                let actors = meta.actors.map(a => a === oldName ? newName : a);
                // 去重
                actors = Array.from(new Set(actors));
                saveLocalMetadata(folder, { actors: actors });
            }
        });
        
        rebuildActorsCache();
        console.log('重命名完成。');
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

// 视频网页链接管理（按文件夹 + 视频文件名存储）
const videoLinksManager = {
    get(folderPath, videoName) {
        const meta = getLocalMetadata(folderPath);
        return (meta.videoLinks && meta.videoLinks[videoName]) || '';
    },

    set(folderPath, videoName, url) {
        const meta = getLocalMetadata(folderPath);
        const links = { ...(meta.videoLinks || {}) };
        if (url) {
            links[videoName] = url;
        } else {
            delete links[videoName];
        }
        saveLocalMetadata(folderPath, { videoLinks: links });
    },

    clear(folderPath, videoName) {
        this.set(folderPath, videoName, '');
    }
};

// 兴趣偏好管理 (感兴趣/不感兴趣)
const interestManager = {
    getInterest(folderPath) {
        const meta = getLocalMetadata(folderPath);
        return meta.interest || null; // 'interested', 'not-interested', null
    },
    
    setInterest(folderPath, value) {
        if (!['interested', 'not-interested', 'no-image', null].includes(value)) return;
        saveLocalMetadata(folderPath, { interest: value });
    }
};

// 工具方法
const utilsManager = {
    getBirthtime(folderPath) {
        const meta = getLocalMetadata(folderPath);
        return meta.birthtimeMs || 0;
    }
};

// 数据迁移
function migrateOldData() {
    try {
        const migrators = [
            { file: config.dataFiles.favorites, key: 'favorites' },
            { file: config.dataFiles.likes, key: 'likes' },
            { file: config.dataFiles.dislikes, key: 'dislikes' },
            { file: config.dataFiles.openCounts, key: 'openCount' }
        ];

        migrators.forEach(m => {
            if (fs.existsSync(m.file)) {
                console.log(`正在迁移旧文件: ${m.file}`);
                const raw = fs.readFileSync(m.file, 'utf-8');
                const oldData = JSON.parse(raw);

                Object.keys(oldData).forEach(folderPath => {
                    if (fs.existsSync(folderPath)) {
                        let value = oldData[folderPath];
                        let payload = {};
                        if (m.key === 'openCount' && typeof value === 'object') {
                            payload.openCount = value.count;
                            payload.lastOpenTime = value.lastOpenTime;
                        } else {
                            payload[m.key] = value;
                        }
                        saveLocalMetadata(folderPath, payload);
                    }
                });
                fs.renameSync(m.file, m.file + '.bak');
            }
        });
    } catch (e) {
        console.error('迁移错误:', e);
    }
}

function initAllData() {
    migrateOldData();
}

module.exports = {
    favorites: favoritesManager,
    actors: actorsManager,
    likes: likesManager,
    dislikes: dislikesManager,
    openCounts: openCountsManager,
    videoLinks: videoLinksManager,
    interest: interestManager,
    utils: utilsManager,
    initAllData,
    indexAllFolders // 导出索引函数
};

