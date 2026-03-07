// renderer/js/ui/shortcutTooltip.ts

export function initShortcutTooltip() {
    // 基础 Tooltip 实现已经在 AppState 中处理，这里预留功能
}

export function handleTooltipEvents(element: HTMLElement, text: string) {
    element.addEventListener('mouseenter', () => {
        const tooltip = document.querySelector('.custom-tooltip') as HTMLElement;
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
