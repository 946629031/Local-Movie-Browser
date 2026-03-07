"use strict";
// renderer/js/ui/imageViewer.ts
Object.defineProperty(exports, "__esModule", { value: true });
exports.imageViewer = exports.ImageViewer = void 0;
class ImageViewer {
    currentImages = [];
    currentIndex = 0;
    modal = null;
    constructor() { }
    openImage(images, index) {
        this.currentImages = images;
        this.currentIndex = index;
        this.createModal();
    }
    createModal() {
        if (this.modal) {
            document.body.removeChild(this.modal);
        }
        this.modal = document.createElement('div');
        this.modal.className = 'image-modal';
        this.modal.onclick = (e) => {
            if (e.target === this.modal)
                this.closeImageModal();
        };
        const img = document.createElement('img');
        img.className = 'modal-image';
        img.src = `file:///${this.currentImages[this.currentIndex].replace(/\\/g, '/')}`;
        this.modal.appendChild(img);
        // 关闭按钮
        const closeBtn = document.createElement('button');
        closeBtn.className = 'modal-close-btn';
        closeBtn.innerHTML = '×';
        closeBtn.onclick = () => this.closeImageModal();
        this.modal.appendChild(closeBtn);
        // 导航按钮
        if (this.currentImages.length > 1) {
            const prevBtn = document.createElement('button');
            prevBtn.className = 'modal-nav-btn prev';
            prevBtn.innerHTML = '‹';
            prevBtn.onclick = (e) => {
                e.stopPropagation();
                this.navigate(-1);
            };
            this.modal.appendChild(prevBtn);
            const nextBtn = document.createElement('button');
            nextBtn.className = 'modal-nav-btn next';
            nextBtn.innerHTML = '›';
            nextBtn.onclick = (e) => {
                e.stopPropagation();
                this.navigate(1);
            };
            this.modal.appendChild(nextBtn);
        }
        document.body.appendChild(this.modal);
        document.body.style.overflow = 'hidden';
    }
    navigate(direction) {
        this.currentIndex = (this.currentIndex + direction + this.currentImages.length) % this.currentImages.length;
        const img = this.modal?.querySelector('.modal-image');
        if (img) {
            img.src = `file:///${this.currentImages[this.currentIndex].replace(/\\/g, '/')}`;
        }
    }
    closeImageModal() {
        if (this.modal) {
            document.body.removeChild(this.modal);
            this.modal = null;
            document.body.style.overflow = '';
        }
    }
}
exports.ImageViewer = ImageViewer;
exports.imageViewer = new ImageViewer();
//# sourceMappingURL=imageViewer.js.map