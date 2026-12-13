// 主入口文件 - 模块化版本
const path = require('path');
const config = require('./js/config');
const dataManager = require('./js/dataManager');
const fileSystem = require('./js/fileSystem');
const search = require('./js/search');
const screenshot = require('./js/screenshot');
const uiComponents = require('./js/ui/components');
const favoriteDialog = require('./js/ui/favoriteDialog');
const shortcutTooltip = require('./js/ui/shortcutTooltip');
const imageViewer = require('./js/ui/imageViewer');
const webLinkDialog = require('./js/ui/webLinkDialog');
const organizeDialog = require('./js/ui/organizeDialog');
const styles = require('./js/styles');

// 应用状态
class AppState {
    constructor() {
        this.currentPage = 0;
        this.totalPages = 0;
        this.allFolders = [];
        this.scrollToNextButton = null;
        this.scrollToTopButton = null;
        this.scrollHandler = null;
        this.toastContainer = null;
        this.tooltip = null; 
        this.longTimeUnopenedFolders = []; 
        this.isScanning = false; // 新增：正在扫描状态
        this.latestVideoTimes = new Map(); // 每个文件夹内最新视频的添加时间
    }
}

const appState = new AppState();

// --- UX 增强：Tooltip 提示系统 ---
function initTooltip() {
    if (!appState.tooltip) {
        appState.tooltip = document.createElement('div');
        appState.tooltip.className = 'custom-tooltip';
        document.body.appendChild(appState.tooltip);
        
        document.addEventListener('mousemove', (e) => {
            if (appState.tooltip.classList.contains('show')) {
                appState.tooltip.style.left = e.clientX + 'px';
                appState.tooltip.style.top = e.clientY + 'px';
            }
        });
    }
}

function handleTooltipEvents(element, text) {
    element.addEventListener('mouseenter', () => {
        initTooltip();
        appState.tooltip.innerText = text;
        appState.tooltip.classList.add('show');
    });
    
    element.addEventListener('mouseleave', () => {
        if (appState.tooltip) {
            appState.tooltip.classList.remove('show');
        }
    });
}

// --- UX 增强：调皮话语池 ---
const UX_MESSAGES = {
    like: [
        "眼光真不错，这片子我也爱看！😎",
        "好评收到！我也觉得这电影封神了。✨",
        "这就帮您贴上好片标签，嘿嘿。🚀",
        "心有灵犀啊，这就是我们要找的！🎬",
        "点赞成功！这就去给它打个大红花。🌹"
    ],
    dislike: [
        "没关系，烂片这就给您屏蔽掉！🗑️",
        "这种片子确实不配占据您的视野。🤮",
        "懂了懂了，以后尽量少推这种。🚫",
        "哎呀，辣眼睛！这就帮您记仇了。😡",
        "撤退！这电影不看也罢。💨"
    ],
    favorite: [
        "明白，已经在您的私人宝库里放好了！🏰",
        "这就是您的心头好了吧？已记录。📒",
        "收藏成功！下次找它一秒钟的事。⭐",
        "这文件夹真有牌面，进收藏夹啦！💎",
        "宝藏发现！这就帮您存进保险箱。🔐"
    ],
    open: [
        "冲冲冲！这部片子真的绝。🔥",
        "文件夹已为您搬开，请进！🚪",
        "准备好零食，电影要开始啦。🍿",
        "这就为您直达现场！🎬",
        "动作真快！文件夹已闪现。⚡"
    ]
};

function getRandomMsg(type) {
    const messages = UX_MESSAGES[type];
    return messages[Math.floor(Math.random() * messages.length)];
}

// --- UX 增强：Toast 提示系统 ---
function showToast(message, type = 'info') {
    if (!appState.toastContainer) {
        appState.toastContainer = document.createElement('div');
        appState.toastContainer.className = 'toast-container';
        document.body.appendChild(appState.toastContainer);
    }
    
    // 限制最多显示数量（例如 2 个）
    const maxToasts = 2;
    while (appState.toastContainer.children.length >= maxToasts) {
        appState.toastContainer.removeChild(appState.toastContainer.firstChild);
    }

    const toast = document.createElement('div');
    toast.className = 'toast-item';
    const icon = type === 'success' ? '✅' : (type === 'error' ? '❌' : 'ℹ️');
    toast.innerHTML = `<span>${icon}</span> <span>${message}</span>`;
    
    appState.toastContainer.appendChild(toast);
    
    // 3秒后自动淡出并移除
    setTimeout(() => {
        toast.classList.add('out');
        setTimeout(() => {
            if (toast.parentNode === appState.toastContainer) {
                appState.toastContainer.removeChild(toast);
            }
        }, 400); // 增加动画预留时间
    }, 3000);
}

// 导出到全局供其他模块调用
window.showToast = showToast;

// --- 通用确认弹窗 ---
function showConfirmDialog({ title, message, confirmText = '确认', cancelText = '取消' }) {
    return new Promise((resolve) => {
        const dialog = document.createElement('div');
        dialog.className = 'ffmpeg-dialog confirm-dialog';
        dialog.innerHTML = `
            <div class="ffmpeg-dialog-content">
                <div class="ffmpeg-dialog-title">${title}</div>
                <div class="confirm-dialog-message">${message}</div>
                <div class="ffmpeg-dialog-actions">
                    <button class="ffmpeg-dialog-btn cancel">${cancelText}</button>
                    <button class="ffmpeg-dialog-btn confirm">${confirmText}</button>
                </div>
            </div>
        `;

        let closed = false;
        const close = (result) => {
            if (closed) return;
            closed = true;
            dialog.classList.add('out');
            setTimeout(() => dialog.remove(), 300);
            resolve(result);
        };

        dialog.querySelector('.cancel').onclick = () => close(false);
        dialog.querySelector('.confirm').onclick = () => close(true);
        dialog.addEventListener('click', (event) => {
            if (event.target === dialog) close(false);
        });

        document.body.appendChild(dialog);
    });
}

// --- UX 增强：全局键盘快捷键 ---
window.addEventListener('keydown', (e) => {
    // 1. ESC 关闭所有弹出层
    if (e.key === 'Escape') {
        const modal = document.querySelector('.image-modal, .favorite-dialog, .ffmpeg-dialog');
        if (modal) {
            // 如果有特定的关闭逻辑则调用，否则直接移除
            if (modal.classList.contains('image-modal')) {
                imageViewer.closeImageModal();
            } else if (modal.classList.contains('ffmpeg-dialog')) {
                const cancelBtn = modal.querySelector('.cancel');
                if (cancelBtn) cancelBtn.click();
                else document.body.removeChild(modal);
            } else {
                document.body.removeChild(modal);
            }
            showToast('已关闭弹窗');
        }
    }
    
    // 2. 方向键翻页 (仅在主列表模式且无弹窗时生效)
    if (!document.querySelector('.image-modal, .favorite-dialog, .settings-dialog')) {
        if (e.key === 'ArrowLeft') {
            if (appState.currentPage > 0) {
                appState.currentPage--;
                displayContent();
                showToast(`跳转至第 ${appState.currentPage + 1} 页`);
            }
        } else if (e.key === 'ArrowRight') {
            if (appState.currentPage < appState.totalPages - 1) {
                appState.currentPage++;
                displayContent();
                showToast(`跳转至第 ${appState.currentPage + 1} 页`);
            }
        }
    }
});

// 初始化数据与 UI
dataManager.initAllData();

// 预先初始化 UI 组件，确保侧边栏即使无数据也可见
uiComponents.initSearchBar((keyword) => {
    if (keyword && keyword.trim() !== '') {
        uiComponents.sortMode = 'default';
        uiComponents.selectedCollection = null;
        uiComponents.updateSortTab();
    }
    appState.currentPage = 0;
    displayContent();
});

uiComponents.initPagination(() => {
    appState.currentPage = 0;
    appState.longTimeUnopenedFolders = []; // 清空随机缓存，实现“点击即洗牌”
    displayContent();
}, (page) => {
    appState.currentPage = page;
    displayContent();
});

// 更新点赞按钮
function updateLikeButton(folderPath) {
    const likeButton = document.querySelector(`.action-btn.like[data-folder-path="${CSS.escape(folderPath)}"]`);
    if (likeButton) {
        const likeCount = dataManager.likes.getCount(folderPath);
        likeButton.innerHTML = `👍 <span>${likeCount}</span>`;
    }
}

// 更新点踩按钮
function updateDislikeButton(folderPath) {
    const dislikeButton = document.querySelector(`.action-btn.dislike[data-folder-path="${CSS.escape(folderPath)}"]`);
    if (dislikeButton) {
        const dislikeCount = dataManager.dislikes.getCount(folderPath);
        dislikeButton.innerHTML = `👎 <span>${dislikeCount}</span>`;
    }
}

// 时间格式化
function formatDateTime(timestamp) {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

// 获取视频时长 (秒)
async function getVideoDuration(videoPath) {
    return new Promise((resolve) => {
        const video = document.createElement('video');
        video.preload = 'metadata';
        video.onloadedmetadata = () => {
            const duration = video.duration;
            resolve(duration);
        };
        video.onerror = () => {
            resolve(0);
        };
        // 转换路径为 file 协议
        video.src = `file:///${videoPath.replace(/\\/g, '/')}`;
        
        // 设置超时，防止某些格式卡死
        setTimeout(() => resolve(0), 2000);
    });
}

// 秒转 HH:MM:SS
function formatSecondsToTime(seconds) {
    if (!seconds || isNaN(seconds) || seconds <= 0) return '00:01:00';
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    return [h, m, s].map(v => String(v).padStart(2, '0')).join(':');
}

// 更新打开按钮
function updateOpenButton(folderPath) {
    const openButton = document.querySelector(`.open-btn[data-folder-path="${CSS.escape(folderPath)}"]`);
    if (openButton) {
        const openCount = dataManager.openCounts.getCount(folderPath);
        const countSpan = openButton.querySelector('span');
        if (countSpan) countSpan.innerText = openCount;
    }
}

// 点赞文件夹
function likeFolder(folderPath, event) {
    if (event) event.stopPropagation();
    dataManager.likes.increment(folderPath);
    updateLikeButton(folderPath);
    showToast(getRandomMsg('like'), 'success');
}

// 显示 FFMPEG 对话框
function showFfmpegDialog(videoPath, defaultDuration, callback) {
    const dialog = document.createElement('div');
    dialog.className = 'ffmpeg-dialog';

    const videoName = path.basename(videoPath);
    const initialEndTime = defaultDuration || '00:01:00';
    const defaultStartTime = '00:00:03';

    dialog.innerHTML = `
        <div class="ffmpeg-dialog-content">
            <div class="ffmpeg-dialog-title">✂️ 复制切片命令</div>
            <div class="ffmpeg-dialog-subtitle">${videoName}</div>

            <div class="ffmpeg-input-group">
                <div class="start-time-header">
                    <label>开始时间 (Start Time)</label>
                    <label class="convert720-toggle" title="重编码为 720P: -vf scale=-2:720 -c:v libx264 -crf 20 -preset fast">
                        <input type="checkbox" id="ffmpeg-convert-720">
                        <span>转为720P</span>
                    </label>
                </div>
                <input type="text" id="ffmpeg-start-time" class="ffmpeg-input" value="${defaultStartTime}" placeholder="00:00:00">
            </div>

            <div class="ffmpeg-input-group">
                <label>结束时间 (End Time)</label>
                <input type="text" id="ffmpeg-end-time" class="ffmpeg-input" value="${initialEndTime}" placeholder="00:00:00">
            </div>

            <div class="ffmpeg-dialog-actions">
                <button class="ffmpeg-dialog-btn cancel">取消</button>
                <button class="ffmpeg-dialog-btn confirm">复制并关闭</button>
            </div>
        </div>
    `;

    document.body.appendChild(dialog);

    const startInput = dialog.querySelector('#ffmpeg-start-time');
    const endInput = dialog.querySelector('#ffmpeg-end-time');
    const convert720Checkbox = dialog.querySelector('#ffmpeg-convert-720');
    const cancelBtn = dialog.querySelector('.cancel');
    const confirmBtn = dialog.querySelector('.confirm');

    startInput.focus();
    startInput.select();

    const closeDialog = () => {
        dialog.classList.add('out');
        setTimeout(() => {
            if (dialog.parentNode) {
                document.body.removeChild(dialog);
            }
        }, 300);
    };

    cancelBtn.onclick = closeDialog;

    // 读取当前输入, 按勾选状态决定复制普通切片命令还是 720P 转码命令
    confirmBtn.onclick = () => {
        const startTime = startInput.value.trim() || defaultStartTime;
        const endTime = endInput.value.trim() || initialEndTime;
        const mode = convert720Checkbox.checked ? '720p' : 'copy';

        callback(startTime, endTime, mode);
        closeDialog();
    };

    // 允许回车确认
    [startInput, endInput].forEach(input => {
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                confirmBtn.click();
            } else if (e.key === 'Escape') {
                cancelBtn.click();
            }
        });
    });
}

// 点踩文件夹
function dislikeFolder(folderPath, event) {
    if (event) event.stopPropagation();
    dataManager.dislikes.increment(folderPath);
    updateDislikeButton(folderPath);
    showToast(getRandomMsg('dislike'));
}

// 创建文件夹项 (兼容网格与列表)
function createFolderItem(folder) {
    const isList = uiComponents.viewMode === 'list';
    const card = document.createElement('div');
    card.className = isList ? 'folder-card list-view glass' : 'folder-card glass';
    
    const folderName = path.basename(folder);
    const creationTime = fileSystem.getFolderCreationTime(folder);
    const folderSize = fileSystem.getFolderSize(folder);
    const formattedSize = fileSystem.formatFileSize(folderSize);
    const openCount = dataManager.openCounts.getCount(folder);

    // UX 增强：卡片在创建时应用渐入效果
    card.classList.add('fade-in');
    
    // UX 增强：双击卡片直接打开文件夹 (排除按钮点击)
    card.ondblclick = (e) => {
        // 如果点到了按钮或按钮内的元素，不触发打开操作
        if (e.target.closest('.action-btn')) {
            return;
        }
        dataManager.openCounts.increment(folder);
        updateOpenButton(folder);
        fileSystem.openFolder(folder);
        showToast(getRandomMsg('open'), 'success');
    };

    // 卡片头部
    const header = document.createElement('div');
    header.className = 'card-header';
    
    const title = document.createElement('div');
    title.className = 'card-title';
    title.title = folderName;
    title.innerText = folderName;
    header.appendChild(title);

    // 如果命中原因是文件夹内的视频文件名，显示具体匹配到的文件
    const hasKeyword = uiComponents.searchKeyword && uiComponents.searchKeyword.trim() !== '';
    const matchedFile = hasKeyword ? search.getMatchedFileName(folder) : null;
    if (matchedFile) {
        const matchLine = document.createElement('div');
        matchLine.className = 'card-match-file';
        matchLine.title = matchedFile;
        matchLine.innerText = `🎬 匹配：${matchedFile}`;
        header.appendChild(matchLine);
    }

    const meta = document.createElement('div');
    meta.className = 'card-meta';
    
    const sizeBadge = document.createElement('span');
    sizeBadge.className = 'badge';
    sizeBadge.innerText = formattedSize;
    handleTooltipEvents(sizeBadge, '文件夹占用硬盘空间');
    
    const timeBadge = document.createElement('span');
    timeBadge.className = 'badge';
    timeBadge.innerText = creationTime;
    handleTooltipEvents(timeBadge, '文件夹在您的电脑上创建的时间');
    
    meta.appendChild(sizeBadge);
    meta.appendChild(timeBadge);
    header.appendChild(meta);
    card.appendChild(header);

    // 图片和视频
    const { videos, images } = fileSystem.getFilesInFolder(folder);
    
    // 图片单元格
    const previewContainer = document.createElement('div');
    if (images.length > 0) {
        previewContainer.className = 'image-preview-container collapsed'; // 默认折叠展示约2行
        
        // 间隔插入 GIF：将 GIF 和普通图片交替排列
        const gifs = images.filter(img => img.toLowerCase().endsWith('.gif'));
        const nonGifs = images.filter(img => !img.toLowerCase().endsWith('.gif'));
        
        const interleavedImages = [];
        const maxLen = Math.max(gifs.length, nonGifs.length);
        
        // 随机设定起始类型：50% 几率以 GIF 开头，50% 几率以普通图开头
        const startWithGif = gifs.length > 0 && (nonGifs.length === 0 || Math.random() < 0.5);
        
        for (let i = 0; i < maxLen; i++) {
            if (startWithGif) {
                if (i < gifs.length) interleavedImages.push(gifs[i]);
                if (i < nonGifs.length) interleavedImages.push(nonGifs[i]);
            } else {
                if (i < nonGifs.length) interleavedImages.push(nonGifs[i]);
                if (i < gifs.length) interleavedImages.push(gifs[i]);
            }
        }
        
        // 我们渲染稍多一些（例如 50 张）
        interleavedImages.slice(0, 50).forEach((image, index) => {
            const imgElement = document.createElement('img');
            imgElement.src = `file:///${image.replace(/\\/g, '/')}`;
            imgElement.className = 'preview-thumb';
            // 使用交错后的列表进行预览，确保查看顺序一致
            imgElement.onclick = () => imageViewer.openImage(interleavedImages, index);
            previewContainer.appendChild(imgElement);
        });
        card.appendChild(previewContainer);
    }

    // 🎨 UI 改进：如果图片较多，创建一个“展开图库”按钮
    let globalExpandBtn = null;
    if (images.length > 8) {
        globalExpandBtn = document.createElement('button');
        globalExpandBtn.className = 'action-btn expand-all-btn';
        globalExpandBtn.style.cssText = 'padding:2px 8px; font-size:11px;';
        globalExpandBtn.innerHTML = '🔽 展开图库';
        globalExpandBtn.onclick = (e) => {
            e.stopPropagation();
            const isCollapsed = previewContainer.classList.toggle('collapsed');
            globalExpandBtn.innerHTML = isCollapsed ? '🔽 展开图库' : '🔼 收起图库';
            if (isCollapsed) {
                setTimeout(() => {
                    card.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }, 50);
            }
        };
    }

    // 列表模式下的视频列表改进展示 (保持原样)
    if (videos.length > 0) {
        const videoList = document.createElement('div');
        videoList.style.padding = '0 20px 15px';
        videoList.style.fontSize = '0.8rem';
        videoList.style.color = 'var(--text-secondary)';
        videoList.innerHTML = `<div style="margin-bottom:5px; font-weight:600;">🎬 视频 (${videos.length}):</div>`;
        
        // 无论网格还是列表模式，都展示全部视频
        const videosToShow = videos;
        videosToShow.forEach((v, vIndex) => {
            const vName = path.basename(v);
            const videoContainer = document.createElement('div');
            videoContainer.style.marginBottom = '2px';

            const videoItem = document.createElement('div');
            videoItem.style.cssText = 'display:flex; align-items:center; gap:8px; padding:0 20px;';
            
            const nameSpan = document.createElement('span');
            nameSpan.style.cssText = 'white-space:nowrap; overflow:hidden; text-overflow:ellipsis; flex:1; font-size:0.8rem; color:var(--text-secondary);';
            nameSpan.title = vName;
            nameSpan.textContent = `• ${vName}`;
            videoItem.appendChild(nameSpan);

            // 如果有按钮，塞到第一个视频这一行
            if (vIndex === 0 && globalExpandBtn) {
                videoItem.appendChild(globalExpandBtn);
            }

            // 🌐 每个视频独立记录一个 HTTPS 网页链接
            const webLinkBtn = document.createElement('button');
            webLinkBtn.className = 'action-btn video-web-btn';

            const editWebLinkBtn = document.createElement('button');
            editWebLinkBtn.className = 'action-btn video-web-edit-btn';
            editWebLinkBtn.innerText = '✏️';
            editWebLinkBtn.title = '编辑网页链接';

            let videoWebUrl = dataManager.videoLinks.get(folder, vName);

            const refreshWebLinkUI = () => {
                const hasLink = !!videoWebUrl;
                webLinkBtn.innerText = hasLink ? '🌐 访问网页' : '🌐 添加网页';
                webLinkBtn.title = hasLink ? videoWebUrl : '添加网页链接';
                webLinkBtn.classList.toggle('has-link', hasLink);
                editWebLinkBtn.style.display = hasLink ? 'inline-flex' : 'none';
            };

            refreshWebLinkUI();

            webLinkBtn.onclick = (e) => {
                e.stopPropagation();
                if (videoWebUrl) {
                    webLinkDialog.openExternalUrl(videoWebUrl);
                } else {
                    webLinkDialog.showVideoLinkDialog({
                        folderPath: folder,
                        videoName: vName,
                        currentUrl: '',
                        onSaved: (url) => {
                            videoWebUrl = url;
                            refreshWebLinkUI();
                        }
                    });
                }
            };

            editWebLinkBtn.onclick = (e) => {
                e.stopPropagation();
                webLinkDialog.showVideoLinkDialog({
                    folderPath: folder,
                    videoName: vName,
                    currentUrl: videoWebUrl,
                    onSaved: (url) => {
                        videoWebUrl = url;
                        refreshWebLinkUI();
                    }
                });
            };

            videoItem.appendChild(webLinkBtn);
            videoItem.appendChild(editWebLinkBtn);

            const playBtn = document.createElement('button');
            playBtn.className = 'action-btn';
            playBtn.style.cssText = 'padding:2px 8px; font-size:11px;';
            playBtn.textContent = '播放';
            playBtn.onclick = () => {
                dataManager.openCounts.increment(folder);
                updateOpenButton(folder);
                window.openVideo(v);
            };
            videoItem.appendChild(playBtn);
            videoContainer.appendChild(videoItem);

            // FFMPEG 命令复制栏
            const ext = path.extname(v);
            const base = path.basename(v, ext);
            const dir = path.dirname(v);
            const outputPath = path.join(dir, base + '_剪辑' + ext);
            const output720Path = path.join(dir, base + '_720P' + ext);
            const ffmpegCmd = `ffmpeg -ss 00:00:03 -i "${v}" -to 00:37:49 -c copy "${outputPath}"`;

            const cmdRow = document.createElement('div');
            cmdRow.className = 'ffmpeg-row';
            
            const cmdText = document.createElement('span');
            cmdText.className = 'ffmpeg-cmd';
            cmdText.textContent = ffmpegCmd;
            cmdText.title = ffmpegCmd;
            cmdRow.appendChild(cmdText);

            const copyBtn = document.createElement('button');
            copyBtn.className = 'copy-cmd-btn';
            copyBtn.innerHTML = '复制切片命令';
            copyBtn.onclick = async (e) => {
                e.stopPropagation();
                
                // UX 增强：加载中提示
                const originalBtnText = copyBtn.innerHTML;
                copyBtn.innerHTML = '⌛ 计算时长...';
                copyBtn.disabled = true;
                
                try {
                    const durationSec = await getVideoDuration(v);
                    const durationStr = formatSecondsToTime(durationSec);
                    
                    showFfmpegDialog(v, durationStr, (start, end, mode) => {
                        let finalCmd;
                        if (mode === '720p') {
                            // 720P 重编码: x264 软件编码, CRF 20 恒定质量, fast 预设, 宽度取偶数避免绿边
                            finalCmd = `ffmpeg -ss ${start} -i "${v}" -to ${end} -vf "scale=-2:720" -c:v libx264 -crf 20 -preset fast -c:a copy "${output720Path}"`;
                        } else {
                            finalCmd = `ffmpeg -ss ${start} -i "${v}" -to ${end} -c copy "${outputPath}"`;
                        }
                        const { clipboard } = require('electron');
                        clipboard.writeText(finalCmd);
                        showToast(mode === '720p' ? '720P 转码命令已复制' : 'FFMPEG 命令已复制 (自定义时间)', 'success');
                    });
                } finally {
                    copyBtn.innerHTML = originalBtnText;
                    copyBtn.disabled = false;
                }
            };
            cmdRow.appendChild(copyBtn);
            videoContainer.appendChild(cmdRow);

            videoList.appendChild(videoContainer);
        });
        card.appendChild(videoList);
    } else if (globalExpandBtn) {
        // --- 核心修正：当没有视频，但图片超过 8 张时，在此处补上“展开图库”按钮 ---
        const expandRow = document.createElement('div');
        expandRow.style.padding = '0 20px 15px';
        expandRow.appendChild(globalExpandBtn);
        card.appendChild(expandRow);
    }

    // 卡片底部操作栏
    const actions = document.createElement('div');
    actions.className = 'card-actions';
    
    // 左侧主要按钮 (此时仅作占位或后续添加新功能使用)
    const leftGroup = document.createElement('div');
    leftGroup.style.display = 'flex';
    leftGroup.style.gap = '8px';

    // 📷 自动截图按钮
    const shotBtn = document.createElement('button');
    shotBtn.className = 'action-btn screenshot-btn';
    shotBtn.setAttribute('data-folder-path', folder);
    shotBtn.innerHTML = images.length > 0 ? '📷 重新生成截图' : '📷 生成截图';
    shotBtn.onclick = async (e) => {
        e.stopPropagation();
        if (shotBtn.disabled) return;

        const currentFiles = fileSystem.getFilesInFolder(folder);
        if (currentFiles.videos.length === 0) {
            showToast('该文件夹内没有视频文件', 'error');
            return;
        }

        // 已有图片时先确认，避免误覆盖
        if (currentFiles.images.length > 0) {
            const confirmed = await showConfirmDialog({
                title: '重新生成截图？',
                message: '该文件夹已有图片，将删除之前自动生成的截图并重新生成。你自己添加的图片不会被删除。',
                confirmText: '重新生成'
            });
            if (!confirmed) return;
        }

        const originalHTML = shotBtn.innerHTML;
        shotBtn.disabled = true;
        shotBtn.classList.add('loading');

        try {
            const summary = await screenshot.generateForFolder(folder, {
                onProgress: (progress) => {
                    shotBtn.innerHTML = progress.videoTotal > 1
                        ? `⌛ 生成中 ${progress.videoIndex}/${progress.videoTotal}`
                        : `⌛ 生成中 ${progress.shot}/${progress.shotTotal}`;
                }
            });

            // 局部刷新本卡片，让新截图立刻出现在图库里
            if (summary.generated > 0) {
                card.replaceWith(createFolderItem(folder));
            }

            if (summary.generated > 0) {
                const extra = [];
                if (summary.skipped > 0) extra.push(`跳过 ${summary.skipped} 个视频`);
                if (summary.errors.length > 0) extra.push(`${summary.errors.length} 个失败`);
                showToast(`✅ 已生成 ${summary.generated} 张截图${extra.length ? '（' + extra.join('，') + '）' : ''}`, 'success');
            } else if (summary.skipped > 0) {
                showToast(`⏭️ ${summary.skipped} 个视频时长过短或无法读取，已跳过`, 'info');
            } else {
                showToast('生成截图失败: ' + (summary.errors[0] || '未知错误'), 'error');
            }
        } catch (error) {
            showToast('生成截图失败: ' + error.message, 'error');
            shotBtn.innerHTML = originalHTML;
            shotBtn.disabled = false;
            shotBtn.classList.remove('loading');
        }
    };
    leftGroup.appendChild(shotBtn);

    // 📦 多视频文件夹拆分入口
    if (videos.length >= 2) {
        const splitBtn = document.createElement('button');
        splitBtn.className = 'action-btn split-btn';
        splitBtn.innerText = '📦 拆分';
        splitBtn.title = '把每个视频拆到独立子文件夹';
        splitBtn.onclick = (e) => {
            e.stopPropagation();
            organizeDialog.showOrganizeDialog({
                folders: [folder],
                onDone: () => startBackgroundScan(false)
            });
        };
        leftGroup.appendChild(splitBtn);
    }

    // 右侧功能按钮组 (改为包含：打开、点赞、踩、收藏)
    const rightGroup = document.createElement('div');
    rightGroup.style.display = 'flex';
    rightGroup.style.gap = '8px';

    // 打开按钮 (现在挪到了右侧按钮组的开头)
    const openBtn = document.createElement('button');
    openBtn.className = 'action-btn primary open-btn';
    openBtn.setAttribute('data-folder-path', folder);
    openBtn.innerHTML = `📂 打开 <span>${openCount}</span>`;
    openBtn.onclick = () => {
        dataManager.openCounts.increment(folder);
        updateOpenButton(folder);
        fileSystem.openFolder(folder);
        showToast(getRandomMsg('open'), 'success');
    };

    const likeBtn = document.createElement('button');
    likeBtn.className = 'action-btn like';
    likeBtn.setAttribute('data-folder-path', folder);
    likeBtn.innerHTML = `👍 <span>${dataManager.likes.getCount(folder)}</span>`;
    likeBtn.onclick = (e) => likeFolder(folder, e);

    const dislikeBtn = document.createElement('button');
    dislikeBtn.className = 'action-btn dislike';
    dislikeBtn.setAttribute('data-folder-path', folder);
    dislikeBtn.innerHTML = `👎 <span>${dataManager.dislikes.getCount(folder)}</span>`;
    dislikeBtn.onclick = (e) => dislikeFolder(folder, e);

    const isFav = dataManager.favorites.isFavorite(folder);
    const favBtn = document.createElement('button');
    favBtn.className = `action-btn favorite ${isFav ? 'active' : ''}`;
    favBtn.setAttribute('data-folder-path', folder);
    favBtn.innerHTML = '⭐';
    favBtn.onclick = (e) => {
        e.stopPropagation();
        uiComponents.handleFavoriteClick(folder, favBtn);
    };

    // 组合按钮顺序：打开 | 点赞 | 点踩 | 收藏
    rightGroup.appendChild(openBtn);
    rightGroup.appendChild(likeBtn);
    rightGroup.appendChild(dislikeBtn);
    rightGroup.appendChild(favBtn);

    actions.appendChild(leftGroup);
    actions.appendChild(rightGroup);
    card.appendChild(actions);

    return card;
}

// 后台扫描函数
function startBackgroundScan(isManual = false) {
    if (appState.isScanning) return;
    appState.isScanning = true;
    
    if (isManual) {
        showToast('🔄 正在深度整理资源，请稍后...', 'info');
    }

    // 后台异步执行扫描
    setTimeout(() => {
        try {
            const newFolders = fileSystem.getFoldersFromMultiplePaths(config.directoryPaths);
            fileSystem.saveFoldersToFile(newFolders);
            dataManager.indexAllFolders(newFolders);
            
            appState.allFolders = newFolders;
            // 扫描完成后重建视频名索引，确保新增/删除的视频能被搜索到
            search.buildVideoIndex(newFolders);
            // 重建每个文件夹内最新视频的添加时间，确保新加入的视频能排到最前
            appState.latestVideoTimes = fileSystem.buildLatestVideoTimeMap(newFolders);
            appState.isScanning = false;
            
            // 只有手动刷新或原结果为空时才弹成功提示
            if (isManual) {
                showToast('✅ 扫描完成，全站数据已同步', 'success');
            }
            
            // 静默更新 UI 
            displayContent();
        } catch (e) {
            console.error('后台扫描失败:', e);
            appState.isScanning = false;
        }
    }, 200);
}

// 显示内容
function displayContent() {
    const contentDiv = document.getElementById('content');

    // 每次重绘先清掉上一页的「下一页」按钮，避免残留
    clearScrollToNextButton();
    
    // 检查路径配置，如果为空则引导用户设置
    if (!config.directoryPaths || config.directoryPaths.length === 0) {
        contentDiv.innerHTML = `
            <div class="startup-welcome">
                <div class="empty-state-icon">👋</div>
                <h2>欢迎使用 Local Movie Browser</h2>
                <p>您尚未添加任何扫描目录。请点击下方的按钮或侧边栏底部的“软件设置”来开始您的发现之旅。</p>
                <button class="action-btn primary" style="padding: 12px 30px; font-size: 16px;" onclick="require('./js/ui/components').showSettingsModal()">⚙️ 立即去设置</button>
            </div>
        `;
        return;
    }

    if (appState.allFolders.length === 0) {
        contentDiv.innerHTML = `
            <div class="empty-state fade-in">
                <div class="empty-state-icon">🔍</div>
                <h2>正在探索资源中...</h2>
                <p>扫描完成后将自动展示内容，请稍等片刻。</p>
            </div>
        `;
        return;
    }

    // 恢复分页控件显示 (如果是从随机模式切换回来)
    if (uiComponents.paginationDiv) {
        uiComponents.paginationDiv.style.display = 'flex';
    }

    let foldersToUse = (uiComponents.searchKeyword && uiComponents.searchKeyword.trim() !== '') 
        ? uiComponents.searchFolders(appState.allFolders, uiComponents.searchKeyword)
        : appState.allFolders;
    
    if (uiComponents.sortMode === 'favorites' && uiComponents.selectedCollection) {
        foldersToUse = foldersToUse.filter(folder => {
            const collections = dataManager.favorites.getCollections(folder);
            return collections.includes(uiComponents.selectedCollection);
        });
    }

    // 兴趣筛选 (除收藏夹模式外都支持)
    if (uiComponents.sortMode !== 'favorites' && uiComponents.interestFilter !== 'all') {
        foldersToUse = foldersToUse.filter(folder => {
            const interest = dataManager.interest.getInterest(folder);
            return interest === uiComponents.interestFilter;
        });
    }

    // 随机推荐模式单独渲染
    if (uiComponents.sortMode === 'shuffle') {
        displayShuffleMode();
        return;
    }
    
    if (uiComponents.sortMode === 'favorites' && uiComponents.selectedCollection) {
        foldersToUse = [...foldersToUse].sort((a, b) => dataManager.likes.getCount(b) - dataManager.likes.getCount(a));
    } else if (uiComponents.sortMode === 'likes') {
        if (uiComponents.likeSortMode === 'likes') {
            foldersToUse = [...foldersToUse].sort((a, b) => dataManager.likes.getCount(b) - dataManager.likes.getCount(a));
        } else {
            foldersToUse = [...foldersToUse].sort((a, b) => dataManager.dislikes.getCount(b) - dataManager.dislikes.getCount(a));
        }
    } else if (uiComponents.sortMode === 'recent-open') {
        foldersToUse = [...foldersToUse].sort((a, b) => dataManager.openCounts.getLastOpenTime(b) - dataManager.openCounts.getLastOpenTime(a));
    } else if (uiComponents.sortMode === 'recent-added') {
        // 最新添加：按文件夹内最新视频的添加时间排序；没有视频时回退到文件夹创建时间
        const latestVideoTimes = appState.latestVideoTimes || new Map();
        foldersToUse = [...foldersToUse].sort((a, b) => {
            const timeA = latestVideoTimes.get(a) || dataManager.utils.getBirthtime(a);
            const timeB = latestVideoTimes.get(b) || dataManager.utils.getBirthtime(b);
            return timeB - timeA;
        });
    } else if (uiComponents.sortMode === 'long-time-unopened') {
        // 如果缓存为空，则重新生成随机排序
        if (!appState.longTimeUnopenedFolders || appState.longTimeUnopenedFolders.length === 0) {
            const neverOpened = foldersToUse.filter(f => dataManager.openCounts.getCount(f) === 0);
            const opened = foldersToUse.filter(f => dataManager.openCounts.getCount(f) > 0);
            
            // 随机洗牌从未打开过的
            const shuffledNever = [...neverOpened].sort(() => Math.random() - 0.5);
            
            // 已打开过的按打开次数排序，次数一样的随机
            const shuffledOpened = [...opened].sort((a, b) => {
                const countA = dataManager.openCounts.getCount(a);
                const countB = dataManager.openCounts.getCount(b);
                if (countA !== countB) return countA - countB;
                return Math.random() - 0.5;
            });
            
            appState.longTimeUnopenedFolders = [...shuffledNever, ...shuffledOpened];
        }
        foldersToUse = appState.longTimeUnopenedFolders;
    }
    
    appState.totalPages = Math.ceil(foldersToUse.length / config.pagination.foldersPerPage);
    if (appState.currentPage >= appState.totalPages && appState.totalPages > 0) appState.currentPage = appState.totalPages - 1;
    
    const foldersToDisplay = foldersToUse.slice(
        appState.currentPage * config.pagination.foldersPerPage,
        (appState.currentPage + 1) * config.pagination.foldersPerPage
    );

    contentDiv.innerHTML = '';
    const container = document.createElement('div');
    const cols = config.layoutColumns || 1;
    container.className = uiComponents.viewMode === 'grid' 
        ? `folder-grid cols-${cols}` 
        : 'folder-grid list-view';

    foldersToDisplay.forEach(folder => {
        container.appendChild(createFolderItem(folder));
    });

    contentDiv.appendChild(container);

    uiComponents.updatePagination(appState.currentPage, appState.totalPages, (page) => {
        appState.currentPage = page;
        displayContent();
    }, (collection) => {
        appState.currentPage = 0;
        displayContent();
    });
    
    uiComponents.updateSortTab();
    window.scrollTo(0, 0);
    initScrollToNextButton();
}

// 移除「下一页」按钮及其滚动监听
function clearScrollToNextButton() {
    if (appState.scrollToNextButton && appState.scrollToNextButton.parentNode) {
        appState.scrollToNextButton.parentNode.removeChild(appState.scrollToNextButton);
    }
    appState.scrollToNextButton = null;

    if (appState.scrollHandler) {
        window.removeEventListener('scroll', appState.scrollHandler);
        appState.scrollHandler = null;
    }
}

// 初始化滚动到底部按钮
function initScrollToNextButton() {
    clearScrollToNextButton();

    if (appState.currentPage >= appState.totalPages - 1 || appState.totalPages === 0) {
        return;
    }

    const nextButton = document.createElement('button');
    nextButton.className = 'scroll-to-next-btn';
    nextButton.innerHTML = '点击去下一页 ↓';
    nextButton.title = `前往第 ${appState.currentPage + 2} 页`;
    nextButton.onclick = () => {
        if (appState.currentPage < appState.totalPages - 1) {
            appState.currentPage++;
            displayContent();
        }
    };

    appState.scrollToNextButton = nextButton;
    document.body.appendChild(nextButton);

    let scrollTimeout;
    appState.scrollHandler = function () {
        clearTimeout(scrollTimeout);
        scrollTimeout = setTimeout(() => {
            if (!appState.scrollToNextButton) return;

            const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
            const windowHeight = window.innerHeight;
            const documentHeight = document.documentElement.scrollHeight;

            const isNearBottom = scrollTop + windowHeight >= documentHeight - 150;
            const hasNextPage = appState.currentPage < appState.totalPages - 1;

            // 滚动到底部时才显示，点击后进入下一页
            appState.scrollToNextButton.classList.toggle('is-visible', isNearBottom && hasNextPage);

            if (appState.scrollToTopButton) {
                if (scrollTop > 300) {
                    appState.scrollToTopButton.style.opacity = '1';
                    appState.scrollToTopButton.style.pointerEvents = 'auto';
                } else {
                    appState.scrollToTopButton.style.opacity = '0';
                    appState.scrollToTopButton.style.pointerEvents = 'none';
                }
            }
        }, 100);
    };

    window.addEventListener('scroll', appState.scrollHandler, { passive: true });
    appState.scrollHandler();
}

// 初始化回到顶部按钮
function initScrollToTopButton() {
    if (appState.scrollToTopButton && appState.scrollToTopButton.parentNode) {
        appState.scrollToTopButton.parentNode.removeChild(appState.scrollToTopButton);
    }
    
    appState.scrollToTopButton = document.createElement('button');
    appState.scrollToTopButton.className = 'scroll-to-top-btn';
    appState.scrollToTopButton.innerHTML = '↑';
    appState.scrollToTopButton.title = '回到顶部';
    appState.scrollToTopButton.onclick = () => {
        window.scrollTo({
            top: 0,
            behavior: 'smooth'
        });
    };
    
    document.body.appendChild(appState.scrollToTopButton);
    
    appState.scrollToTopButton.style.opacity = '0';
    appState.scrollToTopButton.style.pointerEvents = 'none';
}
// --- 随机推荐 (Shuffle) 模式实现 ---
let shuffleIndex = 0;
let shuffleFolders = [];

function displayShuffleMode() {
    const contentDiv = document.getElementById('content');
    
    // 隐藏侧边栏分页控件
    if (uiComponents.paginationDiv) {
        uiComponents.paginationDiv.style.display = 'none';
    }

    // 获取随机洗牌后的列表
    if (shuffleFolders.length === 0) {
        if (!appState.allFolders || appState.allFolders.length === 0) {
            contentDiv.innerHTML = '<div class="empty-state"><h2>尚未发现可推荐的内容</h2><p>请先在设置中添加目录并等待扫描完成。</p></div>';
            return;
        }
        shuffleFolders = [...appState.allFolders].sort(() => Math.random() - 0.5);
        shuffleIndex = 0;
    }

    // 确保悬浮提示元素存在
    if (!document.getElementById('shuffle-title-tooltip')) {
        const tooltip = document.createElement('div');
        tooltip.id = 'shuffle-title-tooltip';
        tooltip.style.cssText = 'position:fixed; z-index:1000; background:rgba(0,0,0,0.8); color:white; padding:5px 10px; border-radius:4px; pointer-events:none; opacity:0; transition:opacity 0.2s; white-space:nowrap; font-size:12px;';
        document.body.appendChild(tooltip);
    }

    let container = contentDiv.querySelector('.shuffle-container');
    let carousel;

    if (!container) {
        contentDiv.innerHTML = '';
        container = document.createElement('div');
        container.className = 'shuffle-container';
        
        // 重新随机按钮
        const resetBtn = document.createElement('button');
        resetBtn.className = 'shuffle-reset-btn';
        resetBtn.innerHTML = '🔄 重新随机';
        resetBtn.onclick = () => {
            shuffleFolders = [];
            displayShuffleMode();
        };
        container.appendChild(resetBtn);

        carousel = document.createElement('div');
        carousel.className = 'shuffle-carousel';
        container.appendChild(carousel);

        // 创建三个永久卡片槽
        for (let i = 0; i < 3; i++) {
            const card = document.createElement('div');
            card.className = 'shuffle-card';
            card.dataset.slot = i;
            carousel.appendChild(card);
        }

        // 推荐控制按钮
        const controls = document.createElement('div');
        controls.className = 'shuffle-controls';

        const prevNav = document.createElement('button');
        prevNav.className = 'shuffle-nav-btn shuffle-prev-btn';
        prevNav.innerHTML = '‹';
        prevNav.onclick = () => {
            shuffleIndex = (shuffleIndex - 1 + shuffleFolders.length) % shuffleFolders.length;
            displayShuffleMode();
        };

        const interestBtn = document.createElement('button');
        interestBtn.className = 'shuffle-btn interested';
        interestBtn.innerHTML = '❤️ 感兴趣';
        interestBtn.onclick = (e) => {
            e.stopPropagation();
            const current = dataManager.interest.getInterest(shuffleFolders[shuffleIndex]);
            // 如果已经是感兴趣，再次点击则撤销 (设为 null)
            const newValue = current === 'interested' ? null : 'interested';
            dataManager.interest.setInterest(shuffleFolders[shuffleIndex], newValue);
            displayShuffleMode();
        };

        const notInterestBtn = document.createElement('button');
        notInterestBtn.className = 'shuffle-btn not-interested';
        notInterestBtn.innerHTML = '💤 没兴趣';
        notInterestBtn.onclick = (e) => {
            e.stopPropagation();
            dataManager.interest.setInterest(shuffleFolders[shuffleIndex], 'not-interested');
            shuffleIndex = (shuffleIndex + 1) % shuffleFolders.length;
            displayShuffleMode();
        };

        const noImgBtn = document.createElement('button');
        noImgBtn.className = 'shuffle-btn no-image';
        noImgBtn.innerHTML = '🖼️ 没图片';
        noImgBtn.onclick = (e) => {
            e.stopPropagation();
            dataManager.interest.setInterest(shuffleFolders[shuffleIndex], 'no-image');
            shuffleIndex = (shuffleIndex + 1) % shuffleFolders.length;
            displayShuffleMode();
        };

        const nextNav = document.createElement('button');
        nextNav.className = 'shuffle-nav-btn shuffle-next-btn';
        nextNav.innerHTML = '›';
        nextNav.onclick = () => {
            shuffleIndex = (shuffleIndex + 1) % shuffleFolders.length;
            displayShuffleMode();
        };

        // 将控制按钮放入底部栏
        controls.appendChild(interestBtn);
        controls.appendChild(notInterestBtn);
        controls.appendChild(noImgBtn);
        container.appendChild(controls);

        // 导航按钮改为绝对定位，作为容器的直接子元素
        container.appendChild(prevNav);
        container.appendChild(nextNav);

        contentDiv.appendChild(container);
        carousel = container.querySelector('.shuffle-carousel');
    } else {
        carousel = container.querySelector('.shuffle-carousel');
    }

    // 更新三个卡片的状态和内容
    const len = shuffleFolders.length;
    const getSafeIndex = (idx) => (idx + len) % len;
    
    const slots = carousel.querySelectorAll('.shuffle-card');
    
    // 定义映射：哪个 slot 对应哪个位置
    // slot 0, 1, 2 循环使用
    const mapping = [
        { type: 'active', idx: shuffleIndex, slotIdx: shuffleIndex % 3 },
        { type: 'next', idx: getSafeIndex(shuffleIndex + 1), slotIdx: (shuffleIndex + 1) % 3 },
        { type: 'prev', idx: getSafeIndex(shuffleIndex - 1), slotIdx: (shuffleIndex - 1 + 3) % 3 }
    ];

    mapping.forEach(item => {
        const card = slots[item.slotIdx];
        const folder = shuffleFolders[item.idx];
        
        // 仅在内容变化或兴趣状态变化时重新渲染卡片内部
        const currentInterest = dataManager.interest.getInterest(folder);
        if (card.dataset.folder !== folder || card.dataset.interest !== String(currentInterest)) {
            updateCardContent(card, folder);
            card.dataset.folder = folder;
            card.dataset.interest = String(currentInterest);
        }
        
        // 【修复】点击事件必须每次都更新映射，因为同一个卡片槽在切换时会从 prev 变成 active
        if (item.type === 'active') {
            card.onclick = () => showMovieDeepDialog(folder);
        } else {
            card.onclick = () => {
                shuffleIndex = item.idx;
                displayShuffleMode();
            };
        }
        
        // 每次都更新类名以触发布局切换动画
        card.className = `shuffle-card ${item.type}`;
    });

    uiComponents.updateSortTab();
}

/**
 * 更新单个卡片的内容
 */
function updateCardContent(card, folder) {
    card.innerHTML = '';
    const files = fileSystem.getFilesInFolder(folder);
    let thumb = files.images.find(img => img.toLowerCase().endsWith('.gif'));
    if (!thumb && files.images.length > 0) thumb = files.images[0];
    
    if (thumb) {
        const img = document.createElement('img');
        img.src = `file:///${thumb.replace(/\\/g, '/')}`;
        img.className = 'card-thumb';
        card.appendChild(img);
    }

    // 新增：右上角兴趣标志
    const interest = dataManager.interest.getInterest(folder);
    if (interest) {
        const tag = document.createElement('div');
        tag.className = `interest-tag ${interest}`;
        const labels = {
            'interested': '❤️',
            'not-interested': '💤',
            'no-image': '🖼️'
        };
        tag.innerText = labels[interest] || '';
        card.appendChild(tag);
    }

    const info = document.createElement('div');
    info.className = 'card-info';
    
    const folderName = path.basename(folder);
    const title = document.createElement('div');
    title.className = 'card-title';
    title.innerText = folderName;
    info.appendChild(title);

    const folderSize = fileSystem.getFolderSize(folder);
    const formattedSize = fileSystem.formatFileSize(folderSize);
    const creationTime = fileSystem.getFolderCreationTime(folder);

    const sizeTag = document.createElement('div');
    sizeTag.className = 'info-tag';
    sizeTag.innerHTML = `📦 ${formattedSize}`;
    handleTooltipEvents(sizeTag, '这个文件夹占用了多大的硬盘空间');
    info.appendChild(sizeTag);
    
    const timeTag = document.createElement('div');
    timeTag.className = 'info-tag';
    timeTag.innerHTML = `🕒 ${creationTime}`;
    handleTooltipEvents(timeTag, '这是文件夹在您的电脑上创建的时间');
    info.appendChild(timeTag);

    // 提示逻辑
    card.onmouseenter = () => {
        const tooltip = document.getElementById('shuffle-title-tooltip');
        if (tooltip) {
            tooltip.innerText = folderName;
            tooltip.style.opacity = '1';
        }
    };
    card.onmousemove = (e) => {
        const tooltip = document.getElementById('shuffle-title-tooltip');
        if (tooltip) {
            tooltip.style.left = (e.clientX + 15) + 'px';
            tooltip.style.top = (e.clientY + 15) + 'px';
        }
    };
    card.onmouseleave = () => {
        const tooltip = document.getElementById('shuffle-title-tooltip');
        if (tooltip) tooltip.style.opacity = '0';
    };



    card.appendChild(info);
}

/**
 * 深入详情展示弹窗
 */
function showMovieDeepDialog(folderPath) {
    const dialog = document.createElement('div');
    dialog.className = 'favorite-dialog';
    
    const content = document.createElement('div');
    content.className = 'favorite-dialog-content detail-dialog';
    content.style.maxWidth = '90vw';
    content.style.width = '1100px';
    content.style.padding = '0'; 
    content.style.display = 'flex';
    content.style.flexDirection = 'column';
    
    // 点击内容区外部关闭
    dialog.onclick = (e) => {
        if (e.target === dialog) {
            document.body.removeChild(dialog);
        }
    };
    
    const wrapper = document.createElement('div');
    wrapper.className = 'detail-wrapper';
    wrapper.style.flex = '1';
    wrapper.style.overflowY = 'auto';
    wrapper.style.padding = '20px';

    const folderItem = createFolderItem(folderPath);
    
    // 强制展开所有图片，移除“展开图库”按钮
    const gallery = folderItem.querySelector('.image-preview-container');
    if (gallery) {
        gallery.classList.remove('collapsed');
        gallery.style.maxHeight = 'none';
        const expandBtn = folderItem.querySelector('.expand-all-btn');
        if (expandBtn) expandBtn.style.display = 'none';
    }

    // 🏆 核心改进：提取按钮到最底层固定
    const actions = folderItem.querySelector('.card-actions');
    if (actions) {
        actions.style.background = 'var(--bg-card)';
        actions.style.marginTop = '0';
        actions.style.borderTop = '1px solid var(--border-color)';
        actions.style.borderRadius = '0 0 20px 20px';
        actions.style.padding = '16px 30px';
        folderItem.removeChild(actions);
    }

    wrapper.appendChild(folderItem);
    content.appendChild(wrapper);
    if (actions) content.appendChild(actions); // 将按钮作为 dialog 的页脚

    dialog.appendChild(content);
    document.body.appendChild(dialog);
}

// 全局函数（供外部调用）
window.openVideo = fileSystem.openVideo;
window.startRescan = () => startBackgroundScan(true);
window.getAllFolders = () => appState.allFolders;
window.refreshAfterOrganize = () => startBackgroundScan(false);

// --- 初始加载流程：秒开机制 ---

// 1. 尝试从缓存文件获取上一次的结果
try {
    const fs = require('fs');
    if (fs.existsSync(config.dataFiles.output)) {
        const data = fs.readFileSync(config.dataFiles.output, 'utf-8');
        if (data) {
            appState.allFolders = data.split('\n').filter(f => f.trim() !== '');
            dataManager.indexAllFolders(appState.allFolders);
            console.log(`成功从缓存恢复了 ${appState.allFolders.length} 个文件夹`);
        }
    }
} catch (e) {
    console.warn('读取启动缓存失败，将触发正常扫描流程');
}

// 2. 立即启动首次渲染（如果有缓存即秒开，否则显示等待提示）
displayContent();

// 3. 渲染完成后，立即启动后台扫描以更新数据
startBackgroundScan(false);

