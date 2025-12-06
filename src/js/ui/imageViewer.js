// 图片查看器模块
let imagesToDisplay = [];
let currentImageIndex = 0;

function openImage(images, index) {
    if (!images || images.length === 0 || index < 0 || index >= images.length) {
        return;
    }
    
    imagesToDisplay = images;
    currentImageIndex = index;
    
    const imagePath = `file:///${images[index].replace(/\\/g, '/')}`;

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
        
        const img = document.createElement('img');
        img.className = 'modal-image';
        modal.appendChild(img);
        
        document.body.appendChild(modal);
        
        window.addEventListener('keydown', handleKeyPress);
    }
    
    const img = modal.querySelector('.modal-image');
    img.src = imagePath;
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
}

function showPreviousImage() {
    if (imagesToDisplay.length === 0) return;
    currentImageIndex = (currentImageIndex - 1 + imagesToDisplay.length) % imagesToDisplay.length;
    const imagePath = `file:///${imagesToDisplay[currentImageIndex].replace(/\\/g, '/')}`;
    const img = document.querySelector('.modal-image');
    if (img) {
        img.src = imagePath;
        updateImageCounter();
    }
}

function showNextImage() {
    if (imagesToDisplay.length === 0) return;
    currentImageIndex = (currentImageIndex + 1) % imagesToDisplay.length;
    const imagePath = `file:///${imagesToDisplay[currentImageIndex].replace(/\\/g, '/')}`;
    const img = document.querySelector('.modal-image');
    if (img) {
        img.src = imagePath;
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

