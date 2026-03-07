"use strict";
// renderer/js/search.ts
Object.defineProperty(exports, "__esModule", { value: true });
exports.searchFolders = searchFolders;
function searchFolders(allFolders, keyword) {
    if (!keyword || keyword.trim() === '')
        return allFolders;
    const lowerKeyword = keyword.toLowerCase();
    return allFolders.filter(folder => {
        const folderName = folder.split('/').pop()?.toLowerCase() || '';
        return folderName.includes(lowerKeyword);
    });
}
//# sourceMappingURL=search.js.map