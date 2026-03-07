"use strict";
// renderer/js/styles.ts
Object.defineProperty(exports, "__esModule", { value: true });
exports.applyInterestStyles = applyInterestStyles;
exports.initGlobalStyles = initGlobalStyles;
function applyInterestStyles() {
    // 动态生成基于兴趣的 CSS 变量或类
    let styleEl = document.getElementById('interest-styles');
    if (!styleEl) {
        styleEl = document.createElement('style');
        styleEl.id = 'interest-styles';
        document.head.appendChild(styleEl);
    }
    styleEl.innerHTML = `
        .interest-high { border-left: 4px solid var(--accent-emerald); }
        .interest-medium { border-left: 4px solid var(--accent-blue); }
        .interest-low { border-left: 4px solid var(--accent-red); opacity: 0.6; }
    `;
}
function initGlobalStyles() {
    applyInterestStyles();
}
//# sourceMappingURL=styles.js.map