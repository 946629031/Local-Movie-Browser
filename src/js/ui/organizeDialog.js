const path = require('path');
const organizer = require('../organizer');

/**
 * 显示整理影片弹窗
 * @param {object} options { folders: 候选文件夹路径数组, onDone: 完成回调 }
 */
function showOrganizeDialog(options = {}) {
    const { folders = [], onDone } = options;
    const candidates = organizer.findMultiVideoFolders(folders);
    const existing = document.querySelector('.organize-dialog');
    if (existing) existing.remove();

    if (candidates.length === 0) {
        if (window.showToast) window.showToast('没有发现包含多个视频的文件夹', 'info');
        return;
    }

    const totalVideos = candidates.reduce((sum, item) => sum + item.videoNames.length, 0);
    const selected = new Set(candidates.map(item => item.folder));
    const plans = new Map(candidates.map(item => [item.folder, organizer.planSplit(item.folder)]));

    const dialog = document.createElement('div');
    dialog.className = 'ffmpeg-dialog organize-dialog';

    const content = document.createElement('div');
    content.className = 'ffmpeg-dialog-content organize-content';

    const title = document.createElement('div');
    title.className = 'ffmpeg-dialog-title';
    title.innerText = '🗂 整理影片';
    content.appendChild(title);

    const summary = document.createElement('div');
    summary.className = 'organize-summary';
    summary.innerText = `共 ${candidates.length} 个文件夹、${totalVideos} 个视频，将拆分为 ${totalVideos} 个子文件夹`;
    content.appendChild(summary);

    const toolbar = document.createElement('div');
    toolbar.className = 'organize-toolbar';

    const selectAll = document.createElement('button');
    selectAll.className = 'organize-tool-btn';
    selectAll.innerText = '全选';
    toolbar.appendChild(selectAll);

    const selectNone = document.createElement('button');
    selectNone.className = 'organize-tool-btn';
    selectNone.innerText = '全不选';
    toolbar.appendChild(selectNone);

    content.appendChild(toolbar);

    const list = document.createElement('div');
    list.className = 'organize-list';
    content.appendChild(list);

    const checkboxes = [];

    candidates.forEach(candidate => {
        const plan = plans.get(candidate.folder);

        const item = document.createElement('label');
        item.className = 'organize-item';

        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.checked = true;
        checkbox.dataset.folder = candidate.folder;
        checkbox.onchange = () => {
            if (checkbox.checked) {
                selected.add(candidate.folder);
            } else {
                selected.delete(candidate.folder);
            }
            updateConfirmState();
        };
        checkboxes.push(checkbox);
        item.appendChild(checkbox);

        const info = document.createElement('div');
        info.className = 'organize-item-info';

        const folderLine = document.createElement('div');
        folderLine.className = 'organize-folder';
        folderLine.innerText = plan.folderName;
        info.appendChild(folderLine);

        const countLine = document.createElement('div');
        countLine.className = 'organize-video-count';
        countLine.innerText = `${candidate.videoNames.length} 个视频`;
        info.appendChild(countLine);

        const targets = document.createElement('div');
        targets.className = 'organize-targets';
        targets.innerText = '→ ' + plan.items.map(entry => path.basename(entry.targetFolder)).join('、');
        info.appendChild(targets);

        item.appendChild(info);
        list.appendChild(item);
    });

    const progress = document.createElement('div');
    progress.className = 'organize-progress';
    content.appendChild(progress);

    const actions = document.createElement('div');
    actions.className = 'ffmpeg-dialog-actions';

    const cancelBtn = document.createElement('button');
    cancelBtn.className = 'ffmpeg-dialog-btn cancel';
    cancelBtn.innerText = '取消';

    const confirmBtn = document.createElement('button');
    confirmBtn.className = 'ffmpeg-dialog-btn confirm';

    actions.appendChild(cancelBtn);
    actions.appendChild(confirmBtn);
    content.appendChild(actions);

    dialog.appendChild(content);
    document.body.appendChild(dialog);

    let closed = false;
    let running = false;

    function closeDialog() {
        if (closed) return;
        closed = true;
        dialog.classList.add('out');
        setTimeout(() => {
            if (dialog.parentNode) dialog.parentNode.removeChild(dialog);
        }, 300);
    }

    function updateConfirmState() {
        confirmBtn.disabled = running || selected.size === 0;
        confirmBtn.innerText = running ? '整理中...' : `开始整理 (${selected.size})`;
    }

    selectAll.onclick = () => {
        if (running) return;
        checkboxes.forEach(cb => {
            cb.checked = true;
            selected.add(cb.dataset.folder);
        });
        updateConfirmState();
    };

    selectNone.onclick = () => {
        if (running) return;
        checkboxes.forEach(cb => {
            cb.checked = false;
            selected.delete(cb.dataset.folder);
        });
        updateConfirmState();
    };

    cancelBtn.onclick = () => {
        if (running) return;
        closeDialog();
    };

    dialog.addEventListener('click', event => {
        if (event.target === dialog && !running) closeDialog();
    });

    confirmBtn.onclick = async () => {
        if (running || selected.size === 0) return;

        running = true;
        cancelBtn.disabled = true;
        updateConfirmState();

        try {
            const result = await organizer.splitFolders([...selected], {
                onProgress: ({ index, total, folder }) => {
                    progress.innerText = `正在处理 ${index}/${total}：${path.basename(folder)}`;
                }
            });

            if (window.showToast) {
                const extra = [];
                if (result.failed > 0) extra.push(`失败 ${result.failed} 个`);
                if (result.errors.length > 0) extra.push(result.errors[0]);
                window.showToast(
                    `✅ 已整理 ${result.movedVideos} 个影片${extra.length ? '（' + extra.join('，') + '）' : ''}`,
                    result.failed > 0 ? 'error' : 'success'
                );
            }

            closeDialog();
            if (typeof onDone === 'function') onDone(result);
        } catch (error) {
            running = false;
            cancelBtn.disabled = false;
            progress.innerText = '整理失败: ' + error.message;
            updateConfirmState();
            if (window.showToast) window.showToast('整理失败: ' + error.message, 'error');
        }
    };

    updateConfirmState();
}

module.exports = {
    showOrganizeDialog
};
