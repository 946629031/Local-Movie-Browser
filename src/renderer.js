const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');  // 引入 Node.js child_process 模块

const directoryPath = 'H:\\new';  // 修改为你要搜索的目录
const outputFile = path.join(__dirname, 'folders.txt');  // 输出文件路径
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

// 初始化分页按钮（只在第一次调用时创建）
function initPagination() {
    if (paginationDiv) return;  // 如果已经初始化，直接返回

    paginationDiv = document.createElement('div');
    paginationDiv.className = 'pagination';
    document.body.appendChild(paginationDiv);  // 添加到 body，避免被 contentDiv 清空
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
    }

    // 根据是否有搜索关键词决定使用哪个文件夹列表
    const foldersToUse = (searchKeyword && searchKeyword.trim() !== '') ? filteredFolders : allFolders;
    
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

        // 创建打开文件夹按钮
        const openButton = document.createElement('button');
        openButton.innerText = '打开';
        openButton.className = 'open-btn';  // 添加一个类来控制按钮样式
        openButton.onclick = () => openFolder(folder);  // 点击按钮时调用打开文件夹函数
        
        // 把标题和按钮放在同一行内
        const titleDiv = document.createElement('div');
        titleDiv.className = 'folder-title';
        titleDiv.appendChild(folderTitle);
        titleDiv.appendChild(openButton);

        folderDiv.appendChild(titleDiv);  // 文件夹的标题和按钮放在同一个 div 里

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

    // 自动滚动到页面顶部
    window.scrollTo(0, 0);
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

// 页面加载时显示内容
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
        margin-left: 200px;  /* 给左侧分页按钮留出空间 */
        padding: 20px;
        max-width: calc(100% - 200px);  /* 防止内容溢出 */
        box-sizing: border-box;
        overflow-x: hidden;  /* 防止横向滚动 */
    }

    .pagination {
        position: fixed;
        top: 70px;  /* 从搜索栏下方开始 */
        left: 0;
        width: 150px;  /* 控制按钮宽度 */
        max-height: calc(100vh - 90px);  /* 最大高度，留出搜索栏和底部空间 */
        overflow-y: auto;  /* 支持垂直滚动 */
        display: flex;
        flex-direction: column;
        gap: 5px;
        padding: 10px;
        background-color: #f0f0f0;
        border-right: 1px solid #ddd;
        z-index: 100;  /* 确保在内容之上，但低于搜索栏 */
    }

    .pagination button {
        padding: 5px 10px;
        font-size: 12px;
        cursor: pointer;
        min-width: 40px;
        border: 1px solid #ccc;
        background-color: #fff;
        transition: all 0.2s ease;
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
        margin-right: 10px;
        word-break: break-word;  /* 允许长标题换行 */
        max-width: calc(100% - 60px);  /* 为按钮留出空间 */
    }

    .open-btn {
        font-size: 10px;
        padding: 5px;
        cursor: pointer;
        flex-shrink: 0;  /* 按钮不收缩 */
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
`;
document.head.appendChild(style);
