// 图片查看器模块
let imagesToDisplay = [];
let currentImageIndex = 0;
let currentScale = 1;
let isDragging = false;
let dragStartX = 0;
let dragStartY = 0;
let dragStartScrollLeft = 0;
let dragStartScrollTop = 0;

function openImage(images, index) {
    if (!images || images.length === 0 || index < 0 || index >= images.length) {
        return;
    }
    
    imagesToDisplay = images;
    currentImageIndex = index;
    currentScale = 1; // 重置缩放
    
    const imagePath = `file:///${images[index].replace(/\\/g, '/')}`;
    const isGif = imagePath.toLowerCase().endsWith('.gif');

    let modal = document.querySelector('.image-modal');
    if (!modal) {
        modal = document.createElement('div');
        modal.className = 'image-modal';
        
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
        
        const prevButton = document.createElement('button');
        prevButton.innerHTML = '‹';
        prevButton.className = 'modal-nav-btn modal-prev-btn';
        prevButton.onclick = (e) => {
            e.stopPropagation();
            showPreviousImage();
        };
        modal.appendChild(prevButton);
        
        const nextButton = document.createElement('button');
        nextButton.innerHTML = '›';
        nextButton.className = 'modal-nav-btn modal-next-btn';
        nextButton.onclick = (e) => {
            e.stopPropagation();
            showNextImage();
        };
        modal.appendChild(nextButton);
        
        const imgContainer = document.createElement('div');
        imgContainer.className = 'modal-image-container';
        imgContainer.style.cssText = 'position: relative; width: 100%; height: 100%; display: flex; justify-content: center; align-items: center; overflow: auto;';
        
        // 点击容器外面（但不在图片上）时关闭弹窗
        imgContainer.addEventListener('click', (e) => {
            if (e.target === imgContainer) {
                closeImageModal();
            }
        });
        
        const img = document.createElement('img');
        img.className = 'modal-image';
        img.style.cssText = 'width: auto; height: auto; max-width: 90vw; max-height: 90vh; object-fit: contain; transition: transform 0.1s ease-out; cursor: move;';
        
        // 阻止图片点击事件冒泡，避免关闭弹窗
        img.addEventListener('click', (e) => {
            e.stopPropagation();
        });
        
        // 滚轮缩放
        img.addEventListener('wheel', (e) => {
            e.preventDefault();
            e.stopPropagation();
            
            const delta = e.deltaY > 0 ? -0.1 : 0.1;
            const newScale = Math.max(0.1, Math.min(5, currentScale + delta));
            
            if (newScale !== currentScale) {
                currentScale = newScale;
                img.style.transform = `scale(${currentScale})`;
                img.style.cursor = currentScale > 1 ? 'grab' : 'move';
            }
        });
        
        // 拖拽移动
        img.addEventListener('mousedown', (e) => {
            e.stopPropagation(); // 阻止事件冒泡
            if (currentScale > 1) {
                isDragging = true;
                dragStartX = e.clientX;
                dragStartY = e.clientY;
                dragStartScrollLeft = imgContainer.scrollLeft;
                dragStartScrollTop = imgContainer.scrollTop;
                img.style.cursor = 'grabbing';
            }
        });
        
        document.addEventListener('mousemove', (e) => {
            if (isDragging && currentScale > 1) {
                const deltaX = dragStartX - e.clientX;
                const deltaY = dragStartY - e.clientY;
                imgContainer.scrollLeft = dragStartScrollLeft + deltaX;
                imgContainer.scrollTop = dragStartScrollTop + deltaY;
            }
        });
        
        document.addEventListener('mouseup', () => {
            if (isDragging) {
                isDragging = false;
                const img = document.querySelector('.modal-image');
                if (img) {
                    img.style.cursor = currentScale > 1 ? 'grab' : 'move';
                }
            }
        });
        
        imgContainer.appendChild(img);
        modal.appendChild(imgContainer);
        
        document.body.appendChild(modal);
        
        window.addEventListener('keydown', handleKeyPress);
    }
    
    const img = modal.querySelector('.modal-image');
    const imgContainer = modal.querySelector('.modal-image-container');
    
    // 如果是 gif，默认显示宽度为视口宽度的80%
    if (isGif) {
        currentScale = 1;
        img.style.width = '80vw';
        img.style.height = 'auto';
        img.style.maxWidth = '80vw';
        img.style.maxHeight = 'none';
    } else {
        img.style.width = 'auto';
        img.style.height = 'auto';
        img.style.maxWidth = '90vw';
        img.style.maxHeight = '90vh';
    }
    
    img.src = imagePath;
    img.style.transform = `scale(${currentScale})`;
    img.style.cursor = currentScale > 1 ? 'grab' : 'move';
    
    // 等待图片加载完成后，如果是 gif 则居中显示
    img.onload = () => {
        if (isGif) {
            imgContainer.scrollLeft = (imgContainer.scrollWidth - imgContainer.clientWidth) / 2;
            imgContainer.scrollTop = (imgContainer.scrollHeight - imgContainer.clientHeight) / 2;
        }
    };
    
    updateImageCounter();
}

function closeImageModal() {
    const modal = document.querySelector('.image-modal');
    if (modal) {
        document.body.removeChild(modal);
        window.removeEventListener('keydown', handleKeyPress);
    }
    imagesToDisplay = [];
    currentImageIndex = 0;
    currentScale = 1;
    isDragging = false;
}

function showPreviousImage() {
    if (imagesToDisplay.length === 0) return;
    currentImageIndex = (currentImageIndex - 1 + imagesToDisplay.length) % imagesToDisplay.length;
    const imagePath = `file:///${imagesToDisplay[currentImageIndex].replace(/\\/g, '/')}`;
    const isGif = imagePath.toLowerCase().endsWith('.gif');
    const img = document.querySelector('.modal-image');
    const imgContainer = document.querySelector('.modal-image-container');
    
    if (img && imgContainer) {
        currentScale = 1; // 重置缩放
        // 重置滚动位置
        imgContainer.scrollLeft = 0;
        imgContainer.scrollTop = 0;
        
        if (isGif) {
            img.style.width = '80vw';
            img.style.height = 'auto';
            img.style.maxWidth = '80vw';
            img.style.maxHeight = 'none';
        } else {
            img.style.width = 'auto';
            img.style.height = 'auto';
            img.style.maxWidth = '90vw';
            img.style.maxHeight = '90vh';
        }
        img.src = imagePath;
        img.style.transform = `scale(${currentScale})`;
        img.style.cursor = currentScale > 1 ? 'grab' : 'move';
        
        // 等待图片加载完成后，如果是 gif 则居中显示
        img.onload = () => {
            if (isGif && imgContainer) {
                imgContainer.scrollLeft = (imgContainer.scrollWidth - imgContainer.clientWidth) / 2;
                imgContainer.scrollTop = (imgContainer.scrollHeight - imgContainer.clientHeight) / 2;
            }
        };
        updateImageCounter();
    }
}

function showNextImage() {
    if (imagesToDisplay.length === 0) return;
    currentImageIndex = (currentImageIndex + 1) % imagesToDisplay.length;
    const imagePath = `file:///${imagesToDisplay[currentImageIndex].replace(/\\/g, '/')}`;
    const isGif = imagePath.toLowerCase().endsWith('.gif');
    const img = document.querySelector('.modal-image');
    const imgContainer = document.querySelector('.modal-image-container');
    
    if (img && imgContainer) {
        currentScale = 1; // 重置缩放
        // 重置滚动位置
        imgContainer.scrollLeft = 0;
        imgContainer.scrollTop = 0;
        
        if (isGif) {
            img.style.width = '80vw';
            img.style.height = 'auto';
            img.style.maxWidth = '80vw';
            img.style.maxHeight = 'none';
        } else {
            img.style.width = 'auto';
            img.style.height = 'auto';
            img.style.maxWidth = '90vw';
            img.style.maxHeight = '90vh';
        }
        img.src = imagePath;
        img.style.transform = `scale(${currentScale})`;
        img.style.cursor = currentScale > 1 ? 'grab' : 'move';
        
        // 等待图片加载完成后，如果是 gif 则居中显示
        img.onload = () => {
            if (isGif && imgContainer) {
                imgContainer.scrollLeft = (imgContainer.scrollWidth - imgContainer.clientWidth) / 2;
                imgContainer.scrollTop = (imgContainer.scrollHeight - imgContainer.clientHeight) / 2;
            }
        };
        updateImageCounter();
    }
}

function updateImageCounter() {
    const modal = document.querySelector('.image-modal');
    if (!modal) return;
    
    let counter = modal.querySelector('.image-counter');
    if (!counter) {
        counter = document.createElement('div');
        counter.className = 'image-counter';
        counter.style.cssText = 'position: absolute; bottom: 20px; left: 50%; transform: translateX(-50%); color: white; background: rgba(0,0,0,0.7); padding: 5px 15px; border-radius: 15px; font-size: 14px; z-index: 10001;';
        modal.appendChild(counter);
    }
    counter.innerText = `${currentImageIndex + 1} / ${imagesToDisplay.length}`;
}

function handleKeyPress(e) {
    if (document.querySelector('.image-modal')) {
        if (e.key === 'ArrowLeft') {
            e.preventDefault();
            showPreviousImage();
        } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            showNextImage();
        } else if (e.key === 'Escape') {
            e.preventDefault();
            closeImageModal();
        }
    }
}

module.exports = {
    openImage,
    closeImageModal
};

