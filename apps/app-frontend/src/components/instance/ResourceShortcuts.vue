<script setup lang="ts">
import { Button, NewModal, useVIntl } from '@modrinth/ui'
import { invoke } from '@tauri-apps/api/core'
import { getCurrentWebview } from '@tauri-apps/api/webview'
import { open } from '@tauri-apps/plugin-dialog'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'

import { launcherBrand } from '@/branding'
import { clubMessages as m } from '@/components/club/messages'
import {
    normalizeResourcePath,
    normalizeResourceShortcuts,
    relativeResourcePath,
    type ResourceShortcut,
} from '@/helpers/resource-shortcuts'
import { highlightInFolder } from '@/helpers/utils'
import { resourceBrowserOwnsDrop } from '@/store/resource-browser'

type Entry = { name: string; path: string; directory: boolean; blocked: boolean; bytes: number }
type Directory = {
    root: string
    path: string
    exists: boolean
    truncated: boolean
    entries: Entry[]
}
type ImportResult = { copied: string[]; skipped: string[]; failed: string[] }
const props = defineProps<{ instanceId: string; official?: boolean }>()
const { formatMessage: t } = useVIntl()
const shortcuts = ref<ResourceShortcut[]>([])
const storageKey = computed(() => `${launcherBrand.id}:resource-shortcuts-v1:${props.instanceId}`)
const editor = ref<InstanceType<typeof NewModal>>(),
    browser = ref<InstanceType<typeof NewModal>>(),
    confirm = ref<InstanceType<typeof NewModal>>()
const title = ref(''),
    pathInput = ref(''),
    editingId = ref(''),
    error = ref(''),
    query = ref(''),
    preview = ref(''),
    previewName = ref('')
const current = ref(''),
    directory = ref<Directory | null>(null),
    loading = ref(false),
    active = ref(false),
    readOnly = ref(false),
    importing = ref(false)
const pendingFiles = ref<string[]>([]),
    importTarget = ref(''),
    report = ref<ImportResult | null>(null)
let request = 0,
    unlisten: (() => void) | undefined,
    disposed = false
watch(
    storageKey,
    (key) => {
        try {
            shortcuts.value = normalizeResourceShortcuts(
                JSON.parse(localStorage.getItem(key) ?? 'null'),
            )
        } catch {
            shortcuts.value = []
        }
        closeBrowser()
        browser.value?.hide()
        editor.value?.hide()
        confirm.value?.hide()
    },
    { immediate: true },
)
const entries = computed(
    () =>
        directory.value?.entries.filter((entry) =>
            entry.name.toLocaleLowerCase().includes(query.value.toLocaleLowerCase()),
        ) ?? [],
)
const mayImport = computed(
    () =>
        !readOnly.value &&
        !(props.official && current.value.split('/')[0]?.toLowerCase() === 'mods'),
)
function save() {
    try {
        localStorage.setItem(storageKey.value, JSON.stringify(shortcuts.value))
        return true
    } catch {
        error.value = t(m.savedFailed)
        return false
    }
}
function add() {
    editingId.value = ''
    title.value = ''
    pathInput.value = ''
    error.value = ''
    editor.value?.show()
}
function edit(shortcut: ResourceShortcut) {
    editingId.value = shortcut.id
    title.value = shortcut.title
    pathInput.value = shortcut.path || '.'
    editor.value?.show()
}
function saveShortcut() {
    const path = normalizeResourcePath(pathInput.value.trim())
    if (path === null || !title.value.trim()) {
        error.value = t(m.invalidPath)
        return
    }
    const item = {
        id: editingId.value || crypto.randomUUID(),
        title: title.value.trim().slice(0, 60),
        path,
    }
    shortcuts.value = editingId.value
        ? shortcuts.value.map((row) => (row.id === item.id ? item : row))
        : [...shortcuts.value, item].slice(0, 32)
    if (save()) editor.value?.hide()
}
function remove(id: string) {
    shortcuts.value = shortcuts.value.filter((row) => row.id !== id)
    save()
}
function removeEditingShortcut() {
    remove(editingId.value)
    editor.value?.hide()
}
async function chooseDirectory() {
    try {
        const root = await invoke<Directory>('plugin:instance|instance_browse_resources', {
            instanceId: props.instanceId,
            relative: '',
        })
        const selected = await open({ directory: true, multiple: false, defaultPath: root.root })
        if (!selected || typeof selected !== 'string') return
        const path = relativeResourcePath(root.root, selected)
        if (path === null) {
            error.value = t(m.invalidPath)
            return
        }
        pathInput.value = path || '.'
    } catch (reason) {
        error.value = String(reason)
    }
}
async function refresh(path = current.value) {
    const normalized = normalizeResourcePath(path)
    if (normalized === null) {
        error.value = t(m.invalidPath)
        return
    }
    const generation = ++request,
        instanceId = props.instanceId
    current.value = normalized
    loading.value = true
    error.value = ''
    preview.value = ''
    previewName.value = ''
    query.value = ''
    directory.value = null
    try {
        const result = await invoke<Directory>('plugin:instance|instance_browse_resources', {
            instanceId,
            relative: normalized,
        })
        if (request === generation && !disposed && active.value) directory.value = result
    } catch (reason) {
        if (request === generation) error.value = String(reason)
    } finally {
        if (request === generation) loading.value = false
    }
}
function browse(path: string, readonlyMode = false) {
    readOnly.value = readonlyMode
    report.value = null
    active.value = true
    resourceBrowserOwnsDrop.value = true
    browser.value?.show()
    void refresh(path)
}
function closeBrowser() {
    request++
    active.value = false
    resourceBrowserOwnsDrop.value = false
    directory.value = null
    pendingFiles.value = []
}
async function inspect(entry: Entry) {
    if (entry.blocked) return
    if (entry.directory) {
        await refresh(entry.path)
        return
    }
    const generation = ++request
    try {
        const text = await invoke<string>('plugin:instance|instance_read_resource_text', {
            instanceId: props.instanceId,
            relative: entry.path,
        })
        if (request === generation && active.value) {
            preview.value = text
            previewName.value = entry.name
            error.value = ''
        }
    } catch {
        if (request === generation) {
            preview.value = ''
            previewName.value = ''
            error.value = t(m.unavailableFile)
        }
    }
}
async function reveal(entry: Entry) {
    if (!directory.value || entry.blocked) return
    await highlightInFolder(`${directory.value.root}/${entry.path}`)
}
function prepareImport(paths: string[]) {
    if (
        !active.value ||
        !mayImport.value ||
        loading.value ||
        importing.value ||
        pendingFiles.value.length ||
        !paths.length
    )
        return
    if (paths.length > 256) {
        error.value = t(m.tooManyFiles)
        return
    }
    pendingFiles.value = [...paths]
    importTarget.value = current.value
    confirm.value?.show()
}
async function pickFiles() {
    const files = await open({ multiple: true, directory: false })
    if (files) prepareImport(Array.isArray(files) ? files : [files])
}
function cancelImport() {
    if (importing.value) return
    pendingFiles.value = []
    confirm.value?.hide()
}
async function importFiles() {
    if (!pendingFiles.value.length || importing.value) return
    importing.value = true
    error.value = ''
    try {
        report.value = await invoke<ImportResult>(
            'plugin:instance|instance_import_resource_files',
            {
                instanceId: props.instanceId,
                relative: importTarget.value,
                sources: [...pendingFiles.value],
            },
        )
        pendingFiles.value = []
        confirm.value?.hide()
        await refresh(importTarget.value)
    } catch (reason) {
        error.value = String(reason)
        pendingFiles.value = []
        confirm.value?.hide()
    } finally {
        importing.value = false
    }
}
onMounted(async () => {
    try {
        const stop = await getCurrentWebview().onDragDropEvent((event) => {
            if (event.payload.type === 'drop') prepareImport(event.payload.paths)
        })
        if (disposed) stop()
        else unlisten = stop
    } catch {
        /* Browser previews have no native file drop bridge. */
    }
})
onUnmounted(() => {
    disposed = true
    closeBrowser()
    unlisten?.()
})
</script>

<template>
    <div class="flex flex-wrap items-center gap-1.5" data-onboarding-id="resource-shortcuts">
        <div
            v-for="shortcut in shortcuts"
            :key="shortcut.id"
            class="flex items-center gap-1 rounded-full bg-surface-4"
        >
            <button
                class="cursor-pointer rounded-full px-3 py-1.5 font-semibold text-primary"
                :title="shortcut.path || '/'"
                @click="browse(shortcut.path)"
            >
                {{ shortcut.title }}
            </button>
            <button
                class="cursor-pointer rounded-full px-2 py-1 text-primary"
                :aria-label="t(m.editShortcut)"
                @click="edit(shortcut)"
            >
                ⋯
            </button>
        </div>
        <Button
            :disabled="shortcuts.length >= 32"
            :aria-label="t(m.addShortcut)"
            :title="t(m.addShortcut)"
            @click="add"
            >＋</Button
        >
        <Button @click="browse('', true)">{{ t(m.browseAll) }}</Button>
        <NewModal
            ref="editor"
            :header="t(editingId ? m.editShortcut : m.addShortcut)"
            width="min(36rem, 90vw)"
        >
            <form class="flex flex-col gap-4" @submit.prevent="saveShortcut">
                <label class="flex flex-col gap-2"
                    >{{ t(m.title) }}<input v-model="title" required maxlength="60"
                /></label>
                <label class="flex flex-col gap-2"
                    >{{ t(m.relativePath)
                    }}<input v-model="pathInput" maxlength="4096" :placeholder="t(m.pathExample)"
                /></label>
                <Button @click="chooseDirectory">{{ t(m.chooseDirectory) }}</Button>
                <p v-if="error" role="alert" class="text-red">{{ error }}</p>
                <div class="flex justify-between gap-2">
                    <Button v-if="editingId" @click="removeEditingShortcut">{{
                        t(m.remove)
                    }}</Button
                    ><Button @click="saveShortcut">{{ t(m.save) }}</Button>
                </div>
            </form>
        </NewModal>
        <NewModal
            ref="browser"
            :header="t(m.directory)"
            width="min(64rem, 92vw)"
            :disable-close="importing"
            :on-hide="closeBrowser"
            scrollable
        >
            <div class="flex flex-col gap-4">
                <p class="m-0 break-all text-xs text-secondary">{{ directory?.root }}</p>
                <div class="flex flex-wrap items-center gap-2">
                    <Button
                        :disabled="!current || importing"
                        @click="refresh(current.split('/').slice(0, -1).join('/'))"
                        >↑ {{ t(m.parent) }}</Button
                    >
                    <form class="flex min-w-0 flex-1" @submit.prevent="refresh(current)">
                        <input
                            v-model="current"
                            :aria-label="t(m.relativePath)"
                            class="w-full font-mono"
                            :disabled="importing"
                        />
                    </form>
                    <Button :disabled="importing || loading" @click="refresh()">{{
                        t(m.refresh)
                    }}</Button>
                </div>
                <input v-model="query" :placeholder="t(m.search)" :aria-label="t(m.search)" />
                <p v-if="readOnly" class="m-0 text-sm text-secondary">{{ t(m.readOnly) }}</p>
                <div
                    v-if="mayImport"
                    class="flex flex-wrap items-center gap-3 rounded-lg border border-dashed border-divider p-4"
                >
                    <span class="flex-1 text-sm">{{ t(m.importHint) }}</span
                    ><Button :disabled="importing || loading" @click="pickFiles">{{
                        t(m.importFiles)
                    }}</Button>
                </div>
                <p v-if="error" role="alert" class="m-0 text-red">{{ error }}</p>
                <p v-if="report" role="status" class="m-0">
                    {{
                        t(m.importResult, {
                            copied: report.copied.length,
                            skipped: report.skipped.length,
                            failed: report.failed.length,
                        })
                    }}<span v-if="report.failed.length" class="break-all">
                        {{ report.failed.join(', ') }}</span
                    >
                </p>
                <p v-if="loading" role="status">{{ t(m.loading) }}</p>
                <p v-else-if="!entries.length" class="text-secondary">{{ t(m.emptyDirectory) }}</p>
                <p v-if="directory?.truncated" role="status" class="text-secondary">
                    {{ t(m.truncated) }}
                </p>
                <div
                    v-for="entry in entries"
                    :key="entry.path"
                    class="flex min-w-0 items-center gap-3 border-0 border-b border-solid border-divider py-2"
                >
                    <button
                        :disabled="entry.blocked || importing"
                        class="min-w-0 flex-1 cursor-pointer break-all bg-transparent text-left text-primary disabled:opacity-50"
                        @click="inspect(entry)"
                    >
                        {{ entry.directory ? '📁' : '📄' }} {{ entry.name }}
                    </button>
                    <span v-if="!entry.directory" class="shrink-0 text-xs text-secondary"
                        >{{ entry.bytes.toLocaleString() }} B</span
                    >
                    <Button
                        :disabled="entry.blocked"
                        :aria-label="t(m.reveal)"
                        @click="reveal(entry)"
                        >↗</Button
                    >
                </div>
                <section v-if="previewName" class="rounded bg-surface-3 p-4">
                    <h3 class="m-0 mb-3 break-all text-primary">{{ previewName }}</h3>
                    <pre class="m-0 max-h-80 overflow-auto whitespace-pre-wrap break-all text-sm">{{
                        preview
                    }}</pre>
                </section>
            </div>
        </NewModal>
        <NewModal
            ref="confirm"
            :header="t(m.importFiles)"
            :disable-close="importing"
            :on-hide="
                () => {
                    pendingFiles = []
                }
            "
            width="min(36rem, 90vw)"
        >
            <p class="break-all">
                {{ t(m.importConfirm, { count: pendingFiles.length, path: importTarget || '/' }) }}
            </p>
            <div class="flex justify-end gap-2">
                <Button :disabled="importing" @click="cancelImport">{{ t(m.cancel) }}</Button
                ><Button :disabled="importing" @click="importFiles">{{ t(m.importFiles) }}</Button>
            </div>
        </NewModal>
    </div>
</template>
