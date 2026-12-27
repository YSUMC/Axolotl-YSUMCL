type Content = {
    project_type?: string
    file_path?: string
    instanceCapabilities?: {
        canToggle: boolean
        canDelete: boolean
        canUpdate: boolean
        canChangeVersion: boolean
        canRestorePackDefault: boolean
    }
}
export function isPersonalContent(item: Content) {
    const parts = item.file_path?.replaceAll('\\', '/').split('/')
    return (
        ['resourcepack', 'shader', 'shaderpack', 'schematic'].includes(item.project_type ?? '') &&
        (!parts ||
            (parts.length > 1 &&
                ['resourcepacks', 'shaderpacks', 'schematics'].includes(parts[0].toLowerCase()) &&
                parts.every(
                    (part) => part && part !== '.' && part !== '..' && !part.includes(':'),
                )))
    )
}
export function applyOfficialContentCapabilities<T extends Content>(item: T, official: boolean): T {
    if (!official || isPersonalContent(item)) return item
    return {
        ...item,
        instanceCapabilities: {
            canToggle: false,
            canDelete: false,
            canUpdate: false,
            canChangeVersion: false,
            canRestorePackDefault: false,
        },
    }
}
