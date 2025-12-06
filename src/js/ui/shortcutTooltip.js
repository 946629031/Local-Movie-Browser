// 创建快捷方式工具提示
function createShortcutTooltip(button, name, target) {
    let tooltip = null;
    
    button.addEventListener('mouseenter', () => {
        tooltip = document.createElement('div');
        tooltip.className = 'shortcut-tooltip';
        
        const nameLine = document.createElement('div');
        nameLine.className = 'tooltip-line';
        nameLine.innerText = name;
        tooltip.appendChild(nameLine);
        
        const targetLine = document.createElement('div');
        targetLine.className = 'tooltip-line';
        targetLine.innerText = target;
        tooltip.appendChild(targetLine);
        
        document.body.appendChild(tooltip);
        
        const rect = button.getBoundingClientRect();
        tooltip.style.left = rect.right + 10 + 'px';
        tooltip.style.top = rect.top + 'px';
    });
    
    button.addEventListener('mouseleave', () => {
        if (tooltip) {
            document.body.removeChild(tooltip);
            tooltip = null;
        }
    });
    
    button.addEventListener('mousemove', () => {
        if (tooltip) {
            const rect = button.getBoundingClientRect();
            tooltip.style.left = rect.right + 10 + 'px';
            tooltip.style.top = rect.top + 'px';
        }
    });
}

module.exports = {
    createShortcutTooltip
};

