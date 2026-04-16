const path = require('path');
const dataManager = require('./dataManager');

// 计算文件夹名称与搜索关键词的匹配度
function calculateMatchScore(folderPath, keyword) {
    if (!keyword || keyword.trim() === '') return 0;
    
    const folderName = path.basename(folderPath).toLowerCase();
    const keywordLower = keyword.toLowerCase().trim();
    const keywordChars = keywordLower.split('');
    let score = 0;
    
    // --- 🏷️ 标签与演员权重增强 (本次新增) ---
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

    // 完全匹配：最高分 10000
    if (folderName === keywordLower) {
        return 10000;
    }
    
    // 开头匹配：高分 8000
    if (folderName.startsWith(keywordLower)) {
        return 8000;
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

// 搜索文件夹
function searchFolders(allFolders, keyword) {
    if (!keyword || keyword.trim() === '') {
        return [];
    }
    
    const foldersWithScore = allFolders.map(folder => ({
        path: folder,
        score: calculateMatchScore(folder, keyword)
    }));
    
    return foldersWithScore
        .filter(item => item.score > 0)
        .sort((a, b) => b.score - a.score)
        .map(item => item.path);
}

module.exports = {
    calculateMatchScore,
    searchFolders
};

