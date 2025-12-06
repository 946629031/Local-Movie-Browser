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
        // 计算总页数
        totalPages = Math.ceil(allFolders.length / foldersPerPage);
        // 初始化分页按钮
        initPagination();
    }

    // 计算当前页需要展示的文件夹
    const foldersToDisplay = allFolders.slice(currentPage * foldersPerPage, (currentPage + 1) * foldersPerPage);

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
        imagesToDisplay = images;  // 记录当前文件夹的所有图片

        // 优先展示图片
        images.forEach((image, index) => {
            const imgElement = document.createElement('img');
            imgElement.src = image;
            imgElement.className = 'image';
            imgElement.onclick = () => openImage(index);  // 点击图片时放大
            folderDiv.appendChild(imgElement);
        });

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
function openImage(index) {
    const image = imagesToDisplay[index];

    let modal = document.querySelector('.image-modal');  // 检查页面上是否已有模态框
    if (!modal) {
        // 如果没有模态框，则创建一个新的模态框
        modal = document.createElement('div');
        modal.className = 'image-modal';
        const closeButton = document.createElement('button');
        closeButton.innerText = '关闭';
        closeButton.onclick = () => {
            document.body.removeChild(modal);  // 关闭模态框
        };
        modal.appendChild(closeButton);
        document.body.appendChild(modal);
    }

    // 更新模态框中的图片
    const imgElement = modal.querySelector('.modal-image');
    if (imgElement) {
        imgElement.src = image;  // 如果模态框已经有图片元素，更新其源
    } else {
        const newImgElement = document.createElement('img');
        newImgElement.src = image;
        newImgElement.className = 'modal-image';
        modal.appendChild(newImgElement);
    }

    // 设置当前显示的图片索引
    currentImageIndex = index;
}

// 监听键盘方向键，左右切换图片
function handleKeyDown(event) {
    if (event.key === 'ArrowLeft') {
        currentImageIndex = (currentImageIndex === 0) ? imagesToDisplay.length - 1 : currentImageIndex - 1;
        openImage(currentImageIndex);
    } else if (event.key === 'ArrowRight') {
        currentImageIndex = (currentImageIndex === imagesToDisplay.length - 1) ? 0 : currentImageIndex + 1;
        openImage(currentImageIndex);
    }
}

document.addEventListener('keydown', handleKeyDown);  // 监听键盘事件

// 页面加载时显示内容
displayContent();


// CSS 样式：分页按钮固定在页面底部，左侧文件夹列表滚动
const style = document.createElement('style');
style.innerHTML = `
    .folder-list {
        margin-left: 200px;  /* 给左侧分页按钮留出空间 */
        padding: 20px;
    }

    .pagination {
        position: fixed;
        bottom: 20px;
        left: 0;
        width: 150px;  /* 控制按钮宽度 */
        max-height: 80vh;  /* 最大高度 */
        overflow-y: auto;  /* 支持垂直滚动 */
        display: flex;
        flex-direction: column;
        gap: 5px;
        padding: 10px;
        background-color: #f0f0f0;
        border-right: 1px solid #ddd;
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
    }

    .open-btn {
        font-size: 10px;
        padding: 5px;
        cursor: pointer;
    }

    .open-video-btn {
        font-size: 10px;
        padding: 3px;
        cursor: pointer;
    }

    .folder {
        margin-bottom: 20px;
    }

    .video-paths p {
        margin: 5px 0;
    }

    .image {
        max-width: 100%;
        height: auto;
        margin: 5px;
    }
`;
document.head.appendChild(style);
