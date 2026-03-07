// renderer/js/search.ts

export function searchFolders(allFolders: string[], keyword: string): string[] {
    if (!keyword || keyword.trim() === '') return allFolders;
    
    const lowerKeyword = keyword.toLowerCase();
    return allFolders.filter(folder => {
        const folderName = folder.split('/').pop()?.toLowerCase() || '';
        return folderName.includes(lowerKeyword);
    });
}
