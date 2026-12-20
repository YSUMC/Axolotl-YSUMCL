import { defineMessages } from '@modrinth/ui'

export const blueprintMessages = defineMessages({
    officialResources: {
        id: 'blueprints.official-resources',
        defaultMessage:
            'Official mods are checked at each launch. Update the modpack from Home; resource packs, shaders and blueprints can be managed here.',
    },
    title: { id: 'blueprints.title', defaultMessage: 'Create blueprints' },
    import: { id: 'blueprints.import', defaultMessage: 'Import NBT' },
    refresh: { id: 'blueprints.refresh', defaultMessage: 'Refresh' },
    folder: { id: 'blueprints.folder', defaultMessage: 'Open folder' },
    search: { id: 'blueprints.search', defaultMessage: 'Search blueprints' },
    empty: {
        id: 'blueprints.empty',
        defaultMessage: 'No NBT blueprints here. Import a file or drop it here to get started.',
    },
    select: { id: 'blueprints.select', defaultMessage: 'Select a blueprint to preview.' },
    loading: { id: 'blueprints.loading', defaultMessage: 'Reading blueprint…' },
    rename: { id: 'blueprints.rename', defaultMessage: 'Rename' },
    remove: { id: 'blueprints.remove', defaultMessage: 'Remove' },
    confirmRemove: {
        id: 'blueprints.confirm-remove',
        defaultMessage:
            'Remove {name}? A recovery copy will be kept in the game folder’s .launcher-blueprint-trash directory.',
    },
    save: { id: 'blueprints.save', defaultMessage: 'Save' },
    cancel: { id: 'blueprints.cancel', defaultMessage: 'Cancel' },
    confirmImport: {
        id: 'blueprints.confirm-import',
        defaultMessage:
            'Copy {count} blueprint files into schematics? Existing files with the same name will be skipped.',
    },
    imported: {
        id: 'blueprints.imported',
        defaultMessage: 'Copied {copied} · Skipped {skipped} · Failed {failed}',
    },
    nbtOnly: { id: 'blueprints.nbt-only', defaultMessage: 'Choose .nbt blueprint files.' },
    materials: { id: 'blueprints.materials', defaultMessage: 'Block list' },
    count: { id: 'blueprints.count', defaultMessage: '{count} blocks' },
    layer: { id: 'blueprints.layer', defaultMessage: 'Show up to layer {layer}' },
    reset: { id: 'blueprints.reset', defaultMessage: 'Reset view' },
    controls: {
        id: 'blueprints.controls',
        defaultMessage: 'Drag to rotate · Scroll to zoom · Right-drag to pan',
    },
    simplified: {
        id: 'blueprints.simplified',
        defaultMessage:
            'Block layout preview. Mod-specific shapes and animations may look different in game. Counts include fluids and multi-block parts, not a crafting shopping list.',
    },
    large: {
        id: 'blueprints.large',
        defaultMessage:
            'This blueprint is too large for the 3D preview (over 200,000 blocks). Its block list is still available.',
    },
    renderFailed: {
        id: 'blueprints.render-failed',
        defaultMessage: '3D preview is unavailable. The block list is still available.',
    },
    truncated: {
        id: 'blueprints.truncated',
        defaultMessage: 'This directory is very large; some files are not shown.',
    },
})
