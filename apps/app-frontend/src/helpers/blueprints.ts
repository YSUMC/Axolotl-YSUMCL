import { invoke } from '@tauri-apps/api/core'

export type BlueprintEntry = {
    name: string
    path: string
    bytes: number
    directory: boolean
    blocked: boolean
}
export type BlueprintDirectory = {
    root: string
    path: string
    exists: boolean
    truncated: boolean
    entries: BlueprintEntry[]
}
export function browseBlueprintDirectory(instanceId: string, relative = 'schematics') {
    return invoke<BlueprintDirectory>('plugin:instance|instance_browse_resources', {
        instanceId,
        relative,
    })
}
export async function listBlueprints(instanceId: string) {
    const pending = ['schematics'],
        files: BlueprintEntry[] = []
    let visited = 0,
        truncated = false
    while (pending.length && visited++ < 256) {
        const folder = await browseBlueprintDirectory(instanceId, pending.shift()!)
        truncated ||= folder.truncated
        for (const entry of folder.entries) {
            if (entry.blocked) continue
            if (entry.directory) pending.push(entry.path)
            else if (/\.nbt$/i.test(entry.name)) files.push(entry)
        }
    }
    return {
        files: files.sort((a, b) => a.path.localeCompare(b.path)),
        truncated: truncated || pending.length > 0,
    }
}
