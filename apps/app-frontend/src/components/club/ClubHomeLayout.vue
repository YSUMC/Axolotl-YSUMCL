<script setup lang="ts">
import { EyeIcon, EyeOffIcon } from '@modrinth/assets'
import { Button, NewModal, useVIntl } from '@modrinth/ui'
import { openUrl } from '@tauri-apps/plugin-opener'
import { computed, ref, watch } from 'vue'

import { isMutmc, launcherBrand } from '@/branding'
import { safeClubUrl } from '@/helpers/club-experience'
import {
    clampWidgetHeight,
    clampWidgetPosition,
    type ClubHome,
    type ClubWidget,
    type ClubWidgetKind,
    type ClubWidgetRect,
    layoutClubWidgets,
    normalizeClubHome,
    widgetPercentWidth,
} from '@/helpers/club-home'
import { ysumcAccount } from '@/helpers/ysumc-session'
import { clubMaps, navVisible } from '@/store/club-experience'

import ClubActivities from './ClubActivities.vue'
import ClubHomeWidget from './ClubHomeWidget.vue'
import { clubMessages as m } from './messages'

defineProps<{ plain?: boolean }>()
const { formatMessage: t } = useVIntl()
const editing = ref(false),
    error = ref(''),
    linkTitle = ref(''),
    linkUrl = ref('')
const linkModal = ref<InstanceType<typeof NewModal>>()
const canvas = ref<HTMLElement>()
const canvasWidth = ref(1000)
const heights = ref<Partial<Record<ClubWidgetKind, number>>>({})
const selectedId = ref<ClubWidgetKind>('welcome')
const preview = ref<{ id: ClubWidgetKind; rect: ClubWidgetRect } | null>(null)
let movingLayout:
    { key: string; positions: Map<ClubWidgetKind, ClubWidget['position']> } | undefined
watch(canvas, (element, _, cleanup) => {
    if (!element) return
    let measureFrame = 0
    const measure = () => {
        canvasWidth.value = Math.max(1, element.clientWidth)
    }
    const observer = new ResizeObserver(() => {
        cancelAnimationFrame(measureFrame)
        measureFrame = requestAnimationFrame(measure)
    })
    measure()
    observer.observe(element)
    cleanup(() => {
        observer.disconnect()
        cancelAnimationFrame(measureFrame)
    })
})
const state = ref<ClubHome>(normalizeClubHome(null, isMutmc))
const storageKey = computed(
    () => `${launcherBrand.id}:home-v1:${ysumcAccount.value?.account_id ?? 'guest'}`,
)
watch(
    storageKey,
    (key) => {
        try {
            state.value = normalizeClubHome(
                JSON.parse(localStorage.getItem(key) ?? 'null'),
                isMutmc,
            )
        } catch {
            state.value = normalizeClubHome(null, isMutmc)
        }
        selectedId.value = 'welcome'
        movingLayout = undefined
        preview.value = null
        heights.value = {}
        editing.value = false
        error.value = ''
        linkModal.value?.hide()
    },
    { immediate: true },
)
function save() {
    try {
        localStorage.setItem(storageKey.value, JSON.stringify(state.value))
        error.value = ''
    } catch {
        error.value = t(m.savedFailed)
    }
}
function allowed(widget: ClubWidget) {
    return (
        !(widget.id === 'account' && isMutmc) &&
        !(widget.id === 'maps' && !navVisible('maps')) &&
        !(widget.id === 'activities' && !navVisible('activities'))
    )
}
const visibleWidgets = computed(() =>
    state.value.widgets.filter((widget) => widget.visible && allowed(widget)),
)
const layout = computed(() =>
    layoutClubWidgets(visibleWidgets.value, canvasWidth.value, heights.value),
)
const selected = computed(
    () =>
        visibleWidgets.value.find((widget) => widget.id === selectedId.value) ??
        visibleWidgets.value[0],
)
watch(selected, (widget) => {
    if (widget) selectedId.value = widget.id
})
const canvasHeight = computed(
    () =>
        Math.max(
            editing.value ? 400 : 0,
            ...Object.values(layout.value).map((rect) => rect.y + rect.height),
            preview.value ? preview.value.rect.y + preview.value.rect.height : 0,
        ) + (editing.value ? 240 : 0),
)
function freezePositions(fromScreen = false) {
    const current = layout.value
    const bounds = canvas.value?.getBoundingClientRect()
    for (const widget of visibleWidgets.value) {
        const measured = fromScreen
            ? canvas.value
                  ?.querySelector<HTMLElement>(`[data-widget="${widget.id}"]`)
                  ?.getBoundingClientRect()
            : undefined
        const rect =
            measured && bounds
                ? { x: measured.left - bounds.left, y: measured.top - bounds.top }
                : current[widget.id]
        widget.position = clampWidgetPosition((rect.x / canvasWidth.value) * 100, rect.y)
    }
}
function beginMove() {
    movingLayout = {
        key: storageKey.value,
        positions: new Map(state.value.widgets.map((widget) => [widget.id, widget.position])),
    }
    freezePositions(true)
}
function endMove(committed: boolean) {
    if (!committed && movingLayout?.key === storageKey.value)
        for (const widget of state.value.widgets)
            widget.position = movingLayout.positions.get(widget.id) ?? null
    movingLayout = undefined
}
function layer(front: boolean) {
    if (!selected.value) return
    freezePositions()
    const widget = selected.value
    state.value.widgets = state.value.widgets.filter((item) => item.id !== widget.id)
    if (front) state.value.widgets.push(widget)
    else state.value.widgets.unshift(widget)
    save()
}
function reset() {
    state.value.widgets = normalizeClubHome(null, isMutmc).widgets
    save()
}
function arrange() {
    for (const widget of state.value.widgets) widget.position = null
    save()
}
function toggleWidget(widget: ClubWidget) {
    widget.visible = !widget.visible
    if (widget.visible) selectedId.value = widget.id
    save()
}
function updateWidget(
    widget: ClubWidget,
    size: Partial<Pick<ClubWidget, 'width' | 'height' | 'position'>>,
) {
    freezePositions()
    Object.assign(widget, size)
    const rect = layout.value[widget.id]
    if (rect) widget.position = clampWidgetPosition((rect.x / canvasWidth.value) * 100, rect.y)
    save()
}
function setDimension(dimension: 'width' | 'height', event: Event) {
    const input = event.target as HTMLInputElement
    const value = input.valueAsNumber
    if (!selected.value || !Number.isFinite(value)) return
    updateWidget(
        selected.value,
        dimension === 'width'
            ? {
                  width: widgetPercentWidth(
                      Math.max(
                          Math.min(160, canvasWidth.value),
                          Math.min(canvasWidth.value, value),
                      ),
                      canvasWidth.value,
                  ),
              }
            : { height: clampWidgetHeight(value) },
    )
    input.value = String(Math.round(layout.value[selected.value.id][dimension]))
}
function addLink() {
    const url = safeClubUrl(linkUrl.value)
    if (!url || !linkTitle.value.trim()) {
        error.value = t(m.invalidUrl)
        return
    }
    if (state.value.links.length >= 32) return
    state.value.links.push({
        id: crypto.randomUUID(),
        title: linkTitle.value.trim().slice(0, 60),
        url,
    })
    save()
    linkModal.value?.hide()
    linkTitle.value = ''
    linkUrl.value = ''
}
function removeLink(id: string) {
    state.value.links = state.value.links.filter((link) => link.id !== id)
    save()
}
</script>

<template>
    <div v-if="plain" class="flex min-w-0 flex-col gap-6"><slot name="catalog" /></div>
    <div v-else class="flex min-w-0 flex-col gap-4">
        <div
            class="flex flex-wrap items-center justify-end gap-2"
            data-onboarding-id="club-home-customize"
        >
            <Button v-if="editing" @click="arrange">{{ t(m.arrange) }}</Button>
            <Button v-if="editing" @click="reset">{{ t(m.reset) }}</Button>
            <Button @click="editing = !editing">{{ t(editing ? m.done : m.customize) }}</Button>
        </div>
        <p v-if="error" role="alert" class="m-0 text-red">{{ error }}</p>
        <div
            v-if="editing"
            class="flex flex-wrap gap-2 rounded-lg border border-solid border-surface-4 bg-surface-2 p-3"
        >
            <template v-for="widget in state.widgets" :key="widget.id">
                <Button
                    v-if="allowed(widget)"
                    :type="widget.visible ? 'highlight' : 'outlined'"
                    :color="widget.visible ? 'brand' : undefined"
                    :aria-pressed="widget.visible"
                    class="focus-visible:!outline focus-visible:!outline-2 focus-visible:!outline-offset-2 focus-visible:!outline-brand"
                    @click="toggleWidget(widget)"
                >
                    <component :is="widget.visible ? EyeIcon : EyeOffIcon" aria-hidden="true" />
                    {{ t(m[widget.id]) }}
                </Button>
            </template>
        </div>
        <p v-if="editing" class="m-0 text-sm text-secondary">{{ t(m.resizeHint) }}</p>
        <div
            v-if="editing && selected"
            class="flex min-h-16 flex-wrap items-end gap-2 rounded-lg border border-solid border-divider bg-surface-2 p-3"
        >
            <label class="flex flex-col gap-1 text-xs text-secondary"
                >{{ t(m.selectedWidget) }}
                <span class="relative">
                    <select
                        v-model="selectedId"
                        class="w-44 rounded !border-divider !bg-surface-3 !bg-none p-2 pr-6 text-sm !text-[var(--color-text-primary)]"
                    >
                        <option
                            v-for="widget in visibleWidgets"
                            :key="widget.id"
                            :value="widget.id"
                        >
                            {{ t(m[widget.id]) }}
                        </option>
                    </select>
                    <span
                        aria-hidden="true"
                        class="pointer-events-none absolute right-2 top-2 text-[var(--color-text-primary)]"
                        >▾</span
                    >
                </span>
            </label>
            <label class="flex flex-col gap-1 text-xs text-secondary"
                >{{ t(m.widthPixels) }}
                <input
                    type="number"
                    data-size-input="width"
                    class="w-24 !border-divider !bg-surface-3 !text-[var(--color-text-primary)]"
                    :min="Math.min(160, canvasWidth)"
                    :max="canvasWidth"
                    :value="Math.round(layout[selected.id].width)"
                    @change="setDimension('width', $event)"
                />
            </label>
            <label class="flex flex-col gap-1 text-xs text-secondary"
                >{{ t(m.heightPixels) }}
                <input
                    type="number"
                    data-size-input="height"
                    class="w-24 !border-divider !bg-surface-3 !text-[var(--color-text-primary)]"
                    min="120"
                    max="2000"
                    :placeholder="t(m.autoHeight)"
                    :value="selected.height ?? ''"
                    @change="setDimension('height', $event)"
                />
            </label>
            <Button size="sm" @click="updateWidget(selected, { width: 50 })">{{
                t(m.halfWidth)
            }}</Button>
            <Button size="sm" @click="updateWidget(selected, { width: 100 })">{{
                t(m.fullWidth)
            }}</Button>
            <Button
                size="sm"
                :disabled="selected.height === null"
                @click="updateWidget(selected, { height: null })"
                >{{ t(m.autoHeight) }}</Button
            >
            <Button size="sm" @click="layer(true)">{{ t(m.front) }}</Button>
            <Button size="sm" @click="layer(false)">{{ t(m.back) }}</Button>
        </div>
        <div
            ref="canvas"
            data-home-canvas
            class="relative mx-2 my-3 min-w-0"
            :class="{ 'club-home-canvas': editing }"
            :style="{ height: `${canvasHeight}px` }"
        >
            <ClubHomeWidget
                v-for="widget in visibleWidgets"
                :key="`${storageKey}:${widget.id}`"
                :widget="widget"
                :rect="layout[widget.id]"
                :canvas-width="canvasWidth"
                :editing="editing"
                :selected="selected?.id === widget.id"
                @select="selectedId = widget.id"
                @begin="beginMove"
                @end="endMove"
                @change="updateWidget(widget, $event)"
                @measure="heights[widget.id] = $event"
                @preview="preview = $event ? { id: widget.id, rect: $event } : null"
            >
                <ClubActivities v-if="widget.id === 'activities'" compact />
                <div v-else-if="widget.id === 'maps'" class="rounded-lg bg-surface-2 p-5">
                    <h2 class="m-0 mb-4 text-xl text-primary">{{ t(m.maps) }}</h2>
                    <div class="flex flex-wrap gap-3">
                        <RouterLink
                            v-for="map in clubMaps"
                            :key="map.id"
                            :to="{ path: '/cloud-map', query: { map: map.id } }"
                            class="rounded bg-surface-3 p-3 text-primary"
                            >{{ map.title || t(m.maps) }}</RouterLink
                        >
                    </div>
                    <p v-if="!clubMaps.length" class="text-secondary">{{ t(m.mapEmpty) }}</p>
                </div>
                <div v-else-if="widget.id === 'links'" class="rounded-lg bg-surface-2 p-5">
                    <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
                        <h2 class="m-0 text-xl text-primary">{{ t(m.links) }}</h2>
                        <Button
                            :disabled="state.links.length >= 32"
                            @click="linkModal?.show($event)"
                            >＋ {{ t(m.addLink) }}</Button
                        >
                    </div>
                    <div class="flex flex-wrap gap-3">
                        <div
                            v-for="link in state.links"
                            :key="link.id"
                            class="flex max-w-full items-center gap-1 rounded bg-surface-3 p-2"
                        >
                            <Button :title="link.url" @click="openUrl(link.url)"
                                ><span class="truncate">{{ link.title }}</span></Button
                            >
                            <Button
                                v-if="editing"
                                :aria-label="t(m.remove)"
                                @click="removeLink(link.id)"
                                >×</Button
                            >
                        </div>
                    </div>
                </div>
                <slot v-else :name="widget.id" />
            </ClubHomeWidget>
        </div>
        <NewModal ref="linkModal" :header="t(m.addLink)" width="min(30rem, 90vw)">
            <form class="flex flex-col gap-4" @submit.prevent="addLink">
                <label class="flex flex-col gap-2"
                    >{{ t(m.title) }}<input v-model="linkTitle" maxlength="60" required
                /></label>
                <label class="flex flex-col gap-2"
                    >{{ t(m.url)
                    }}<input
                        v-model="linkUrl"
                        type="url"
                        placeholder="https://"
                        maxlength="2048"
                        required
                /></label>
                <p v-if="error" role="alert" class="text-red">{{ error }}</p>
                <Button @click="addLink">{{ t(m.save) }}</Button>
            </form>
        </NewModal>
    </div>
</template>

<style scoped>
/* A dot grid provides positioning feedback without changing widget coordinates. */
.club-home-canvas {
    background-image: radial-gradient(circle, var(--color-divider) 1px, transparent 1px);
    background-size: 16px 16px;
}
</style>
