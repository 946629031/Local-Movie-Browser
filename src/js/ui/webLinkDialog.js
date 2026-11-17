const { shell } = require('electron');
const dataManager = require('../dataManager');

// 归一化并校验链接：只允许 HTTPS
function normalizeUrl(raw) {
    const value = String(raw == null ? '' : raw).trim();
    if (!value) {
        return { ok: false, error: '请输入链接' };
    }

    // 用户只输入域名时自动补全协议
    const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(value)
        ? value
        : `https://${value}`;

    try {
        const parsed = new URL(candidate);
        if (parsed.protocol !== 'https:') {
            return { ok: false, error: '只支持 HTTPS 链接' };
        }
        if (!parsed.hostname) {
            return { ok: false, error: '请输入有效的 HTTPS 链接' };
        }
        return { ok: true, url: parsed.toString() };
    } catch (error) {
        return { ok: false, error: '请输入有效的 HTTPS 链接' };
    }
}

// 使用系统默认浏览器打开 HTTPS 链接
function openExternalUrl(raw) {
    const result = normalizeUrl(raw);
    if (!result.ok) {
        if (window.showToast) window.showToast(result.error, 'error');
        return false;
    }

    try {
        Promise.resolve(shell.openExternal(result.url)).catch((error) => {
            if (window.showToast) window.showToast('打开网页失败: ' + error.message, 'error');
        });
    } catch (error) {
        if (window.showToast) window.showToast('打开网页失败: ' + error.message, 'error');
        return false;
    }
    return true;
}

/**
 * 显示视频网页链接编辑弹窗
 * @param {object} options { folderPath, videoName, currentUrl, onSaved }
 */
function showVideoLinkDialog(options = {}) {
    const { folderPath, videoName, currentUrl = '', onSaved } = options;
    const existing = document.querySelector('.video-link-dialog');
    if (existing) existing.remove();

    const dialog = document.createElement('div');
    dialog.className = 'ffmpeg-dialog video-link-dialog';

    const content = document.createElement('div');
    content.className = 'ffmpeg-dialog-content video-link-content';

    const title = document.createElement('div');
    title.className = 'ffmpeg-dialog-title';
    title.innerText = '🌐 视频网页链接';
    content.appendChild(title);

    const subtitle = document.createElement('div');
    subtitle.className = 'ffmpeg-dialog-subtitle video-link-name';
    subtitle.innerText = videoName || '';
    content.appendChild(subtitle);

    const inputGroup = document.createElement('div');
    inputGroup.className = 'ffmpeg-input-group';

    const label = document.createElement('label');
    label.innerText = 'HTTPS 链接';
    inputGroup.appendChild(label);

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'ffmpeg-input video-link-input';
    input.placeholder = 'https://example.com/video';
    input.value = currentUrl || '';
    inputGroup.appendChild(input);

    const errorText = document.createElement('div');
    errorText.className = 'video-link-error';
    inputGroup.appendChild(errorText);

    content.appendChild(inputGroup);

    const actions = document.createElement('div');
    actions.className = 'ffmpeg-dialog-actions';

    const cancelBtn = document.createElement('button');
    cancelBtn.className = 'ffmpeg-dialog-btn cancel';
    cancelBtn.innerText = '取消';
    actions.appendChild(cancelBtn);

    const saveBtn = document.createElement('button');
    saveBtn.className = 'ffmpeg-dialog-btn confirm';
    saveBtn.innerText = currentUrl ? '保存修改' : '保存';
    actions.appendChild(saveBtn);

    content.appendChild(actions);

    if (currentUrl) {
        const clearRow = document.createElement('div');
        clearRow.className = 'video-link-clear-row';

        const clearBtn = document.createElement('button');
        clearBtn.className = 'video-link-clear';
        clearBtn.innerText = '🗑 清除链接';
        clearRow.appendChild(clearBtn);
        content.appendChild(clearRow);

        clearBtn.onclick = () => {
            dataManager.videoLinks.clear(folderPath, videoName);
            closeDialog();
            if (onSaved) onSaved('');
            if (window.showToast) window.showToast('已清除网页链接', 'success');
        };
    }

    dialog.appendChild(content);
    document.body.appendChild(dialog);

    let closed = false;

    function showError(message) {
        errorText.innerText = message || '';
        input.classList.add('has-error');
    }

    function closeDialog() {
        if (closed) return;
        closed = true;
        dialog.classList.add('out');
        setTimeout(() => {
            if (dialog.parentNode) dialog.parentNode.removeChild(dialog);
        }, 300);
    }

    function save() {
        const result = normalizeUrl(input.value);
        if (!result.ok) {
            showError(result.error);
            input.focus();
            return;
        }

        const isCreating = !currentUrl;
        dataManager.videoLinks.set(folderPath, videoName, result.url);
        closeDialog();
        if (onSaved) onSaved(result.url);
        if (window.showToast) {
            window.showToast(isCreating ? '网页链接已保存' : '网页链接已更新', 'success');
        }
    }

    cancelBtn.onclick = closeDialog;
    saveBtn.onclick = save;

    input.addEventListener('input', () => {
        errorText.innerText = '';
        input.classList.remove('has-error');
    });

    input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            save();
        } else if (event.key === 'Escape') {
            event.preventDefault();
            closeDialog();
        }
    });

    dialog.addEventListener('click', (event) => {
        if (event.target === dialog) closeDialog();
    });

    input.focus();
    input.select();
}

module.exports = {
    normalizeUrl,
    openExternalUrl,
    showVideoLinkDialog
};
