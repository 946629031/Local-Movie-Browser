"use strict";
// renderer/js/ui/shortcutTooltip.ts
Object.defineProperty(exports, "__esModule", { value: true });
exports.initShortcutTooltip = initShortcutTooltip;
exports.handleTooltipEvents = handleTooltipEvents;
function initShortcutTooltip() {
    // 基础 Tooltip 实现已经在 AppState 中处理，这里预留功能
}
function handleTooltipEvents(element, text) {
    element.addEventListener('mouseenter', () => {
        const tooltip = document.querySelector('.custom-tooltip');
        if (tooltip) {
            tooltip.innerText = text;
            tooltip.classList.add('show');
        }
    });
    element.addEventListener('mouseleave', () => {
        const tooltip = document.querySelector('.custom-tooltip');
        if (tooltip) {
            tooltip.classList.remove('show');
        }
    });
}
//# sourceMappingURL=shortcutTooltip.js.map