const fs = require('fs');
const path = require('path');
const dataManager = require('./dataManager');
const config = require('./config');

// 视频名索引：folderPath -> [{ name, base, lower, lowerBase }]
let _videoIndex = new Map();
let _indexedFoldersRef = null;
// 本次搜索中「因视频文件名而命中」的文件夹 -> 原始文件名
let _matchedFiles = new Map();

// 归一化搜索关键词：去首尾引号/空格、转小写、去掉视频扩展名
function normalizeKeyword(keyword) {
    if (typeof keyword !== 'string') return '';

    let normalized = keyword.trim().toLowerCase();
    normalized = normalized.replace(/^["'“”‘’]+|["'“”‘’]+$/g, '').trim();

    const extensions = (config.fileTypes && config.fileTypes.videos) || [];
    let changed = true;
    while (changed && normalized) {
        changed = false;
        for (const ext of extensions) {
            const lowerExt = ext.toLowerCase();
            if (normalized.endsWith(lowerExt)) {
                normalized = normalized.slice(0, -lowerExt.length).trim();
                changed = true;
            }
        }
    }

    return normalized;
}

// 建立/刷新视频文件名索引（每个文件夹只读一次目录，搜索时纯内存比较）
function buildVideoIndex(allFolders) {
    const extensions = new Set(
        ((config.fileTypes && config.fileTypes.videos) || []).map(ext => ext.toLowerCase())
    );
    const folders = Array.isArray(allFolders) ? allFolders : [];
    const index = new Map();

    for (const folder of folders) {
        const videos = [];
        try {
            for (const file of fs.readdirSync(folder)) {
                const ext = path.extname(file).toLowerCase();
                if (!extensions.has(ext)) continue;

                const base = file.slice(0, file.length - ext.length);
                videos.push({
                    name: file,
                    base: base,
                    lower: file.toLowerCase(),
                    lowerBase: base.toLowerCase()
                });
            }
        } catch (error) {
            // 忽略无法读取的文件夹，不影响其他搜索结果
        }
        index.set(folder, videos);
    }

    _videoIndex = index;
    _indexedFoldersRef = folders;
    return index;
}

// 确保索引与当前文件夹列表一致
function ensureVideoIndex(allFolders) {
    if (_indexedFoldersRef !== allFolders) {
        buildVideoIndex(allFolders);
    }
}

// 计算字符按顺序出现的比例，用于文件名模糊匹配
function calculateSubsequenceRatio(text, keyword) {
    if (!keyword) return 0;

    let textIndex = 0;
    let matched = 0;
    for (const char of keyword) {
        const foundIndex = text.indexOf(char, textIndex);
        if (foundIndex !== -1) {
            matched++;
            textIndex = foundIndex + 1;
        }
    }
    return matched / keyword.length;
}

// 计算文件夹内视频文件名与关键词的匹配分，返回最高分及对应文件
function calculateFileNameScore(videos, keywordLower) {
    if (!keywordLower || !videos || videos.length === 0) {
        return { score: 0, file: null };
    }

    let bestScore = 0;
    let bestFile = null;

    for (const video of videos) {
        let score = 0;

        // 完整文件名或去扩展名后的名字与关键词完全一致
        if (video.lower === keywordLower || video.lowerBase === keywordLower) {
            score = 20000;
        } else if (video.lowerBase.startsWith(keywordLower)) {
            score = 15000 + Math.max(0, 200 - video.lowerBase.length);
        } else {
            const matchIndex = video.lowerBase.indexOf(keywordLower);
            if (matchIndex !== -1) {
                score = 12000 + Math.max(0, 200 - matchIndex * 10);
            } else {
                const ratio = calculateSubsequenceRatio(video.lowerBase, keywordLower);
                if (ratio >= 0.6) {
                    score = Math.round(ratio * 1000);
                }
            }
        }

        if (score > bestScore) {
            bestScore = score;
            bestFile = video.name;
        }
    }

    return { score: bestScore, file: bestFile };
}

// 计算文件夹名称与搜索关键词的匹配度
function calculateMatchScore(folderPath, keyword) {
    const keywordLower = normalizeKeyword(keyword);
    if (!keywordLower) return 0;

    const folderName = path.basename(folderPath).toLowerCase();
    const keywordChars = keywordLower.split('');
    let score = 0;

    // --- 🏷️ 标签与演员权重增强 ---
    // 演员完全匹配：加分极高，确保“作品页”效果
    const actors = dataManager.actors.getActors(folderPath);
    if (actors.some(a => a.toLowerCase() === keywordLower)) {
        score += 20000;
    } else if (actors.some(a => a.toLowerCase().includes(keywordLower))) {
        score += 5000;
    }

    // 收藏页/分类匹配：
    const collections = dataManager.favorites.getCollections(folderPath);
    if (collections.some(c => c.toLowerCase() === keywordLower)) {
        score += 15000;
    }
    // -------------------------------------

    // 完全匹配：最高分 10000（保留演员/收藏加分）
    if (folderName === keywordLower) {
        return score + 10000;
    }

    // 开头匹配：高分 8000（保留演员/收藏加分）
    if (folderName.startsWith(keywordLower)) {
        return score + 8000;
    }

    // 提取关键词中的数字序列和字母序列
    const keywordNumbers = keywordLower.match(/\d+/g) || [];
    const keywordLetters = keywordLower.replace(/\d+/g, '').split('').filter(c => c);

    // 检查数字序列匹配（优先匹配连续的数字）
    let numberMatchScore = 0;
    let allNumbersMatched = true;
    let numberMatchPositions = [];
    let matchedNumberCount = 0;

    for (let numStr of keywordNumbers) {
        const numIndex = folderName.indexOf(numStr);
        if (numIndex !== -1) {
            matchedNumberCount++;
            numberMatchScore += 2000;
            numberMatchPositions.push(numIndex);
            numberMatchScore += (folderName.length - numIndex) * 20;
        } else {
            allNumbersMatched = false;
        }
    }

    // 如果所有数字都匹配，额外大幅加分
    if (allNumbersMatched && keywordNumbers.length > 0) {
        numberMatchScore += 5000;
        if (numberMatchPositions.length > 1) {
            const positionsDiff = numberMatchPositions[numberMatchPositions.length - 1] - numberMatchPositions[0];
            if (positionsDiff < 20) {
                numberMatchScore += 2000;
            }
        }
    } else if (keywordNumbers.length > 0) {
        const numberMatchRatio = matchedNumberCount / keywordNumbers.length;
        numberMatchScore = numberMatchScore * numberMatchRatio * 0.3;
    }

    score += numberMatchScore;

    // 检查字母序列匹配
    let letterMatchScore = 0;
    if (keywordLetters.length > 0) {
        let folderIndex = 0;
        let matchedLetters = 0;
        let firstLetterIndex = -1;
        let totalDistance = 0;
        let prevIndex = -1;

        for (let i = 0; i < keywordLetters.length; i++) {
            const char = keywordLetters[i];
            const foundIndex = folderName.indexOf(char, folderIndex);
            if (foundIndex !== -1) {
                matchedLetters++;
                if (firstLetterIndex === -1) {
                    firstLetterIndex = foundIndex;
                }
                if (prevIndex !== -1) {
                    const distance = foundIndex - prevIndex;
                    totalDistance += distance;
                    if (distance <= 2) {
                        letterMatchScore += 100;
                    } else if (distance <= 5) {
                        letterMatchScore += 50;
                    }
                }
                prevIndex = foundIndex;
                folderIndex = foundIndex + 1;
            }
        }

        const letterMatchRatio = matchedLetters / keywordLetters.length;
        letterMatchScore += letterMatchRatio * 500;

        if (firstLetterIndex !== -1) {
            letterMatchScore += (folderName.length - firstLetterIndex) * 5;
        }

        if (matchedLetters === keywordLetters.length && totalDistance < keywordLetters.length * 3) {
            letterMatchScore += 1000;
        }
    }

    score += letterMatchScore;

    // 包含完整关键词匹配
    if (folderName.includes(keywordLower)) {
        score += 3000;
        const index = folderName.indexOf(keywordLower);
        score += (folderName.length - index) * 20;
    }

    // 模糊匹配：检查所有字符顺序是否匹配
    let folderIndex = 0;
    let matchedChars = 0;
    let firstMatchIndex = -1;
    let charDistances = [];
    let prevCharIndex = -1;

    for (let i = 0; i < keywordChars.length; i++) {
        const char = keywordChars[i];
        const foundIndex = folderName.indexOf(char, folderIndex);
        if (foundIndex !== -1) {
            matchedChars++;
            if (firstMatchIndex === -1) {
                firstMatchIndex = foundIndex;
            }
            if (prevCharIndex !== -1) {
                const distance = foundIndex - prevCharIndex;
                charDistances.push(distance);
                if (distance === 1) {
                    score += 50;
                } else if (distance <= 3) {
                    score += 20;
                }
            }
            prevCharIndex = foundIndex;
            folderIndex = foundIndex + 1;
        }
    }

    const matchRatio = matchedChars / keywordChars.length;
    score += matchRatio * 300;

    if (firstMatchIndex !== -1) {
        score += (folderName.length - firstMatchIndex) * 10;
    }

    if (charDistances.length > 0) {
        const avgDistance = charDistances.reduce((a, b) => a + b, 0) / charDistances.length;
        if (avgDistance < 2) {
            score += 500;
        } else if (avgDistance < 5) {
            score += 200;
        }
    }

    return score;
}

// 搜索文件夹（同时匹配文件夹名和文件夹内的视频文件名）
function searchFolders(allFolders, keyword) {
    const keywordLower = normalizeKeyword(keyword);
    _matchedFiles = new Map();

    if (!keywordLower || !Array.isArray(allFolders) || allFolders.length === 0) {
        return [];
    }

    ensureVideoIndex(allFolders);

    const foldersWithScore = allFolders.map(folder => {
        const folderScore = calculateMatchScore(folder, keywordLower);
        const { score: fileScore, file } = calculateFileNameScore(
            _videoIndex.get(folder) || [],
            keywordLower
        );

        // 视频文件名的命中优先于文件夹名的模糊/数字噪声匹配
        if (fileScore > 0 && fileScore >= folderScore) {
            _matchedFiles.set(folder, file);
        }

        return {
            path: folder,
            score: Math.max(folderScore, fileScore)
        };
    });

    return foldersWithScore
        .filter(item => item.score > 0)
        .sort((a, b) => b.score - a.score)
        .map(item => item.path);
}

// 获取本次搜索中命中该文件夹的视频文件名（没有则为 null）
function getMatchedFileName(folderPath) {
    return _matchedFiles.get(folderPath) || null;
}

module.exports = {
    normalizeKeyword,
    buildVideoIndex,
    calculateMatchScore,
    searchFolders,
    getMatchedFileName
};
