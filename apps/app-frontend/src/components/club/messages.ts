import { defineMessages } from '@modrinth/ui'

export const clubMessages = defineMessages({
    customize: { id: 'club.home.customize', defaultMessage: 'Customize home' },
    done: { id: 'club.home.done', defaultMessage: 'Done' },
    reset: { id: 'club.home.reset', defaultMessage: 'Restore layout' },
    welcome: { id: 'club.home.welcome', defaultMessage: 'Welcome' },
    account: { id: 'club.home.account', defaultMessage: 'Account' },
    catalog: { id: 'club.home.catalog', defaultMessage: 'Servers and modpacks' },
    activities: { id: 'club.activities.title', defaultMessage: 'Club activities' },
    maps: { id: 'club.maps.title', defaultMessage: 'Online maps' },
    web: { id: 'club.web.title', defaultMessage: 'Web page' },
    links: { id: 'club.home.links', defaultMessage: 'My links' },
    addLink: { id: 'club.home.add-link', defaultMessage: 'Add link' },
    title: { id: 'club.field.title', defaultMessage: 'Name' },
    url: { id: 'club.field.url', defaultMessage: 'HTTPS address' },
    invalidUrl: {
        id: 'club.field.invalid-url',
        defaultMessage: 'Enter a name and a valid HTTPS address.',
    },
    save: { id: 'club.action.save', defaultMessage: 'Save' },
    cancel: { id: 'club.action.cancel', defaultMessage: 'Cancel' },
    remove: { id: 'club.action.remove', defaultMessage: 'Remove' },
    moveBefore: { id: 'club.home.move-before', defaultMessage: 'Move earlier' },
    moveAfter: { id: 'club.home.move-after', defaultMessage: 'Move later' },
    drag: { id: 'club.home.drag', defaultMessage: 'Drag to move' },
    fullWidth: { id: 'club.home.full-width', defaultMessage: 'Full width' },
    halfWidth: { id: 'club.home.half-width', defaultMessage: 'Half width' },
    autoHeight: { id: 'club.home.auto-height', defaultMessage: 'Auto height' },
    arrange: { id: 'club.home.arrange', defaultMessage: 'Auto arrange' },
    front: { id: 'club.home.front', defaultMessage: 'Bring to front' },
    back: { id: 'club.home.back', defaultMessage: 'Send to back' },
    selectedWidget: { id: 'club.home.selected-widget', defaultMessage: 'Selected section' },
    widthPixels: { id: 'club.home.width-pixels', defaultMessage: 'Width (px)' },
    heightPixels: { id: 'club.home.height-pixels', defaultMessage: 'Height (px)' },
    resizeWidth: {
        id: 'club.home.resize-width',
        defaultMessage: 'Resize width (drag or use arrow keys)',
    },
    resizeHeight: {
        id: 'club.home.resize-height',
        defaultMessage: 'Resize height (drag or use arrow keys)',
    },
    resizeBoth: {
        id: 'club.home.resize-both',
        defaultMessage: 'Resize width and height (drag or use arrow keys)',
    },
    resizeHint: {
        id: 'club.home.resize-hint',
        defaultMessage:
            'Drag a title to move a section. Resize its edges or enter a size; the contents shrink to fit. Release to save; Esc cancels. Auto arrange tidies the layout.',
    },
    savedFailed: {
        id: 'club.home.save-failed',
        defaultMessage: 'Could not save these changes. Free up local storage and try again.',
    },
    refresh: { id: 'club.action.refresh', defaultMessage: 'Refresh' },
    browser: { id: 'club.action.browser', defaultMessage: 'Open in browser' },
    embedHint: {
        id: 'club.embed.hint',
        defaultMessage: 'If this website does not allow embedding, open it in your browser.',
    },
    mapEmpty: { id: 'club.maps.empty', defaultMessage: 'No maps are currently published.' },
    pageUnavailable: {
        id: 'club.embed.unavailable',
        defaultMessage: 'This page is no longer available.',
    },
    refreshFailed: {
        id: 'club.refresh-failed',
        defaultMessage: 'Could not refresh. Please try again.',
    },
    details: { id: 'club.action.details', defaultMessage: 'View details' },
    announcements: { id: 'club.activities.announcements', defaultMessage: 'Announcements' },
    all: { id: 'club.activities.all', defaultMessage: 'All' },
    event: { id: 'club.activities.event', defaultMessage: 'Activity' },
    checkin: { id: 'club.activities.checkin', defaultMessage: 'In-person check-in' },
    announcement: { id: 'club.activities.announcement', defaultMessage: 'Announcement' },
    upcoming: { id: 'club.activities.upcoming', defaultMessage: 'Upcoming' },
    ongoing: { id: 'club.activities.ongoing', defaultMessage: 'In progress' },
    past: { id: 'club.activities.past', defaultMessage: 'Ended' },
    notice: { id: 'club.activities.notice', defaultMessage: 'Notice' },
    activitiesEmpty: {
        id: 'club.activities.empty',
        defaultMessage: 'No activities have been published yet.',
    },
    loading: { id: 'club.loading', defaultMessage: 'Loading…' },
    directory: { id: 'club.paths.directory', defaultMessage: 'Directory' },
    addShortcut: { id: 'club.paths.add', defaultMessage: 'Add directory shortcut' },
    editShortcut: { id: 'club.paths.edit', defaultMessage: 'Edit directory shortcut' },
    browseAll: { id: 'club.paths.all', defaultMessage: 'Browse game directory' },
    relativePath: {
        id: 'club.paths.relative',
        defaultMessage: 'Path relative to the game directory',
    },
    pathExample: {
        id: 'club.paths.example',
        defaultMessage: 'e.g. schematics or saves/My World/schematics',
    },
    chooseDirectory: { id: 'club.paths.choose', defaultMessage: 'Choose directory' },
    invalidPath: {
        id: 'club.paths.invalid',
        defaultMessage:
            'Choose a directory inside this game folder, or enter a relative path without ..',
    },
    readOnly: { id: 'club.paths.readonly', defaultMessage: 'Read-only browser' },
    parent: { id: 'club.paths.parent', defaultMessage: 'Parent directory' },
    emptyDirectory: {
        id: 'club.paths.empty',
        defaultMessage: 'This directory is empty or has not been created yet.',
    },
    importFiles: { id: 'club.paths.import', defaultMessage: 'Import files' },
    importHint: {
        id: 'club.paths.import-hint',
        defaultMessage:
            'Drop files here to copy them to this directory. Existing files are skipped.',
    },
    importConfirm: { id: 'club.paths.confirm', defaultMessage: 'Copy {count} files to {path}?' },
    importResult: {
        id: 'club.paths.result',
        defaultMessage: 'Copied {copied}; skipped {skipped}; failed {failed}.',
    },
    fileSize: { id: 'club.paths.size', defaultMessage: 'Size' },
    search: { id: 'club.paths.search', defaultMessage: 'Find a file or directory' },
    unavailableFile: {
        id: 'club.paths.unavailable',
        defaultMessage: 'This file cannot be opened here.',
    },
    reveal: { id: 'club.paths.reveal', defaultMessage: 'Show in file manager' },
    openShortcut: { id: 'club.paths.open', defaultMessage: 'Open directory shortcut' },
    tooManyFiles: {
        id: 'club.paths.too-many',
        defaultMessage: 'Import up to 256 files at a time.',
    },
    truncated: {
        id: 'club.paths.truncated',
        defaultMessage:
            'This directory has more than 10,000 entries. Use your file manager to view all files.',
    },
})
