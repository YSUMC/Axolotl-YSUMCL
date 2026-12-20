<script setup lang="ts">
import { Button, NewModal, useVIntl } from '@modrinth/ui'
import { invoke, isTauri } from '@tauri-apps/api/core'
import { getCurrentWebview } from '@tauri-apps/api/webview'
import { open } from '@tauri-apps/plugin-dialog'
import { openPath } from '@tauri-apps/plugin-opener'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'

import { blueprintMessages as m } from '@/components/instance/blueprint-messages'
import BlueprintScene from '@/components/instance/BlueprintScene.vue'
import { type BlueprintEntry, browseBlueprintDirectory, listBlueprints } from '@/helpers/blueprints'
import type { GameInstance } from '@/helpers/types'
import {
    cancelSchematicPreview,
    closeSchematicPreview,
    openSchematicPreview,
    readSchematicChunk,
    type SchematicPreviewManifest,
} from '@/lab/schematic-preview/backend'
import { resourceBrowserOwnsDrop } from '@/store/resource-browser'

const props = defineProps<{ instance: GameInstance }>()
const { formatMessage: t } = useVIntl()
const files = ref<BlueprintEntry[]>([]),
    query = ref(''),
    selected = ref(''),
    error = ref(''),
    report = ref(''),
    loading = ref(false),
    busy = ref(false),
    truncated = ref(false)
const manifest = shallowRef<SchematicPreviewManifest>(),
    blocks = shallowRef<Array<[number, number, number, number]>>([])
const rename = ref<InstanceType<typeof NewModal>>(),
    remove = ref<InstanceType<typeof NewModal>>(),
    importModal = ref<InstanceType<typeof NewModal>>()
const newName = ref(''),
    pending = ref<string[]>([])
const visible = computed(() =>
    files.value.filter((file) =>
        file.path.toLocaleLowerCase().includes(query.value.toLocaleLowerCase()),
    ),
)
const selectedFile = computed(() => files.value.find((file) => file.path === selected.value))
let generation = 0,
    listGeneration = 0,
    requestId: string | undefined,
    disposed = false,
    unlisten: (() => void) | undefined
function clearPreview() {
    generation++
    if (requestId) void cancelSchematicPreview(requestId).catch(() => {})
    requestId = undefined
    if (manifest.value) void closeSchematicPreview(manifest.value.sessionId).catch(() => {})
    manifest.value = undefined
    blocks.value = []
    loading.value = false
}
async function refresh() {
    const epoch = ++listGeneration,
        id = props.instance.id
    try {
        const result = await listBlueprints(id)
        if (disposed || epoch !== listGeneration || id !== props.instance.id) return
        files.value = result.files
        truncated.value = result.truncated
        if (selected.value && !files.value.some((file) => file.path === selected.value)) {
            selected.value = ''
            clearPreview()
        }
    } catch (e) {
        if (!disposed && epoch === listGeneration) error.value = String(e)
    }
}
async function select(file: BlueprintEntry) {
    clearPreview()
    selected.value = file.path
    error.value = ''
    loading.value = true
    const epoch = generation,
        id = props.instance.id,
        request = crypto.randomUUID()
    requestId = request
    let opened: SchematicPreviewManifest | undefined
    try {
        opened = await openSchematicPreview(
            { kind: 'instance_file', instanceId: id, relativePath: file.path },
            request,
        )
        if (disposed || epoch !== generation) {
            await closeSchematicPreview(opened.sessionId)
            return
        }
        manifest.value = opened
        if (opened.blockCount > 200_000) return
        const positions: Array<[number, number, number, number]> = []
        for (const region of opened.regions)
            for (const chunk of region.chunks) {
                const data = await readSchematicChunk(opened.sessionId, region.id, chunk.position)
                if (disposed || epoch !== generation) return
                data.forEach((state, index) => {
                    if (!state) return
                    positions.push([
                        chunk.position[0] * 16 + (index % 16),
                        chunk.position[1] * 16 + Math.floor(index / 256),
                        chunk.position[2] * 16 + (Math.floor(index / 16) % 16),
                        state,
                    ])
                })
            }
        blocks.value = positions
    } catch (e) {
        if (!disposed && epoch === generation) {
            error.value = String(e)
            clearPreview()
        }
    } finally {
        if (epoch === generation) {
            loading.value = false
            requestId = undefined
        }
    }
}
async function folder() {
    try {
        const directory = await browseBlueprintDirectory(props.instance.id)
        await openPath(`${directory.root}/schematics`)
    } catch (e) {
        error.value = String(e)
    }
}
function stageImport(paths: string[]) {
    if (busy.value) return
    error.value = ''
    pending.value = paths.filter((path) => /\.nbt$/i.test(path)).slice(0, 256)
    if (!pending.value.length) {
        error.value = t(m.nbtOnly)
        return
    }
    importModal.value?.show()
}
async function pick() {
    try {
        const paths = await open({
            multiple: true,
            filters: [{ name: 'NBT', extensions: ['nbt'] }],
        })
        if (paths) stageImport(Array.isArray(paths) ? paths : [paths])
    } catch (e) {
        error.value = String(e)
    }
}
async function importFiles() {
    if (busy.value) return
    busy.value = true
    error.value = ''
    const id = props.instance.id
    try {
        const result = await invoke<{ copied: string[]; skipped: string[]; failed: string[] }>(
            'plugin:instance|instance_import_resource_files',
            { instanceId: id, relative: 'schematics', sources: pending.value },
        )
        if (disposed || id !== props.instance.id) return
        report.value = t(m.imported, {
            copied: result.copied.length,
            skipped: result.skipped.length,
            failed: result.failed.length,
        })
        importModal.value?.hide()
        pending.value = []
        await refresh()
    } catch (e) {
        if (!disposed && id === props.instance.id) error.value = String(e)
    } finally {
        busy.value = false
    }
}
function beginRename(event: MouseEvent) {
    if (!selectedFile.value) return
    newName.value = selectedFile.value.name
    rename.value?.show(event)
}
async function change(name: string | null) {
    if (busy.value || !selectedFile.value) return
    busy.value = true
    error.value = ''
    const id = props.instance.id,
        path = selected.value
    try {
        await invoke('plugin:instance|instance_change_blueprint', {
            instanceId: id,
            relative: path,
            newName: name,
        })
        if (disposed || id !== props.instance.id) return
        clearPreview()
        selected.value = ''
        rename.value?.hide()
        remove.value?.hide()
        await refresh()
    } catch (e) {
        if (!disposed && id === props.instance.id) error.value = String(e)
    } finally {
        busy.value = false
    }
}
watch(
    () => props.instance.id,
    () => {
        clearPreview()
        files.value = []
        selected.value = ''
        error.value = ''
        report.value = ''
        pending.value = []
        rename.value?.hide()
        remove.value?.hide()
        importModal.value?.hide()
        void refresh()
    },
    { immediate: true },
)
onMounted(async () => {
    resourceBrowserOwnsDrop.value = true
    window.addEventListener('focus', refresh)
    if (!isTauri()) return
    try {
        const stop = await getCurrentWebview().onDragDropEvent((event) => {
            if (event.payload.type === 'drop') stageImport(event.payload.paths)
        })
        if (disposed) stop()
        else unlisten = stop
    } catch (e) {
        if (!disposed) error.value = String(e)
    }
})
onBeforeUnmount(() => {
    disposed = true
    listGeneration++
    clearPreview()
    unlisten?.()
    window.removeEventListener('focus', refresh)
    resourceBrowserOwnsDrop.value = false
})
</script>

<template>
    <section class="flex min-w-0 flex-col gap-4 p-4" data-onboarding-id="instance-blueprints">
        <header class="flex flex-wrap items-center gap-3">
            <h2 class="m-0 mr-auto text-xl">{{ t(m.title) }}</h2>
            <Button :disabled="busy" @click="pick">{{ t(m.import) }}</Button
            ><Button @click="folder">{{ t(m.folder) }}</Button
            ><Button @click="refresh">{{ t(m.refresh) }}</Button>
        </header>
        <p v-if="error" role="alert" class="m-0 break-words text-red">{{ error }}</p>
        <p v-if="report" role="status" class="m-0 text-secondary">{{ report }}</p>
        <p v-if="truncated" class="m-0 text-orange">{{ t(m.truncated) }}</p>
        <div class="grid min-w-0 gap-4 lg:grid-cols-[minmax(13rem,18rem)_minmax(0,1fr)]">
            <aside class="flex min-w-0 flex-col gap-2 rounded-lg bg-surface-2 p-3">
                <input v-model="query" :aria-label="t(m.search)" :placeholder="t(m.search)" />
                <p v-if="!visible.length" class="text-secondary">{{ t(m.empty) }}</p>
                <div class="flex max-h-[36rem] flex-col gap-2 overflow-auto">
                    <button
                        v-for="file in visible"
                        :key="file.path"
                        type="button"
                        class="rounded-lg border border-solid p-3 text-left text-primary"
                        :class="
                            selected === file.path
                                ? 'border-brand bg-brand-highlight'
                                : 'border-divider bg-surface-3'
                        "
                        :aria-pressed="selected === file.path"
                        @click="select(file)"
                    >
                        <span class="block break-all font-semibold">{{ file.name }}</span
                        ><span class="mt-1 block break-all text-xs text-secondary"
                            >{{ file.path }} · {{ (file.bytes / 1024).toFixed(1) }} KiB</span
                        >
                    </button>
                </div>
            </aside>
            <div class="flex min-w-0 flex-col gap-4 rounded-lg bg-surface-2 p-4">
                <div v-if="selectedFile" class="flex flex-wrap items-center gap-2">
                    <strong class="mr-auto break-all">{{ selectedFile.name }}</strong
                    ><Button :disabled="busy" @click="beginRename">{{ t(m.rename) }}</Button
                    ><Button :disabled="busy" @click="remove?.show($event)">{{
                        t(m.remove)
                    }}</Button>
                </div>
                <p v-if="loading" role="status">{{ t(m.loading) }}</p>
                <p v-else-if="!manifest">{{ t(m.select) }}</p>
                <template v-if="manifest && !loading">
                    <div class="flex flex-wrap gap-3 text-sm">
                        <span>{{ manifest.size.join(' × ') }}</span
                        ><span>{{ t(m.count, { count: manifest.blockCount }) }}</span>
                    </div>
                    <p v-if="manifest.blockCount > 200_000" role="status">{{ t(m.large) }}</p>
                    <BlueprintScene
                        v-else
                        :key="manifest.sessionId"
                        :manifest="manifest"
                        :blocks="blocks"
                    />
                    <h3 class="m-0 text-base">{{ t(m.materials) }}</h3>
                    <div class="max-h-64 overflow-auto">
                        <div
                            v-for="material in manifest.materials"
                            :key="material.name"
                            class="flex justify-between gap-3 border-0 border-b border-solid border-divider py-2 text-sm"
                        >
                            <span class="break-all">{{ material.name }}</span
                            ><strong>{{ material.count }}</strong>
                        </div>
                    </div>
                </template>
            </div>
        </div>
        <NewModal ref="rename" :header="t(m.rename)"
            ><form class="flex flex-col gap-4" @submit.prevent="change(newName)">
                <input
                    v-model="newName"
                    required
                    pattern="[^/\\]+\.nbt"
                    :aria-label="t(m.rename)"
                />
                <p v-if="error" role="alert" class="text-red">{{ error }}</p>
                <Button :disabled="busy" @click="change(newName)">{{ t(m.save) }}</Button>
            </form></NewModal
        >
        <NewModal ref="remove" :header="t(m.remove)"
            ><p>{{ t(m.confirmRemove, { name: selectedFile?.name }) }}</p>
            <p v-if="error" role="alert" class="text-red">{{ error }}</p>
            <div class="flex gap-2">
                <Button :disabled="busy" @click="change(null)">{{ t(m.remove) }}</Button
                ><Button :disabled="busy" @click="remove?.hide()">{{ t(m.cancel) }}</Button>
            </div></NewModal
        >
        <NewModal ref="importModal" :header="t(m.import)"
            ><p>{{ t(m.confirmImport, { count: pending.length }) }}</p>
            <p v-if="error" role="alert" class="text-red">{{ error }}</p>
            <div class="flex gap-2">
                <Button :disabled="busy" @click="importFiles">{{ t(m.import) }}</Button
                ><Button :disabled="busy" @click="importModal?.hide()">{{ t(m.cancel) }}</Button>
            </div></NewModal
        >
    </section>
</template>
