const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');  // 引入 Node.js child_process 模块

const directoryPath = 'H:\\new';  // 修改为你要搜索的目录
const outputFile = path.join(__dirname, 'folders.txt');  // 输出文件路径
const favoritesFile = path.join(__dirname, 'favorites.json');  // 收藏数据文件
const likesFile = path.join(__dirname, 'likes.json');  // 点赞数据文件
const dislikesFile = path.join(__dirname, 'dislikes.json');  // 点踩数据文件
const openCountsFile = path.join(__dirname, 'openCounts.json');  // 打开次数数据文件
let currentPage = 0;  // 当前分页页数
const foldersPerPage = 10;  // 每页展示的文件夹数
let totalPages = 0;  // 总页数
let imagesToDisplay = [];  // 当前文件夹内的所有图片
let currentImageIndex = 0;  // 当前展示的图片索引
let paginationDiv = null;  // 分页按钮容器
let allFolders = [];  // 存储所有文件夹列表
let paginationButtons = [];  // 存储分页按钮引用
let searchBar = null;  // 搜索栏容器
let searchKeyword = '';  // 当前搜索关键词
let filteredFolders = [];  // 搜索过滤后的文件夹列表
let favoritesData = {};  // 收藏数据 {folderPath: [collection1, collection2, ...]}
let likesData = {};  // 点赞数据 {folderPath: count}
let dislikesData = {};  // 点踩数据 {folderPath: count}
let openCountsData = {};  // 打开次数数据 {folderPath: count}
let sortMode = 'likes';  // 排序模式：'default' 或 'likes'，默认按点赞排序
let likeSortMode = 'likes';  // 点赞排序子模式：'likes' 或 'dislikes'

// 加载收藏数据
function loadFavorites() {
    try {
        if (fs.existsSync(favoritesFile)) {
            const data = fs.readFileSync(favoritesFile, 'utf-8');
            favoritesData = JSON.parse(data);
        } else {
            favoritesData = {};
        }
    } catch (error) {
        console.error('加载收藏数据失败:', error);
        favoritesData = {};
    }
}

// 保存收藏数据
function saveFavorites() {
    try {
        fs.writeFileSync(favoritesFile, JSON.stringify(favoritesData, null, 2), 'utf-8');
    } catch (error) {
        console.error('保存收藏数据失败:', error);
    }
}

// 加载点赞数据
function loadLikes() {
    try {
        if (fs.existsSync(likesFile)) {
            const data = fs.readFileSync(likesFile, 'utf-8');
            likesData = JSON.parse(data);
        } else {
            likesData = {};
        }
    } catch (error) {
        console.error('加载点赞数据失败:', error);
        likesData = {};
    }
}

// 保存点赞数据（按点赞数排序）
function saveLikes() {
    try {
        // 将对象转换为数组，按点赞数降序排序
        const sortedEntries = Object.entries(likesData).sort((a, b) => {
            return b[1] - a[1];  // 按点赞数降序
        });
        
        // 转换回对象（保持排序）
        const sortedLikesData = {};
        sortedEntries.forEach(([key, value]) => {
            sortedLikesData[key] = value;
        });
        
        fs.writeFileSync(likesFile, JSON.stringify(sortedLikesData, null, 2), 'utf-8');
    } catch (error) {
        console.error('保存点赞数据失败:', error);
    }
}

// 获取文件夹的点赞数
function getLikeCount(folderPath) {
    return likesData[folderPath] || 0;
}

// 点赞文件夹
function likeFolder(folderPath, event) {
    if (event) {
        event.stopPropagation();  // 阻止事件冒泡
    }
    
    if (!likesData[folderPath]) {
        likesData[folderPath] = 0;
    }
    likesData[folderPath]++;
    saveLikes();
    
    // 只更新点赞按钮，不重新渲染整个页面
    // 即使是在按点赞排序模式下，也不立即重新排序，等下次刷新页面时再排序
    updateLikeButton(folderPath);
}

// 更新点赞按钮
function updateLikeButton(folderPath) {
    // 通过data属性找到对应的点赞按钮
    const likeButton = document.querySelector(`.like-btn[data-folder-path="${CSS.escape(folderPath)}"]`);
    if (likeButton) {
        const likeCount = getLikeCount(folderPath);
        likeButton.innerHTML = `👍 ${likeCount}`;
    }
}

// 检查文件夹是否已收藏
function isFavorite(folderPath) {
    return favoritesData[folderPath] && favoritesData[folderPath].length > 0;
}

// 获取文件夹的收藏夹列表
function getFavoriteCollections(folderPath) {
    return favoritesData[folderPath] || [];
}

// 收藏文件夹到指定收藏夹
function addToFavorite(folderPath, collectionName) {
    if (!favoritesData[folderPath]) {
        favoritesData[folderPath] = [];
    }
    if (!favoritesData[folderPath].includes(collectionName)) {
        favoritesData[folderPath].push(collectionName);
        saveFavorites();
    }
}

// 从收藏夹中移除
function removeFromFavorite(folderPath, collectionName) {
    if (favoritesData[folderPath]) {
        favoritesData[folderPath] = favoritesData[folderPath].filter(c => c !== collectionName);
        if (favoritesData[folderPath].length === 0) {
            delete favoritesData[folderPath];
        }
        saveFavorites();
    }
}

// 获取所有收藏夹名称
function getAllCollections() {
    const collections = new Set();
    Object.values(favoritesData).forEach(collectionsList => {
        collectionsList.forEach(c => collections.add(c));
    });
    return Array.from(collections).sort();
}

// 递归获取指定目录下的所有文件夹
function getFolders(dir) {
    let results = [];
    const list = fs.readdirSync(dir);
    list.forEach(file => {
        const filePath = path.join(dir, file);
        const stat = fs.statSync(filePath);

        if (stat && stat.isDirectory()) {
            results.push(filePath);  // 记录文件夹路径
            // 递归获取子目录中的文件夹
            results = results.concat(getFolders(filePath));
        }
    });
    return results;
}

// 将文件夹列表写入文件
function saveFoldersToFile(folders) {
    const folderList = folders.join('\n');  // 将文件夹路径连接成字符串，每个路径一行
    fs.writeFileSync(outputFile, folderList, 'utf-8');  // 同步写入文件
    console.log(`文件夹列表已保存至: ${outputFile}`);
}

// 获取当前文件夹中的文件（图片和视频）
function getFilesInFolder(folder) {
    let files = { videos: [], images: [] };
    const list = fs.readdirSync(folder);
    list.forEach(file => {
        const filePath = path.join(folder, file);
        const ext = path.extname(file).toLowerCase();
        if (['.mp4', '.avi', '.mkv'].includes(ext)) {
            files.videos.push(filePath);
        } else if (['.jpg', '.jpeg', '.png', '.gif'].includes(ext)) {
            files.images.push(filePath);
        }
    });
    return files;
}

// 获取文件夹中的快捷方式
function getShortcutsInFolder(folder) {
    const shortcuts = [];
    try {
        const list = fs.readdirSync(folder);
        list.forEach(file => {
            const ext = path.extname(file).toLowerCase();
            if (ext === '.lnk') {
                shortcuts.push({
                    name: path.basename(file, '.lnk'),
                    path: path.join(folder, file)
                });
            }
        });
    } catch (error) {
        console.error('读取快捷方式失败:', error);
    }
    return shortcuts;
}

// 读取Windows快捷方式的目标路径
function getShortcutTarget(shortcutPath) {
    return new Promise((resolve, reject) => {
        // 使用PowerShell读取快捷方式目标
        const psCommand = `$shell = New-Object -ComObject WScript.Shell; $shortcut = $shell.CreateShortcut("${shortcutPath.replace(/\\/g, '\\\\')}"); $shortcut.TargetPath`;
        const command = `powershell -Command "${psCommand}"`;
        
        exec(command, { encoding: 'utf8' }, (error, stdout, stderr) => {
            if (error) {
                console.error('读取快捷方式目标失败:', error);
                resolve(null);
                return;
            }
            const target = stdout.trim();
            resolve(target || null);
        });
    });
}

// 截断文本（超过100字符显示...）
function truncateText(text, maxLength = 100) {
    if (!text) return '';
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
}

// 创建快捷方式工具提示
function createShortcutTooltip(button, name, target) {
    let tooltip = null;
    
    button.addEventListener('mouseenter', (e) => {
        // 创建工具提示
        tooltip = document.createElement('div');
        tooltip.className = 'shortcut-tooltip';
        
        const nameLine = document.createElement('div');
        nameLine.className = 'tooltip-line';
        nameLine.innerText = name;
        tooltip.appendChild(nameLine);
        
        const targetLine = document.createElement('div');
        targetLine.className = 'tooltip-line';
        targetLine.innerText = target;
        tooltip.appendChild(targetLine);
        
        document.body.appendChild(tooltip);
        
        // 定位工具提示
        const rect = button.getBoundingClientRect();
        tooltip.style.left = rect.right + 10 + 'px';
        tooltip.style.top = rect.top + 'px';
    });
    
    button.addEventListener('mouseleave', () => {
        if (tooltip) {
            document.body.removeChild(tooltip);
            tooltip = null;
        }
    });
    
    button.addEventListener('mousemove', (e) => {
        if (tooltip) {
            const rect = button.getBoundingClientRect();
            tooltip.style.left = rect.right + 10 + 'px';
            tooltip.style.top = rect.top + 'px';
        }
    });
}

// 递归计算文件夹大小（字节）
function getFolderSize(folderPath) {
    let totalSize = 0;
    try {
        const items = fs.readdirSync(folderPath);
        items.forEach(item => {
            const itemPath = path.join(folderPath, item);
            try {
                const stat = fs.statSync(itemPath);
                if (stat.isDirectory()) {
                    // 递归计算子文件夹
                    totalSize += getFolderSize(itemPath);
                } else {
                    // 累加文件大小
                    totalSize += stat.size;
                }
            } catch (error) {
                // 忽略无法访问的文件或文件夹
                console.error(`无法访问: ${itemPath}`, error);
            }
        });
    } catch (error) {
        console.error(`无法读取文件夹: ${folderPath}`, error);
    }
    return totalSize;
}

// 格式化文件大小
function formatFileSize(bytes) {
    const mb = bytes / (1024 * 1024);  // 转换为MB
    if (mb >= 1024) {
        // 大于等于1GB，显示为G
        const gb = mb / 1024;
        return `${gb.toFixed(1)}G`;
    } else {
        // 小于1GB，显示为M
        return `${Math.round(mb)}M`;
    }
}

// 打开文件夹
function openFolder(folder) {
    const command = process.platform === 'win32' ? `explorer "${folder}"` : `open "${folder}"`;  // 根据操作系统选择打开命令
    exec(command, (err) => {
        if (err) {
            console.error('打开文件夹时出错:', err);
        }
    });
}

// 打开视频文件
function openVideo(videoPath) {
    const command = process.platform === 'win32' ? `start "" "${videoPath}"` : `open "${videoPath}"`;  // 根据操作系统选择打开命令
    exec(command, (err) => {
        if (err) {
            console.error('打开视频时出错:', err);
        }
    });
}

// 计算文件夹名称与搜索关键词的匹配度
function calculateMatchScore(folderPath, keyword) {
    if (!keyword || keyword.trim() === '') return 0;
    
    const folderName = path.basename(folderPath).toLowerCase();
    const keywordLower = keyword.toLowerCase().trim();
    const keywordChars = keywordLower.split('');
    let score = 0;
    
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
            numberMatchScore += 2000;  // 每个数字序列匹配基础分
            numberMatchPositions.push(numIndex);
            // 数字匹配位置越靠前分数越高
            numberMatchScore += (folderName.length - numIndex) * 20;
        } else {
            allNumbersMatched = false;
        }
    }
    
    // 如果所有数字都匹配，额外大幅加分
    if (allNumbersMatched && keywordNumbers.length > 0) {
        numberMatchScore += 5000;  // 所有数字匹配的额外奖励
        // 如果数字序列是连续的（位置接近），额外加分
        if (numberMatchPositions.length > 1) {
            const positionsDiff = numberMatchPositions[numberMatchPositions.length - 1] - numberMatchPositions[0];
            if (positionsDiff < 20) {  // 数字序列在20个字符内
                numberMatchScore += 2000;  // 数字序列紧凑的额外奖励
            }
        }
    } else if (keywordNumbers.length > 0) {
        // 如果数字序列不完整匹配，大幅降低分数
        const numberMatchRatio = matchedNumberCount / keywordNumbers.length;
        // 只有部分数字匹配时，分数按比例降低
        numberMatchScore = numberMatchScore * numberMatchRatio * 0.3;  // 不完整匹配时分数大幅降低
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
                // 计算字符之间的距离（紧凑度）
                if (prevIndex !== -1) {
                    const distance = foundIndex - prevIndex;
                    totalDistance += distance;
                    // 如果字符连续或接近，加分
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
        
        // 字母匹配比例
        const letterMatchRatio = matchedLetters / keywordLetters.length;
        letterMatchScore += letterMatchRatio * 500;
        
        // 第一个字母匹配位置越靠前分数越高
        if (firstLetterIndex !== -1) {
            letterMatchScore += (folderName.length - firstLetterIndex) * 5;
        }
        
        // 如果所有字母都匹配且距离紧凑，额外加分
        if (matchedLetters === keywordLetters.length && totalDistance < keywordLetters.length * 3) {
            letterMatchScore += 1000;
        }
    }
    
    score += letterMatchScore;
    
    // 包含完整关键词匹配：中等分
    if (folderName.includes(keywordLower)) {
        score += 3000;
        const index = folderName.indexOf(keywordLower);
        score += (folderName.length - index) * 20;
    }
    
    // 模糊匹配：检查所有字符顺序是否匹配（作为基础分）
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
            // 计算字符距离（紧凑度）
            if (prevCharIndex !== -1) {
                const distance = foundIndex - prevCharIndex;
                charDistances.push(distance);
                // 连续匹配加分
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
    
    // 匹配字符比例
    const matchRatio = matchedChars / keywordChars.length;
    score += matchRatio * 300;
    
    // 第一个匹配位置越靠前分数越高
    if (firstMatchIndex !== -1) {
        score += (folderName.length - firstMatchIndex) * 10;
    }
    
    // 计算平均字符距离（越小越好，说明匹配更紧凑）
    if (charDistances.length > 0) {
        const avgDistance = charDistances.reduce((a, b) => a + b, 0) / charDistances.length;
        if (avgDistance < 2) {
            score += 500;  // 非常紧凑
        } else if (avgDistance < 5) {
            score += 200;  // 比较紧凑
        }
    }
    
    return score;
}

// 搜索文件夹
function searchFolders(keyword) {
    if (!keyword || keyword.trim() === '') {
        filteredFolders = [];
        return;
    }
    
    // 计算每个文件夹的匹配度
    const foldersWithScore = allFolders.map(folder => ({
        path: folder,
        score: calculateMatchScore(folder, keyword)
    }));
    
    // 过滤掉匹配度为0的文件夹，并按匹配度降序排序
    filteredFolders = foldersWithScore
        .filter(item => item.score > 0)
        .sort((a, b) => b.score - a.score)
        .map(item => item.path);
}

// 初始化搜索栏
function initSearchBar() {
    if (searchBar) return;  // 如果已经初始化，直接返回
    
    searchBar = document.createElement('div');
    searchBar.className = 'search-bar';
    
    const searchInput = document.createElement('input');
    searchInput.type = 'text';
    searchInput.placeholder = '搜索文件夹...';
    searchInput.className = 'search-input';
    searchInput.id = 'searchInput';
    
    // 实时搜索（输入时触发）
    let searchTimeout;
    searchInput.addEventListener('input', (e) => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => {
            searchKeyword = e.target.value;
            currentPage = 0;  // 搜索时重置到第一页
            searchFolders(searchKeyword);
            displayContent();
        }, 300);  // 防抖，300ms后执行搜索
    });
    
    // 清空按钮
    const clearButton = document.createElement('button');
    clearButton.innerText = '清空';
    clearButton.className = 'search-clear-btn';
    clearButton.onclick = () => {
        searchInput.value = '';
        searchKeyword = '';
        filteredFolders = [];
        currentPage = 0;
        displayContent();
    };
    
    searchBar.appendChild(searchInput);
    searchBar.appendChild(clearButton);
    
    // 插入到body顶部
    document.body.insertBefore(searchBar, document.body.firstChild);
}

// 处理收藏按钮点击
function handleFavoriteClick(folderPath, buttonElement) {
    const isFav = isFavorite(folderPath);
    
    if (!isFav) {
        // 第一次点击，收藏到默认收藏夹
        addToFavorite(folderPath, '默认收藏夹');
        // 更新按钮状态
        buttonElement.innerHTML = '⭐';
        buttonElement.className = 'favorite-btn favorited';
        buttonElement.title = '已收藏';
        // 不刷新整个页面，只更新按钮
    } else {
        // 已收藏，打开收藏管理对话框
        showFavoriteDialog(folderPath);
    }
}

// 更新收藏按钮状态
function updateFavoriteButton(folderPath) {
    const favoriteButton = document.querySelector(`.favorite-btn[data-folder-path="${CSS.escape(folderPath)}"]`);
    if (favoriteButton) {
        const isFav = isFavorite(folderPath);
        favoriteButton.innerHTML = isFav ? '⭐' : '☆';
        favoriteButton.className = isFav ? 'favorite-btn favorited' : 'favorite-btn';
        favoriteButton.title = isFav ? '已收藏' : '收藏';
    }
}

// 显示收藏对话框
function showFavoriteDialog(folderPath) {
    // 移除已存在的对话框
    const existingDialog = document.querySelector('.favorite-dialog');
    if (existingDialog) {
        document.body.removeChild(existingDialog);
    }
    
    const dialog = document.createElement('div');
    dialog.className = 'favorite-dialog';
    
    const dialogContent = document.createElement('div');
    dialogContent.className = 'favorite-dialog-content';
    
    const title = document.createElement('h3');
    title.innerText = '收藏管理';
    dialogContent.appendChild(title);
    
    const folderName = document.createElement('p');
    folderName.innerText = path.basename(folderPath);
    folderName.className = 'favorite-folder-name';
    dialogContent.appendChild(folderName);
    
    // 添加固定收藏夹（无码、AI去码、有码）
    const fixedCollectionsDiv = document.createElement('div');
    fixedCollectionsDiv.className = 'fixed-collections';
    
    const fixedLabel = document.createElement('p');
    fixedLabel.innerText = '快速收藏：';
    fixedLabel.className = 'favorite-label';
    fixedCollectionsDiv.appendChild(fixedLabel);
    
    const fixedCollectionsList = document.createElement('div');
    fixedCollectionsList.className = 'fixed-collections-list';
    
    const fixedCollections = [
        { name: '无码', icon: '○', class: 'category-uncensored' },
        { name: 'AI去码', icon: '◐', class: 'category-ai-decensored' },
        { name: '有码', icon: '●', class: 'category-censored' }
    ];
    
    fixedCollections.forEach(fixed => {
        const fixedBtn = document.createElement('button');
        fixedBtn.className = 'fixed-collection-btn';
        const isInCollection = getFavoriteCollections(folderPath).includes(fixed.name);
        if (isInCollection) {
            fixedBtn.classList.add('active');
        }
        
        const iconSpan = document.createElement('span');
        iconSpan.className = `fixed-collection-icon ${fixed.class}`;
        iconSpan.innerText = fixed.icon;
        fixedBtn.appendChild(iconSpan);
        
        const nameSpan = document.createElement('span');
        nameSpan.innerText = fixed.name;
        fixedBtn.appendChild(nameSpan);
        
        fixedBtn.onclick = () => {
            const currentCollections = getFavoriteCollections(folderPath);
            const isCurrentlyInCollection = currentCollections.includes(fixed.name);
            if (isCurrentlyInCollection) {
                removeFromFavorite(folderPath, fixed.name);
            } else {
                addToFavorite(folderPath, fixed.name);
            }
            showFavoriteDialog(folderPath);  // 刷新对话框
            updateFavoriteButton(folderPath);  // 更新按钮状态
            displayContent();  // 刷新主界面以更新分类图标
        };
        
        fixedCollectionsList.appendChild(fixedBtn);
    });
    
    fixedCollectionsDiv.appendChild(fixedCollectionsList);
    dialogContent.appendChild(fixedCollectionsDiv);
    
    // 显示当前收藏的收藏夹（排除固定收藏夹）
    const currentCollections = getFavoriteCollections(folderPath);
    const fixedCollectionNames = ['无码', 'AI去码', '有码'];
    const otherCollections = currentCollections.filter(c => !fixedCollectionNames.includes(c));
    const collectionsList = document.createElement('div');
    collectionsList.className = 'favorite-collections-list';
    
    if (otherCollections.length > 0) {
        const currentLabel = document.createElement('p');
        currentLabel.innerText = '已收藏到：';
        currentLabel.className = 'favorite-label';
        collectionsList.appendChild(currentLabel);
        
        otherCollections.forEach(collection => {
            const collectionItem = document.createElement('div');
            collectionItem.className = 'favorite-collection-item';
            
            const collectionName = document.createElement('span');
            collectionName.innerText = collection;
            collectionItem.appendChild(collectionName);
            
            const removeBtn = document.createElement('button');
            removeBtn.innerText = '移除';
            removeBtn.className = 'favorite-remove-btn';
            removeBtn.onclick = () => {
                removeFromFavorite(folderPath, collection);
                showFavoriteDialog(folderPath);  // 刷新对话框
                updateFavoriteButton(folderPath);  // 更新按钮状态
            };
            collectionItem.appendChild(removeBtn);
            
            collectionsList.appendChild(collectionItem);
        });
    }
    
    dialogContent.appendChild(collectionsList);
    
    // 添加到现有收藏夹（排除固定收藏夹）
    const allCollections = getAllCollections();
    const otherAllCollections = allCollections.filter(c => !fixedCollectionNames.includes(c));
    if (otherAllCollections.length > 0) {
        const addLabel = document.createElement('p');
        addLabel.innerText = '添加到收藏夹：';
        addLabel.className = 'favorite-label';
        dialogContent.appendChild(addLabel);
        
        const addCollectionsList = document.createElement('div');
        addCollectionsList.className = 'favorite-collections-list';
        
        otherAllCollections.forEach(collection => {
            if (!otherCollections.includes(collection)) {
                const collectionBtn = document.createElement('button');
                collectionBtn.innerText = collection;
                collectionBtn.className = 'favorite-collection-btn';
                collectionBtn.onclick = () => {
                    addToFavorite(folderPath, collection);
                    showFavoriteDialog(folderPath);  // 刷新对话框
                    updateFavoriteButton(folderPath);  // 更新按钮状态
                };
                addCollectionsList.appendChild(collectionBtn);
            }
        });
        
        dialogContent.appendChild(addCollectionsList);
    }
    
    // 创建新收藏夹
    const newCollectionDiv = document.createElement('div');
    newCollectionDiv.className = 'favorite-new-collection';
    
    const newCollectionInput = document.createElement('input');
    newCollectionInput.type = 'text';
    newCollectionInput.placeholder = '输入新收藏夹名称';
    newCollectionInput.className = 'favorite-new-input';
    newCollectionDiv.appendChild(newCollectionInput);
    
    const createBtn = document.createElement('button');
    createBtn.innerText = '创建并收藏';
    createBtn.className = 'favorite-create-btn';
    createBtn.onclick = () => {
        const collectionName = newCollectionInput.value.trim();
        if (collectionName) {
            addToFavorite(folderPath, collectionName);
            showFavoriteDialog(folderPath);  // 刷新对话框
            updateFavoriteButton(folderPath);  // 更新按钮状态
            newCollectionInput.value = '';
        }
    };
    newCollectionDiv.appendChild(createBtn);
    
    dialogContent.appendChild(newCollectionDiv);
    
    // 关闭按钮
    const closeBtn = document.createElement('button');
    closeBtn.innerText = '关闭';
    closeBtn.className = 'favorite-close-btn';
    closeBtn.onclick = () => {
        document.body.removeChild(dialog);
    };
    dialogContent.appendChild(closeBtn);
    
    // 点击背景关闭
    dialog.onclick = (e) => {
        if (e.target === dialog) {
            document.body.removeChild(dialog);
        }
    };
    
    dialog.appendChild(dialogContent);
    document.body.appendChild(dialog);
    
    // 聚焦输入框
    newCollectionInput.focus();
}

// 初始化分页按钮（只在第一次调用时创建）
function initPagination() {
    if (paginationDiv) return;  // 如果已经初始化，直接返回

    // 创建排序切换tab
    const sortTabDiv = document.createElement('div');
    sortTabDiv.className = 'sort-tab';
    
    const defaultTab = document.createElement('button');
    defaultTab.id = 'sort-tab-default';
    defaultTab.innerText = '默认';
    defaultTab.className = 'sort-tab-btn';
    defaultTab.onclick = () => {
        sortMode = 'default';
        updateSortTab();
        currentPage = 0;
        displayContent();
    };
    sortTabDiv.appendChild(defaultTab);
    
    const likesTab = document.createElement('button');
    likesTab.id = 'sort-tab-likes';
    likesTab.innerText = '按点赞';
    likesTab.className = 'sort-tab-btn active';  // 默认选中按点赞
    likesTab.onclick = () => {
        sortMode = 'likes';
        updateSortTab();
        currentPage = 0;
        displayContent();
    };
    sortTabDiv.appendChild(likesTab);
    
    document.body.appendChild(sortTabDiv);
    
    // 创建点赞排序子选项
    const likeSortSubTabDiv = document.createElement('div');
    likeSortSubTabDiv.id = 'like-sort-sub-tab';
    likeSortSubTabDiv.className = 'like-sort-sub-tab';
    
    const likesSortBtn = document.createElement('button');
    likesSortBtn.id = 'like-sort-likes';
    likesSortBtn.innerText = '点赞';
    likesSortBtn.className = 'like-sort-sub-btn active';
    likesSortBtn.onclick = () => {
        likeSortMode = 'likes';
        updateLikeSortTab();
        currentPage = 0;
        displayContent();
    };
    likeSortSubTabDiv.appendChild(likesSortBtn);
    
    const dislikesSortBtn = document.createElement('button');
    dislikesSortBtn.id = 'like-sort-dislikes';
    dislikesSortBtn.innerText = '点踩';
    dislikesSortBtn.className = 'like-sort-sub-btn';
    dislikesSortBtn.onclick = () => {
        likeSortMode = 'dislikes';
        updateLikeSortTab();
        currentPage = 0;
        displayContent();
    };
    likeSortSubTabDiv.appendChild(dislikesSortBtn);
    
    document.body.appendChild(likeSortSubTabDiv);

    paginationDiv = document.createElement('div');
    paginationDiv.className = 'pagination';
    document.body.appendChild(paginationDiv);  // 添加到 body，避免被 contentDiv 清空
}

// 更新排序tab状态
function updateSortTab() {
    const defaultTab = document.getElementById('sort-tab-default');
    const likesTab = document.getElementById('sort-tab-likes');
    const likeSortSubTab = document.getElementById('like-sort-sub-tab');
    
    if (defaultTab && likesTab) {
        if (sortMode === 'default') {
            defaultTab.classList.add('active');
            likesTab.classList.remove('active');
            if (likeSortSubTab) {
                likeSortSubTab.style.display = 'none';  // 隐藏子排序选项
            }
        } else {
            defaultTab.classList.remove('active');
            likesTab.classList.add('active');
            if (likeSortSubTab) {
                likeSortSubTab.style.display = 'flex';  // 显示子排序选项
            }
        }
    }
}

// 更新点赞排序子tab状态
function updateLikeSortTab() {
    const likesSortBtn = document.getElementById('like-sort-likes');
    const dislikesSortBtn = document.getElementById('like-sort-dislikes');
    
    if (likesSortBtn && dislikesSortBtn) {
        if (likeSortMode === 'likes') {
            likesSortBtn.classList.add('active');
            dislikesSortBtn.classList.remove('active');
        } else {
            likesSortBtn.classList.remove('active');
            dislikesSortBtn.classList.add('active');
        }
    }
}

// 更新分页按钮状态（高亮当前页，显示/隐藏上一页/下一页按钮）
function updatePagination() {
    if (!paginationDiv) return;

    // 清空现有按钮
    paginationDiv.innerHTML = '';

    // 上一页按钮
    const prevButton = document.createElement('button');
    prevButton.innerText = '上一页';
    prevButton.className = 'pagination-btn';
    prevButton.disabled = currentPage === 0;
    prevButton.onclick = () => {
        if (currentPage > 0) {
            currentPage--;
            displayContent();
        }
    };
    paginationDiv.appendChild(prevButton);

    // 页码按钮
    for (let i = 0; i < totalPages; i++) {
        const pageButton = document.createElement('button');
        pageButton.innerText = i + 1;
        pageButton.className = 'pagination-btn';
        if (i === currentPage) {
            pageButton.classList.add('active');  // 添加高亮样式
        }
        pageButton.onclick = () => {
            currentPage = i;
            displayContent();
        };
        paginationDiv.appendChild(pageButton);
    }

    // 下一页按钮
    const nextButton = document.createElement('button');
    nextButton.innerText = '下一页';
    nextButton.className = 'pagination-btn';
    nextButton.disabled = (currentPage + 1) >= totalPages;
    nextButton.onclick = () => {
        if ((currentPage + 1) < totalPages) {
            currentPage++;
            displayContent();
        }
    };
    paginationDiv.appendChild(nextButton);
}

// 显示内容，包括文件夹、图片、视频路径
function displayContent() {
    const contentDiv = document.getElementById('content');
    
    // 只在第一次或需要重新获取文件夹列表时获取
    if (allFolders.length === 0) {
        allFolders = getFolders(directoryPath);
        // 将文件夹列表写入文件
        saveFoldersToFile(allFolders);
        // 初始化搜索栏
        initSearchBar();
        // 初始化分页按钮
        initPagination();
        // 更新排序tab状态
        updateSortTab();
        // 更新点赞排序子tab状态
        updateLikeSortTab();
    }

    // 根据是否有搜索关键词决定使用哪个文件夹列表
    let foldersToUse = (searchKeyword && searchKeyword.trim() !== '') ? filteredFolders : allFolders;
    
    // 根据排序模式排序
    if (sortMode === 'likes') {
        if (likeSortMode === 'likes') {
            // 按点赞数降序排序
            foldersToUse = [...foldersToUse].sort((a, b) => {
                const likesA = getLikeCount(a);
                const likesB = getLikeCount(b);
                return likesB - likesA;  // 降序
            });
        } else if (likeSortMode === 'dislikes') {
            // 按点踩数降序排序
            foldersToUse = [...foldersToUse].sort((a, b) => {
                const dislikesA = getDislikeCount(a);
                const dislikesB = getDislikeCount(b);
                return dislikesB - dislikesA;  // 降序
            });
        }
    }
    
    // 计算总页数
    totalPages = Math.ceil(foldersToUse.length / foldersPerPage);
    
    // 确保当前页不会超出范围
    if (currentPage >= totalPages && totalPages > 0) {
        currentPage = totalPages - 1;
    } else if (totalPages === 0) {
        currentPage = 0;
    }
    
    // 计算当前页需要展示的文件夹
    const foldersToDisplay = foldersToUse.slice(currentPage * foldersPerPage, (currentPage + 1) * foldersPerPage);

    // 清空当前页面内容（不影响分页按钮）
    contentDiv.innerHTML = '';

    // 左侧展示文件夹列表
    const folderListDiv = document.createElement('div');
    folderListDiv.className = 'folder-list';

    foldersToDisplay.forEach(folder => {
        const folderDiv = document.createElement('div');
        folderDiv.className = 'folder';
        
        const folderName = path.basename(folder);
        const folderTitle = document.createElement('h3');
        folderTitle.innerText = folderName;

        // 获取文件夹创建时间
        const creationTime = getFolderCreationTime(folder);
        const timeSpan = document.createElement('span');
        timeSpan.className = 'folder-time';
        timeSpan.innerText = creationTime;
        
        // 计算并显示文件夹大小
        const folderSize = getFolderSize(folder);
        const formattedSize = formatFileSize(folderSize);
        const sizeSpan = document.createElement('span');
        sizeSpan.className = 'folder-size';
        sizeSpan.innerText = formattedSize;

        // 创建打开文件夹按钮
        const openCount = getOpenCount(folder);
        const openButton = document.createElement('button');
        openButton.innerHTML = `打开 <span class="open-count">${openCount}</span>`;
        openButton.className = 'open-btn';  // 添加一个类来控制按钮样式
        openButton.setAttribute('data-folder-path', folder);  // 添加数据属性以便更新
        openButton.onclick = () => {
            incrementOpenCount(folder);
            updateOpenButton(folder);
            openFolder(folder);  // 点击按钮时调用打开文件夹函数
        };
        
        // 检测并创建快捷方式按钮
        const shortcuts = getShortcutsInFolder(folder);
        let shortcutButton = null;
        if (shortcuts.length > 0) {
            // 只显示第一个快捷方式（如果有多个）
            const shortcut = shortcuts[0];
            const name = truncateText(shortcut.name, 100);
            shortcutButton = document.createElement('button');
            shortcutButton.innerHTML = '🔗';
            shortcutButton.className = 'shortcut-btn';
            shortcutButton.title = '快捷方式';
            shortcutButton.setAttribute('data-shortcut-name', name);
            
            // 异步读取快捷方式目标
            getShortcutTarget(shortcut.path).then(target => {
                const targetPath = target ? truncateText(target, 100) : '无法读取目标路径';
                shortcutButton.setAttribute('data-shortcut-target', targetPath);
                createShortcutTooltip(shortcutButton, name, targetPath);
            }).catch(() => {
                // 即使读取失败，也显示名称
                const targetPath = '无法读取目标路径';
                shortcutButton.setAttribute('data-shortcut-target', targetPath);
                createShortcutTooltip(shortcutButton, name, targetPath);
            });
        }
        
        // 创建点赞按钮
        const likeButton = document.createElement('button');
        const likeCount = getLikeCount(folder);
        likeButton.innerHTML = `👍 ${likeCount}`;
        likeButton.className = 'like-btn';
        likeButton.title = '点赞';
        likeButton.setAttribute('data-folder-path', folder);  // 添加数据属性以便更新
        likeButton.onclick = (e) => {
            likeFolder(folder, e);
        };
        
        // 创建点踩按钮（使用红色icon）
        const dislikeButton = document.createElement('button');
        const dislikeCount = getDislikeCount(folder);
        dislikeButton.innerHTML = `<span class="dislike-icon">👎</span> ${dislikeCount}`;
        dislikeButton.className = 'dislike-btn';
        dislikeButton.title = '点踩';
        dislikeButton.setAttribute('data-folder-path', folder);  // 添加数据属性以便更新
        dislikeButton.onclick = (e) => {
            dislikeFolder(folder, e);
        };
        
        // 创建收藏按钮
        const favoriteButton = document.createElement('button');
        const isFav = isFavorite(folder);
        favoriteButton.innerHTML = isFav ? '⭐' : '☆';
        favoriteButton.className = isFav ? 'favorite-btn favorited' : 'favorite-btn';
        favoriteButton.title = isFav ? '已收藏' : '收藏';
        favoriteButton.setAttribute('data-folder-path', folder);  // 添加数据属性
        favoriteButton.onclick = (e) => {
            e.stopPropagation();
            handleFavoriteClick(folder, favoriteButton);
        };
        
        // 获取分类图标（根据收藏夹判断）
        const collections = getFavoriteCollections(folder);
        let categoryIcon = null;
        if (collections.includes('无码')) {
            categoryIcon = document.createElement('span');
            categoryIcon.className = 'category-icon category-uncensored';
            categoryIcon.innerHTML = '<span class="category-icon-symbol">○</span><span class="category-icon-text">无</span>';
            categoryIcon.title = '无码';
            categoryIcon.style.cursor = 'pointer';
            categoryIcon.onclick = (e) => {
                e.stopPropagation();
                showFavoriteDialog(folder);
            };
        } else if (collections.includes('AI去码')) {
            categoryIcon = document.createElement('span');
            categoryIcon.className = 'category-icon category-ai-decensored';
            categoryIcon.innerHTML = '<span class="category-icon-symbol">◐</span><span class="category-icon-text">半</span>';
            categoryIcon.title = 'AI去码';
            categoryIcon.style.cursor = 'pointer';
            categoryIcon.onclick = (e) => {
                e.stopPropagation();
                showFavoriteDialog(folder);
            };
        } else if (collections.includes('有码')) {
            categoryIcon = document.createElement('span');
            categoryIcon.className = 'category-icon category-censored';
            categoryIcon.innerHTML = '<span class="category-icon-symbol">●</span><span class="category-icon-text">有</span>';
            categoryIcon.title = '有码';
            categoryIcon.style.cursor = 'pointer';
            categoryIcon.onclick = (e) => {
                e.stopPropagation();
                showFavoriteDialog(folder);
            };
        }
        
        // 把标题和按钮放在同一行内
        const titleDiv = document.createElement('div');
        titleDiv.className = 'folder-title';
        titleDiv.appendChild(folderTitle);
        if (shortcutButton) {
            titleDiv.appendChild(shortcutButton);  // 在大小显示前面添加快捷方式按钮
        }
        if (creationTime) {
            titleDiv.appendChild(timeSpan);  // 在大小显示左边添加创建时间
        }
        titleDiv.appendChild(sizeSpan);  // 在打开按钮左边添加大小显示
        titleDiv.appendChild(openButton);
        titleDiv.appendChild(likeButton);
        titleDiv.appendChild(dislikeButton);  // 在点赞按钮右边添加点踩按钮
        titleDiv.appendChild(favoriteButton);
        if (categoryIcon) {
            titleDiv.appendChild(categoryIcon);  // 在收藏按钮右边添加分类图标
        }

        folderDiv.appendChild(titleDiv);  // 文件夹的标题和按钮放在同一个 div 里
        
        // 在按钮行下方显示收藏夹标签
        if (collections.length > 0) {
            const tagsContainer = document.createElement('div');
            tagsContainer.className = 'folder-tags';
            
            collections.forEach(collection => {
                const tag = document.createElement('span');
                tag.className = 'folder-tag';
                tag.innerText = collection;
                tag.onclick = (e) => {
                    e.stopPropagation();
                    showFavoriteDialog(folder);
                };
                tagsContainer.appendChild(tag);
            });
            
            folderDiv.appendChild(tagsContainer);
        }

        // 获取当前文件夹中的图片和视频
        const { videos, images } = getFilesInFolder(folder);

        // 创建图片容器，使用 flex 布局横向排列
        if (images.length > 0) {
            const imagesContainer = document.createElement('div');
            imagesContainer.className = 'images-container';
            
            // 优先展示图片
            images.forEach((image, index) => {
                const imgElement = document.createElement('img');
                // 在 Windows 上，file:// 协议需要三个斜杠，路径使用正斜杠
                const imagePath = image.replace(/\\/g, '/');
                imgElement.src = `file:///${imagePath}`;
                imgElement.className = 'image';
                imgElement.onclick = () => openImage(images, index);  // 传递当前文件夹的图片列表和索引
                imgElement.onerror = function() {
                    // 如果图片加载失败，尝试其他路径格式
                    this.src = image;  // 尝试直接使用路径
                };
                imagesContainer.appendChild(imgElement);
            });
            
            folderDiv.appendChild(imagesContainer);
        }

        // 显示视频路径及"打开"按钮
        if (videos.length > 0) {
            const videoPathList = document.createElement('div');
            videoPathList.className = 'video-paths';
            videoPathList.innerHTML = `<strong>Videos in ${folderName}:</strong><br>`;
            
            videos.forEach(video => {
                const videoLink = document.createElement('p');
                videoLink.innerHTML = `${video} <button class="open-video-btn" onclick="openVideo('${video}')">打开</button>`;
                videoPathList.appendChild(videoLink);
            });

            folderDiv.appendChild(videoPathList);
        }

        // 将文件夹内容添加到左侧列表
        folderListDiv.appendChild(folderDiv);
    });

    contentDiv.appendChild(folderListDiv);

    // 更新分页按钮状态（不重新创建，只更新）
    updatePagination();
    
    // 更新排序tab状态
    updateSortTab();
    
    // 更新点赞排序子tab状态
    updateLikeSortTab();

    // 初始化滚动到底部按钮
    initScrollToNextButton();
    
    // 初始化回到顶部按钮
    initScrollToTopButton();

    // 自动滚动到页面顶部
    window.scrollTo(0, 0);
}

// 全局滚动处理函数
let scrollToNextButton = null;
let scrollToTopButton = null;
let scrollHandler = null;

// 初始化滚动到底部按钮
function initScrollToNextButton() {
    // 移除已存在的按钮
    if (scrollToNextButton && scrollToNextButton.parentNode) {
        scrollToNextButton.parentNode.removeChild(scrollToNextButton);
    }
    
    // 移除旧的滚动监听器
    if (scrollHandler) {
        window.removeEventListener('scroll', scrollHandler);
        scrollHandler = null;
    }
    
    // 如果已经是最后一页，不显示按钮
    if (currentPage >= totalPages - 1 || totalPages === 0) {
        return;
    }
    
    // 创建滚动到底部按钮
    scrollToNextButton = document.createElement('button');
    scrollToNextButton.className = 'scroll-to-next-btn';
    scrollToNextButton.innerHTML = '点击去下一页';
    scrollToNextButton.onclick = () => {
        if (currentPage < totalPages - 1) {
            currentPage++;
            displayContent();
        }
    };
    
    document.body.appendChild(scrollToNextButton);
    
    // 创建滚动处理函数
    let scrollTimeout;
    scrollHandler = function() {
        clearTimeout(scrollTimeout);
        scrollTimeout = setTimeout(() => {
            const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
            const windowHeight = window.innerHeight;
            const documentHeight = document.documentElement.scrollHeight;
            
            // 处理滚动到底部按钮
            if (scrollToNextButton) {
                // 判断是否接近底部（距离底部150px以内）
                const isNearBottom = scrollTop + windowHeight >= documentHeight - 150;
                
                if (isNearBottom && currentPage < totalPages - 1) {
                    scrollToNextButton.style.opacity = '1';
                    scrollToNextButton.style.pointerEvents = 'auto';
                } else {
                    scrollToNextButton.style.opacity = '0';
                    scrollToNextButton.style.pointerEvents = 'none';
                }
            }
            
            // 处理回到顶部按钮（滚动超过300px时显示）
            if (scrollToTopButton) {
                if (scrollTop > 300) {
                    scrollToTopButton.style.opacity = '1';
                    scrollToTopButton.style.pointerEvents = 'auto';
                } else {
                    scrollToTopButton.style.opacity = '0';
                    scrollToTopButton.style.pointerEvents = 'none';
                }
            }
        }, 100);
    };
    
    // 添加滚动监听器
    window.addEventListener('scroll', scrollHandler);
    
    // 初始检查
    scrollHandler();
}

// 初始化回到顶部按钮
function initScrollToTopButton() {
    // 移除已存在的按钮
    if (scrollToTopButton && scrollToTopButton.parentNode) {
        scrollToTopButton.parentNode.removeChild(scrollToTopButton);
    }
    
    // 创建回到顶部按钮
    scrollToTopButton = document.createElement('button');
    scrollToTopButton.className = 'scroll-to-top-btn';
    scrollToTopButton.innerHTML = '↑';
    scrollToTopButton.title = '回到顶部';
    scrollToTopButton.onclick = () => {
        window.scrollTo({
            top: 0,
            behavior: 'smooth'
        });
    };
    
    document.body.appendChild(scrollToTopButton);
    
    // 初始状态：隐藏按钮
    scrollToTopButton.style.opacity = '0';
    scrollToTopButton.style.pointerEvents = 'none';
}

// 打开放大的图片
function openImage(images, index) {
    if (!images || images.length === 0 || index < 0 || index >= images.length) {
        return;
    }
    
    // 更新全局变量，用于键盘导航
    imagesToDisplay = images;
    currentImageIndex = index;
    
    // 在 Windows 上，file:// 协议需要三个斜杠，路径使用正斜杠
    const imagePath = `file:///${images[index].replace(/\\/g, '/')}`;

    let modal = document.querySelector('.image-modal');  // 检查页面上是否已有模态框
    if (!modal) {
        // 如果没有模态框，则创建一个新的模态框
        modal = document.createElement('div');
        modal.className = 'image-modal';
        
        // 点击背景关闭
        modal.onclick = (e) => {
            if (e.target === modal) {
                closeImageModal();
            }
        };
        
        const closeButton = document.createElement('button');
        closeButton.innerText = '关闭';
        closeButton.className = 'modal-close-btn';
        closeButton.onclick = () => {
            closeImageModal();
        };
        modal.appendChild(closeButton);
        
        // 创建左侧切换按钮（上一张）
        const prevButton = document.createElement('button');
        prevButton.innerText = '‹';
        prevButton.className = 'modal-nav-btn modal-prev-btn';
        prevButton.onclick = (e) => {
            e.stopPropagation();
            navigateImage(-1);
        };
        modal.appendChild(prevButton);
        
        // 创建右侧切换按钮（下一张）
        const nextButton = document.createElement('button');
        nextButton.innerText = '›';
        nextButton.className = 'modal-nav-btn modal-next-btn';
        nextButton.onclick = (e) => {
            e.stopPropagation();
            navigateImage(1);
        };
        modal.appendChild(nextButton);
        
        document.body.appendChild(modal);
    }

    // 更新模态框中的图片
    const imgElement = modal.querySelector('.modal-image');
    if (imgElement) {
        imgElement.src = imagePath;  // 如果模态框已经有图片元素，更新其源
        imgElement.onerror = function() {
            // 如果图片加载失败，尝试直接使用路径
            this.src = images[index];
        };
    } else {
        const newImgElement = document.createElement('img');
        newImgElement.src = imagePath;
        newImgElement.className = 'modal-image';
        newImgElement.onerror = function() {
            // 如果图片加载失败，尝试直接使用路径
            this.src = images[index];
        };
        // 点击图片本身不关闭
        newImgElement.onclick = (e) => {
            e.stopPropagation();
        };
        modal.appendChild(newImgElement);
    }
    
    // 更新切换按钮的显示状态（如果只有一张图片，隐藏按钮）
    const prevBtn = modal.querySelector('.modal-prev-btn');
    const nextBtn = modal.querySelector('.modal-next-btn');
    if (prevBtn && nextBtn) {
        if (images.length <= 1) {
            prevBtn.style.display = 'none';
            nextBtn.style.display = 'none';
        } else {
            prevBtn.style.display = 'flex';
            nextBtn.style.display = 'flex';
        }
    }
}

// 关闭图片模态框
function closeImageModal() {
    const modal = document.querySelector('.image-modal');
    if (modal) {
        document.body.removeChild(modal);
    }
}

// 切换图片（direction: -1 上一张, 1 下一张）
function navigateImage(direction) {
    if (!imagesToDisplay || imagesToDisplay.length === 0) return;
    
    const modal = document.querySelector('.image-modal');
    if (!modal) return;
    
    // 计算新的索引
    if (direction === -1) {
        currentImageIndex = (currentImageIndex === 0) ? imagesToDisplay.length - 1 : currentImageIndex - 1;
    } else {
        currentImageIndex = (currentImageIndex === imagesToDisplay.length - 1) ? 0 : currentImageIndex + 1;
    }
    
    // 更新图片
    const img = modal.querySelector('.modal-image');
    if (img) {
        const imagePath = `file:///${imagesToDisplay[currentImageIndex].replace(/\\/g, '/')}`;
        img.src = imagePath;
        img.onerror = function() {
            // 如果图片加载失败，尝试直接使用路径
            this.src = imagesToDisplay[currentImageIndex];
        };
    }
}

// 监听键盘方向键，左右切换图片
function handleKeyDown(event) {
    const modal = document.querySelector('.image-modal');
    if (!modal) return;  // 如果没有打开的模态框，不处理键盘事件
    
    if (event.key === 'ArrowLeft') {
        navigateImage(-1);  // 上一张
    } else if (event.key === 'ArrowRight') {
        navigateImage(1);  // 下一张
    } else if (event.key === 'Escape') {
        closeImageModal();
    }
}

document.addEventListener('keydown', handleKeyDown);  // 监听键盘事件

// 加载点踩数据
function loadDislikes() {
    try {
        if (fs.existsSync(dislikesFile)) {
            const data = fs.readFileSync(dislikesFile, 'utf-8');
            dislikesData = JSON.parse(data);
        } else {
            dislikesData = {};
        }
    } catch (error) {
        console.error('加载点踩数据失败:', error);
        dislikesData = {};
    }
}

// 保存点踩数据（按点踩数排序）
function saveDislikes() {
    try {
        // 将对象转换为数组，按点踩数降序排序
        const sortedEntries = Object.entries(dislikesData).sort((a, b) => {
            return b[1] - a[1];  // 按点踩数降序
        });
        
        // 转换回对象（保持排序）
        const sortedDislikesData = {};
        sortedEntries.forEach(([key, value]) => {
            sortedDislikesData[key] = value;
        });
        
        fs.writeFileSync(dislikesFile, JSON.stringify(sortedDislikesData, null, 2), 'utf-8');
    } catch (error) {
        console.error('保存点踩数据失败:', error);
    }
}

// 获取文件夹的点踩数
function getDislikeCount(folderPath) {
    return dislikesData[folderPath] || 0;
}

// 点踩文件夹
function dislikeFolder(folderPath, event) {
    if (event) {
        event.stopPropagation();  // 阻止事件冒泡
    }
    
    if (!dislikesData[folderPath]) {
        dislikesData[folderPath] = 0;
    }
    dislikesData[folderPath]++;
    saveDislikes();
    
    // 只更新点踩按钮，不重新渲染整个页面
    updateDislikeButton(folderPath);
}

// 更新点踩按钮
function updateDislikeButton(folderPath) {
    // 通过data属性找到对应的点踩按钮
    const dislikeButton = document.querySelector(`.dislike-btn[data-folder-path="${CSS.escape(folderPath)}"]`);
    if (dislikeButton) {
        const dislikeCount = getDislikeCount(folderPath);
        dislikeButton.innerHTML = `<span class="dislike-icon">👎</span> ${dislikeCount}`;
    }
}

// 更新打开按钮
function updateOpenButton(folderPath) {
    // 通过data属性找到对应的打开按钮
    const openButton = document.querySelector(`.open-btn[data-folder-path="${CSS.escape(folderPath)}"]`);
    if (openButton) {
        const openCount = getOpenCount(folderPath);
        const openCountSpan = openButton.querySelector('.open-count');
        if (openCountSpan) {
            openCountSpan.innerText = openCount;
        } else {
            openButton.innerHTML = `打开 <span class="open-count">${openCount}</span>`;
        }
    }
}

// 加载打开次数数据
function loadOpenCounts() {
    try {
        if (fs.existsSync(openCountsFile)) {
            const data = fs.readFileSync(openCountsFile, 'utf-8');
            openCountsData = JSON.parse(data);
        } else {
            openCountsData = {};
        }
    } catch (error) {
        console.error('加载打开次数数据失败:', error);
        openCountsData = {};
    }
}

// 保存打开次数数据
function saveOpenCounts() {
    try {
        fs.writeFileSync(openCountsFile, JSON.stringify(openCountsData, null, 2), 'utf-8');
    } catch (error) {
        console.error('保存打开次数数据失败:', error);
    }
}

// 获取文件夹的打开次数
function getOpenCount(folderPath) {
    return openCountsData[folderPath] || 0;
}

// 增加打开次数
function incrementOpenCount(folderPath) {
    if (!openCountsData[folderPath]) {
        openCountsData[folderPath] = 0;
    }
    openCountsData[folderPath]++;
    saveOpenCounts();
}

// 获取文件夹创建时间
function getFolderCreationTime(folderPath) {
    try {
        const stats = fs.statSync(folderPath);
        const creationTime = stats.birthtime || stats.ctime;
        const year = creationTime.getFullYear();
        const month = String(creationTime.getMonth() + 1).padStart(2, '0');
        const day = String(creationTime.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    } catch (error) {
        console.error('获取文件夹创建时间失败:', error);
        return '';
    }
}

// 页面加载时加载数据并显示内容
loadFavorites();
loadLikes();
loadDislikes();
loadOpenCounts();
displayContent();


// CSS 样式：分页按钮固定在页面底部，左侧文件夹列表滚动
const style = document.createElement('style');
style.innerHTML = `
    .search-bar {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        background-color: #fff;
        padding: 15px 20px;
        box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        z-index: 1000;
        display: flex;
        gap: 10px;
        align-items: center;
    }

    .search-input {
        flex: 1;
        padding: 10px 15px;
        font-size: 16px;
        border: 2px solid #ddd;
        border-radius: 5px;
        outline: none;
        transition: border-color 0.3s ease;
    }

    .search-input:focus {
        border-color: #4CAF50;
    }

    .search-clear-btn {
        padding: 10px 20px;
        font-size: 14px;
        background-color: #f44336;
        color: white;
        border: none;
        border-radius: 5px;
        cursor: pointer;
        transition: background-color 0.3s ease;
    }

    .search-clear-btn:hover {
        background-color: #d32f2f;
    }

    body {
        padding-top: 70px;  /* 为搜索栏留出空间 */
        overflow-x: hidden;  /* 防止横向滚动 */
    }

    #content {
        width: 100%;
        overflow-x: hidden;  /* 防止横向滚动 */
    }

    .folder-list {
        margin-left: 100px;  /* 给左侧分页按钮和排序tab留出空间（宽度缩小一半） */
        padding: 20px;
        max-width: calc(100% - 100px);  /* 防止内容溢出 */
        box-sizing: border-box;
        overflow-x: hidden;  /* 防止横向滚动 */
    }

    .sort-tab {
        position: fixed;
        top: 70px;  /* 从搜索栏下方开始 */
        left: 0;
        width: 75px;  /* 宽度缩小一半 */
        display: flex;
        flex-direction: row;  /* 左右排列 */
        gap: 0;
        padding: 0;
        background-color: #e0e0e0;
        border-right: 1px solid #ddd;
        z-index: 101;  /* 在分页按钮之上 */
    }

    .like-sort-sub-tab {
        position: fixed;
        top: 110px;  /* 从排序tab下方开始 */
        left: 0;
        width: 75px;  /* 宽度缩小一半 */
        display: none;  /* 默认隐藏，当选择"按点赞"时显示 */
        flex-direction: row;  /* 左右排列 */
        gap: 0;
        padding: 0;
        background-color: #d0d0d0;
        border-right: 1px solid #ddd;
        z-index: 100;  /* 在分页按钮之上 */
    }

    .like-sort-sub-btn {
        flex: 1;  /* 平均分配宽度 */
        padding: 6px 3px;
        font-size: 11px;
        cursor: pointer;
        border: none;
        border-right: 1px solid #ccc;
        background-color: #e8e8e8;
        transition: all 0.2s ease;
        text-align: center;
    }

    .like-sort-sub-btn:last-child {
        border-right: none;
    }

    .like-sort-sub-btn:hover {
        background-color: #d8d8d8;
    }

    .like-sort-sub-btn.active {
        background-color: #66BB6A;
        color: white;
        font-weight: bold;
    }

    .sort-tab-btn {
        flex: 1;  /* 平均分配宽度 */
        padding: 8px 5px;
        font-size: 12px;
        cursor: pointer;
        border: none;
        border-right: 1px solid #ccc;
        background-color: #fff;
        transition: all 0.2s ease;
        text-align: center;
    }

    .sort-tab-btn:last-child {
        border-right: none;
    }

    .sort-tab-btn:hover {
        background-color: #f0f0f0;
    }

    .sort-tab-btn.active {
        background-color: #4CAF50;
        color: white;
        font-weight: bold;
        border-color: #4CAF50;
    }

    .pagination {
        position: fixed;
        top: 150px;  /* 从子排序tab下方开始 */
        left: 0;
        width: 75px;  /* 宽度缩小一半 */
        max-height: calc(100vh - 170px);  /* 最大高度，留出搜索栏、排序tab、子排序tab和底部空间 */
        overflow-y: auto;  /* 支持垂直滚动 */
        overflow-x: hidden;
        display: flex;
        flex-direction: column;
        gap: 4px;
        padding: 8px 4px;
        background: linear-gradient(180deg, #f8f8f8 0%, #f0f0f0 100%);
        border-right: 2px solid #ddd;
        border-radius: 0 8px 8px 0;
        box-shadow: 2px 0 4px rgba(0,0,0,0.1);
        z-index: 100;  /* 确保在内容之上，但低于搜索栏 */
    }

    /* 美化滚动条 */
    .pagination::-webkit-scrollbar {
        width: 6px;
    }

    .pagination::-webkit-scrollbar-track {
        background: #f1f1f1;
        border-radius: 3px;
    }

    .pagination::-webkit-scrollbar-thumb {
        background: #888;
        border-radius: 3px;
    }

    .pagination::-webkit-scrollbar-thumb:hover {
        background: #555;
    }

    .pagination button {
        padding: 6px 4px;
        font-size: 11px;
        cursor: pointer;
        width: 100%;
        border: 1px solid #ccc;
        border-radius: 4px;
        background-color: #fff;
        transition: all 0.2s ease;
        box-shadow: 0 1px 2px rgba(0,0,0,0.05);
    }

    .pagination button:hover:not(:disabled) {
        background-color: #e0e0e0;
    }

    .pagination button:disabled {
        opacity: 0.5;
        cursor: not-allowed;
    }

    .pagination button.active {
        background-color: #4CAF50;
        color: white;
        font-weight: bold;
        border-color: #4CAF50;
    }

    .folder-title {
        display: flex;
        align-items: center;
        word-break: break-word;  /* 允许长标题换行 */
    }

    .folder-title h3 {
        margin: 0;
        margin-right: auto;  /* 让标题占据剩余空间 */
        word-break: break-word;  /* 允许长标题换行 */
        flex: 1;  /* 占据剩余空间 */
    }

    .folder-time {
        color: rgba(0, 0, 0, 0.3);  /* 30%灰色 */
        font-size: 12px;
        margin-left: 10px;
        margin-right: 5px;
        flex-shrink: 0;  /* 不收缩 */
        white-space: nowrap;  /* 不换行 */
    }

    .folder-size {
        color: rgba(0, 0, 0, 0.5);  /* 50%灰色 */
        font-size: 12px;
        margin-left: 5px;
        margin-right: 5px;
        flex-shrink: 0;  /* 不收缩 */
        white-space: nowrap;  /* 不换行 */
    }

    .open-btn, .like-btn, .dislike-btn, .favorite-btn, .shortcut-btn {
        font-size: 12px;
        padding: 5px 10px;
        cursor: pointer;
        flex-shrink: 0;  /* 按钮不收缩 */
        margin-left: 5px;
        border: 1px solid #ddd;
        border-radius: 3px;
        background-color: #fff;
        transition: all 0.2s ease;
    }

    .open-btn:hover, .like-btn:hover, .dislike-btn:hover, .favorite-btn:hover, .shortcut-btn:hover {
        background-color: #f0f0f0;
    }

    .dislike-btn {
        background-color: #ffebee;
    }

    .dislike-btn:hover {
        background-color: #ffcdd2;
    }

    .dislike-icon {
        filter: hue-rotate(340deg) saturate(4) brightness(1.2) contrast(1.1);
        display: inline-block;
        font-size: 1em;  /* 和按钮字体大小一致 */
        line-height: 1;
        color: #f44336;  /* 红色，虽然对emoji可能无效，但作为备用 */
        vertical-align: middle;
    }

    .open-count {
        font-size: 10px;
        color: #666;
        margin-left: 3px;
        font-weight: normal;
    }

    .shortcut-btn {
        font-size: 14px;
        padding: 5px 8px;
    }

    .like-btn {
        background-color: #e3f2fd;
    }

    .like-btn:hover {
        background-color: #bbdefb;
    }

    .favorite-btn {
        font-size: 16px;
        padding: 5px 8px;
        background-color: transparent;
        border: none;
    }

    .favorite-btn.favorited {
        color: #ffa000;
    }

    .favorite-btn:hover {
        background-color: rgba(255, 160, 0, 0.1);
    }

    .open-video-btn {
        font-size: 10px;
        padding: 3px;
        cursor: pointer;
        flex-shrink: 0;  /* 按钮不收缩 */
    }

    .folder {
        margin-bottom: 20px;
        max-width: 100%;
        box-sizing: border-box;
        overflow-x: hidden;  /* 防止横向滚动 */
    }

    .folder-tags {
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;  /* 右对齐 */
        gap: 5px;
        margin-top: 8px;
        margin-left: 0;
        padding-left: 0;
    }

    .folder-tag {
        display: inline-block;
        padding: 3px 8px;
        font-size: 11px;
        background-color: #e3f2fd;
        color: #1976d2;
        border-radius: 12px;
        cursor: pointer;
        transition: all 0.2s ease;
        border: 1px solid #90caf9;
    }

    .folder-tag:hover {
        background-color: #bbdefb;
        border-color: #64b5f6;
        transform: scale(1.05);
    }

    .video-paths {
        word-break: break-all;  /* 允许长路径换行 */
        overflow-wrap: break-word;  /* 允许长路径换行 */
        max-width: 100%;
    }

    .video-paths p {
        margin: 5px 0;
        word-break: break-all;  /* 允许长路径换行 */
        overflow-wrap: break-word;  /* 允许长路径换行 */
    }

    .images-container {
        display: flex;
        flex-wrap: wrap;  /* 允许换行 */
        gap: 10px;  /* 图片之间的间距 */
        margin: 10px 0;
        max-width: 100%;
        box-sizing: border-box;
    }

    .image {
        max-width: 300px;  /* 限制图片最大宽度 */
        max-height: 300px;  /* 限制图片最大高度 */
        width: auto;
        height: auto;
        object-fit: contain;  /* 保持图片比例 */
        cursor: pointer;
        border: 1px solid #ddd;
        border-radius: 4px;
        transition: transform 0.2s ease;
        box-sizing: border-box;
    }

    .image:hover {
        transform: scale(1.05);  /* 悬停时稍微放大 */
        box-shadow: 0 2px 8px rgba(0,0,0,0.2);
    }

    /* 图片模态框样式 */
    .image-modal {
        position: fixed;
        top: 0;
        left: 0;
        width: 100vw;
        height: 100vh;
        background-color: rgba(0, 0, 0, 0.9);
        display: flex;
        justify-content: center;
        align-items: center;
        z-index: 10000;
        cursor: pointer;
    }

    .modal-image {
        max-width: 90vw;
        max-height: 90vh;
        object-fit: contain;
        cursor: default;
    }

    .modal-close-btn {
        position: absolute;
        top: 20px;
        right: 20px;
        padding: 10px 20px;
        background-color: rgba(255, 255, 255, 0.9);
        border: none;
        border-radius: 5px;
        cursor: pointer;
        font-size: 16px;
        z-index: 10001;
        transition: background-color 0.3s ease;
    }

    .modal-close-btn:hover {
        background-color: rgba(255, 255, 255, 1);
    }

    .modal-nav-btn {
        position: absolute;
        top: 50%;
        transform: translateY(-50%);
        width: 60px;
        height: 60px;
        background-color: rgba(0, 0, 0, 0.5);
        border: none;
        border-radius: 50%;
        cursor: pointer;
        font-size: 36px;
        color: #fff;
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 10001;
        transition: all 0.3s ease;
        user-select: none;
    }

    .modal-nav-btn:hover {
        background-color: rgba(0, 0, 0, 0.7);
        transform: translateY(-50%) scale(1.1);
    }

    .modal-nav-btn:active {
        transform: translateY(-50%) scale(0.95);
    }

    .modal-prev-btn {
        left: 30px;
    }

    .modal-next-btn {
        right: 30px;
    }

    /* 如果只有一张图片，隐藏切换按钮 */
    .modal-nav-btn[style*="display: none"] {
        display: none !important;
    }

    /* 收藏对话框样式 */
    .favorite-dialog {
        position: fixed;
        top: 0;
        left: 0;
        width: 100vw;
        height: 100vh;
        background-color: rgba(0, 0, 0, 0.5);
        display: flex;
        justify-content: center;
        align-items: center;
        z-index: 20000;
    }

    .favorite-dialog-content {
        background-color: #fff;
        padding: 20px;
        border-radius: 8px;
        max-width: 500px;
        width: 90%;
        max-height: 80vh;
        overflow-y: auto;
        box-shadow: 0 4px 20px rgba(0,0,0,0.3);
    }

    .favorite-dialog-content h3 {
        margin-top: 0;
        margin-bottom: 15px;
    }

    .favorite-folder-name {
        font-weight: bold;
        color: #333;
        margin-bottom: 15px;
        padding: 10px;
        background-color: #f5f5f5;
        border-radius: 4px;
    }

    .favorite-label {
        font-weight: bold;
        margin: 15px 0 10px 0;
        color: #666;
    }

    .favorite-collections-list {
        margin-bottom: 15px;
    }

    .favorite-collection-item {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 8px;
        margin-bottom: 5px;
        background-color: #f9f9f9;
        border-radius: 4px;
    }

    .favorite-collection-item span {
        flex: 1;
    }

    .favorite-remove-btn {
        padding: 5px 10px;
        background-color: #f44336;
        color: white;
        border: none;
        border-radius: 3px;
        cursor: pointer;
        font-size: 12px;
    }

    .favorite-remove-btn:hover {
        background-color: #d32f2f;
    }

    .favorite-collection-btn {
        padding: 8px 15px;
        margin: 5px;
        background-color: #4CAF50;
        color: white;
        border: none;
        border-radius: 4px;
        cursor: pointer;
        font-size: 14px;
    }

    .favorite-collection-btn:hover {
        background-color: #45a049;
    }

    .favorite-new-collection {
        display: flex;
        gap: 10px;
        margin-top: 15px;
        padding-top: 15px;
        border-top: 1px solid #ddd;
    }

    .favorite-new-input {
        flex: 1;
        padding: 8px;
        border: 1px solid #ddd;
        border-radius: 4px;
        font-size: 14px;
    }

    .favorite-create-btn {
        padding: 8px 15px;
        background-color: #2196F3;
        color: white;
        border: none;
        border-radius: 4px;
        cursor: pointer;
        font-size: 14px;
    }

    .favorite-create-btn:hover {
        background-color: #1976D2;
    }

    .favorite-close-btn {
        margin-top: 15px;
        padding: 10px 20px;
        width: 100%;
        background-color: #757575;
        color: white;
        border: none;
        border-radius: 4px;
        cursor: pointer;
        font-size: 14px;
    }

    .favorite-close-btn:hover {
        background-color: #616161;
    }

    /* 固定收藏夹样式 */
    .fixed-collections {
        margin-bottom: 20px;
        padding-bottom: 15px;
        border-bottom: 2px solid #ddd;
    }

    .fixed-collections-list {
        display: flex;
        gap: 10px;
        flex-wrap: wrap;
    }

    .fixed-collection-btn {
        display: flex;
        align-items: center;
        gap: 5px;
        padding: 8px 15px;
        background-color: #f5f5f5;
        border: 1px solid #ddd;
        border-radius: 4px;
        cursor: pointer;
        font-size: 14px;
        transition: all 0.2s ease;
    }

    .fixed-collection-btn:hover {
        background-color: #e0e0e0;
    }

    .fixed-collection-btn.active {
        background-color: #4CAF50;
        color: white;
        border-color: #4CAF50;
    }

    .fixed-collection-icon {
        font-size: 16px;
        line-height: 1;
    }

    .category-icon {
        font-size: 12px;
        line-height: 1;
        margin-left: 5px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 2px;
        vertical-align: middle;
        transition: opacity 0.2s ease;
        position: relative;
        white-space: nowrap;
    }

    .category-icon:hover {
        opacity: 0.7;
    }

    .category-icon-symbol {
        font-size: 14px;
        line-height: 1;
        display: inline-block;
    }

    .category-icon-text {
        font-size: 11px;
        line-height: 1;
        display: inline-block;
        font-weight: normal;
    }

    .category-icon.category-uncensored {
        color: #333;
    }

    .category-icon.category-uncensored .category-icon-symbol {
        color: #333;
    }

    .category-icon.category-uncensored .category-icon-text {
        color: #333;
    }

    .category-icon.category-ai-decensored {
        color: #666;
    }

    .category-icon.category-ai-decensored .category-icon-symbol {
        color: #666;
    }

    .category-icon.category-ai-decensored .category-icon-text {
        color: #666;
    }

    .category-icon.category-censored {
        color: #000;
    }

    .category-icon.category-censored .category-icon-symbol {
        color: #000;
    }

    .category-icon.category-censored .category-icon-text {
        color: #000;
    }

    /* 快捷方式工具提示样式 */
    .shortcut-tooltip {
        position: fixed;
        background-color: rgba(0, 0, 0, 0.9);
        color: white;
        padding: 8px 12px;
        border-radius: 4px;
        font-size: 12px;
        z-index: 20000;
        pointer-events: none;
        box-shadow: 0 2px 8px rgba(0,0,0,0.3);
    }

    .tooltip-line {
        margin: 2px 0;
        white-space: nowrap;  /* 不折行 */
        overflow: hidden;
        text-overflow: ellipsis;  /* 超出部分显示省略号 */
        max-width: 500px;  /* 设置最大宽度 */
    }

    .tooltip-line:first-child {
        font-weight: bold;
        border-bottom: 1px solid rgba(255, 255, 255, 0.3);
        padding-bottom: 4px;
        margin-bottom: 6px;
    }

    /* 滚动到底部按钮样式 */
    .scroll-to-next-btn {
        position: fixed;
        bottom: 0;
        left: 50%;
        transform: translateX(-50%);
        width: 450px;
        min-width: 450px;
        height: 50px;
        border: none;
        background: transparent;
        color: rgba(0, 0, 0, 0.3);
        font-size: 14px;
        cursor: pointer;
        opacity: 0;
        pointer-events: none;
        transition: all 0.3s ease;
        z-index: 9999;
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: none;
        border-radius: 80px 80px 0 0;
    }

    .scroll-to-next-btn:hover {
        color: rgba(0, 0, 0, 0.5);
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
    }

    .scroll-to-next-btn:active {
        transform: translateX(-50%) translateY(2px);
    }

    /* 回到顶部按钮样式 */
    .scroll-to-top-btn {
        position: fixed;
        bottom: 30px;
        right: 30px;
        width: 50px;
        height: 50px;
        border: none;
        border-radius: 50%;
        background: rgba(0, 0, 0, 0.05);
        color: rgba(0, 0, 0, 0.4);
        font-size: 20px;
        cursor: pointer;
        opacity: 0;
        pointer-events: none;
        transition: all 0.3s ease;
        z-index: 9998;
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
    }

    .scroll-to-top-btn:hover {
        background: rgba(0, 0, 0, 0.1);
        color: rgba(0, 0, 0, 0.6);
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        transform: translateY(-3px);
    }

    .scroll-to-top-btn:active {
        transform: translateY(-1px);
    }
`;
document.head.appendChild(style);
