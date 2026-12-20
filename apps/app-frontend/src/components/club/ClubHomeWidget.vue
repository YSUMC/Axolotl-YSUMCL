<script setup lang="ts">
import { useVIntl } from '@modrinth/ui'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import {
    clampWidgetHeight,
    clampWidgetPosition,
    type ClubWidget,
    type ClubWidgetRect,
    widgetPercentWidth,
    widgetPixelWidth,
} from '@/helpers/club-home'

import { clubMessages as m } from './messages'

const props = defineProps<{
    widget: ClubWidget
    rect: ClubWidgetRect
    canvasWidth: number
    editing: boolean
    selected: boolean
}>()
type Change = Pick<ClubWidget, 'width' | 'height' | 'position'>
const emit = defineEmits<{
    change: [size: Change]
    select: []
    measure: [height: number]
    preview: [rect: ClubWidgetRect | null]
    begin: []
    end: [committed: boolean]
}>()
const { formatMessage: t } = useVIntl()
const frame = ref<HTMLElement>(),
    content = ref<HTMLElement>(),
    surface = ref<HTMLElement>()
const draft = ref<Change | null>(null)
const size = computed(() => draft.value ?? props.widget)
const displayRect = computed(() => {
    if (!draft.value?.position) return props.rect
    const width = widgetPixelWidth(draft.value.width, props.canvasWidth)
    return {
        x: Math.min(props.canvasWidth - width, (draft.value.position.x / 100) * props.canvasWidth),
        y: draft.value.position.y,
        width,
        height: draft.value.height ?? props.rect.height,
    }
})
type Handle =
    'move' | 'width' | 'height' | 'both' | 'left' | 'top' | 'top-left' | 'top-right' | 'bottom-left'
let gesture:
    | {
          pointer: number
          target: HTMLElement
          handle: Handle
          clientX: number
          clientY: number
          rect: ClubWidgetRect
          parentTop: number
          changed: boolean
          scroll: Element
          last: PointerEvent
      }
    | undefined
let observer: ResizeObserver | undefined,
    mutations: MutationObserver | undefined,
    scrollFrame = 0,
    measureFrame = 0
const handles: {
    axis: Handle
    label: typeof m.resizeBoth
    style: string
    vertical?: boolean
    corner?: boolean
}[] = [
    {
        axis: 'width',
        label: m.resizeWidth,
        style: '-right-1 top-1/2 h-[calc(100%-3rem)] min-h-3 w-3 -translate-y-1/2 cursor-ew-resize',
        vertical: true,
    },
    {
        axis: 'left',
        label: m.resizeWidth,
        style: '-left-1 top-1/2 h-[calc(100%-3rem)] min-h-3 w-3 -translate-y-1/2 cursor-ew-resize',
        vertical: true,
    },
    {
        axis: 'height',
        label: m.resizeHeight,
        style: '-bottom-1 left-6 right-6 h-3 cursor-ns-resize',
    },
    { axis: 'top', label: m.resizeHeight, style: '-top-1 left-6 right-6 h-3 cursor-ns-resize' },
    {
        axis: 'both',
        label: m.resizeBoth,
        style: '-bottom-2 -right-2 h-6 w-6 cursor-nwse-resize',
        corner: true,
    },
    {
        axis: 'top-left',
        label: m.resizeBoth,
        style: '-top-2 -left-2 h-6 w-6 cursor-nwse-resize',
        corner: true,
    },
    {
        axis: 'top-right',
        label: m.resizeBoth,
        style: '-top-2 -right-2 h-6 w-6 cursor-nesw-resize',
        corner: true,
    },
    {
        axis: 'bottom-left',
        label: m.resizeBoth,
        style: '-bottom-2 -left-2 h-6 w-6 cursor-nesw-resize',
        corner: true,
    },
]
function measure() {
    const element = surface.value
    if (!element || !content.value) return
    const width = displayRect.value.width
    if (width <= 0) return

    // Measure at a readable layout width, without the previous fit affecting the result.
    // A single live surface keeps buttons, forms and skin canvases interactive.
    element.style.zoom = '1'
    element.style.minHeight = '0px'
    element.style.width = `${Math.max(width, props.widget.id === 'catalog' ? 720 : 480)}px`
    let scale = Math.min(1, width / Math.max(1, element.scrollWidth))
    if (size.value.height !== null)
        scale = Math.min(scale, size.value.height / Math.max(1, element.scrollHeight))

    // Give the fitted surface the whole frame. Recheck wrapping and intrinsic media sizes
    // at that width before stretching the card background to the requested height.
    for (let pass = 0; pass < 4; pass++) {
        element.style.width = `${width / scale}px`
        const fit = Math.min(
            scale,
            width / Math.max(1, element.scrollWidth),
            size.value.height === null ? 1 : size.value.height / Math.max(1, element.scrollHeight),
        )
        if (fit >= scale - 0.0001) break
        scale = fit
    }
    element.style.width = `${width / scale}px`
    element.style.minHeight = size.value.height === null ? '0px' : `${size.value.height / scale}px`
    element.style.zoom = String(scale)
    if (!draft.value) emit('measure', Math.ceil(content.value.getBoundingClientRect().height))
}
onMounted(() => {
    observer = new ResizeObserver(scheduleMeasure)
    mutations = new MutationObserver(scheduleMeasure)
    if (surface.value) {
        observer.observe(surface.value)
        mutations.observe(surface.value, { childList: true, characterData: true, subtree: true })
    }
    scheduleMeasure()
})
watch(() => [displayRect.value.width, size.value.height], scheduleMeasure, { flush: 'post' })
function scheduleMeasure() {
    cancelAnimationFrame(measureFrame)
    measureFrame = requestAnimationFrame(measure)
}
function finish(commit = false) {
    const previous = gesture
    gesture = undefined
    if (commit && draft.value) emit('change', draft.value)
    if (previous) emit('end', commit)
    draft.value = null
    cancelAnimationFrame(scrollFrame)
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
    window.removeEventListener('pointercancel', cancel)
    window.removeEventListener('keydown', escape)
    window.removeEventListener('blur', cancel)
    window.removeEventListener('resize', cancel)
    window.removeEventListener('scroll', scrolled, true)
    if (previous?.target.hasPointerCapture(previous.pointer))
        previous.target.releasePointerCapture(previous.pointer)
    emit('preview', null)
    scheduleMeasure()
}
function cancel() {
    finish()
}
function escape(event: KeyboardEvent) {
    if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        cancel()
    }
}
function scrolled() {
    if (gesture) move(gesture.last)
}
function autoScroll() {
    if (!gesture) return
    const target = gesture.scroll
    const bounds = target.getBoundingClientRect()
    const top = Math.max(0, bounds.top),
        bottom = Math.min(window.innerHeight, bounds.bottom)
    const y = gesture.last.clientY
    const delta = !gesture.changed ? 0 : y < top + 40 ? -16 : y > bottom - 40 ? 16 : 0
    if (delta) {
        target.scrollTop += delta
        scrolled()
    }
    scrollFrame = requestAnimationFrame(autoScroll)
}
function start(event: PointerEvent, handle: Handle) {
    if (!props.editing || event.button !== 0 || !event.isPrimary || gesture) return
    const parent = frame.value?.parentElement
    if (!parent || !props.canvasWidth) return
    const bounds = frame.value!.getBoundingClientRect()
    const parentBounds = parent.getBoundingClientRect()
    event.preventDefault()
    emit('begin')
    emit('select')
    let scroll: Element | null = parent.parentElement
    while (scroll && !/(auto|scroll)/.test(getComputedStyle(scroll).overflowY))
        scroll = scroll.parentElement
    const target = event.currentTarget as HTMLElement
    gesture = {
        pointer: event.pointerId,
        target,
        handle,
        clientX: event.clientX,
        clientY: event.clientY,
        rect: {
            x: bounds.left - parentBounds.left,
            y: bounds.top - parentBounds.top,
            width: bounds.width,
            height: content.value?.getBoundingClientRect().height ?? props.rect.height,
        },
        parentTop: parentBounds.top,
        changed: false,
        scroll: scroll ?? document.scrollingElement ?? document.documentElement,
        last: event,
    }
    draft.value = {
        width: props.widget.width,
        height: props.widget.height,
        position: clampWidgetPosition((gesture.rect.x / props.canvasWidth) * 100, gesture.rect.y),
    }
    try {
        target.setPointerCapture(event.pointerId)
    } catch {
        /* A released pointer is tracked by the window listeners. */
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    window.addEventListener('keydown', escape)
    window.addEventListener('blur', cancel)
    window.addEventListener('resize', cancel)
    window.addEventListener('scroll', scrolled, true)
    scrollFrame = requestAnimationFrame(autoScroll)
}
function move(event: PointerEvent) {
    if (!gesture || !draft.value || event.pointerId !== gesture.pointer) return
    const g = gesture
    g.last = event
    const dx = event.clientX - g.clientX
    const dy =
        event.clientY -
        g.clientY +
        g.parentTop -
        (frame.value?.parentElement?.getBoundingClientRect().top ?? g.parentTop)
    const horizontal = !['height', 'top'].includes(g.handle)
    const vertical = !['width', 'left'].includes(g.handle)
    if (!g.changed && !(horizontal && Math.abs(dx) >= 2) && !(vertical && Math.abs(dy) >= 2)) return
    g.changed = true
    let { x, y, width, height } = g.rect
    const minWidth = Math.min(160, props.canvasWidth)
    if (g.handle === 'move') {
        x = Math.max(0, Math.min(props.canvasWidth - width, x + dx))
        y = clampWidgetPosition(0, y + dy).y
    } else {
        if (['width', 'both', 'top-right'].includes(g.handle))
            width = Math.max(minWidth, Math.min(props.canvasWidth - x, width + dx))
        if (['left', 'top-left', 'bottom-left'].includes(g.handle)) {
            const right = x + width
            x = Math.max(0, Math.min(right - minWidth, x + dx))
            width = right - x
        }
        if (['height', 'both', 'bottom-left'].includes(g.handle))
            height = clampWidgetHeight(height + dy)
        if (['top', 'top-left', 'top-right'].includes(g.handle)) {
            const bottom = y + height
            y = Math.max(0, Math.min(bottom - 120, y + dy))
            height = clampWidgetHeight(bottom - y)
        }
        draft.value.width = widgetPercentWidth(width, props.canvasWidth)
        if (!['width', 'left'].includes(g.handle)) draft.value.height = height
    }
    draft.value.position = clampWidgetPosition((x / props.canvasWidth) * 100, y)
    emit('preview', { x, y, width, height })
}
function up(event: PointerEvent) {
    if (event.pointerId !== gesture?.pointer) return
    move(event)
    finish(gesture?.changed === true)
}
function keyMove(event: KeyboardEvent, handle: Handle) {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return
    if (['height', 'top'].includes(handle) && ['ArrowLeft', 'ArrowRight'].includes(event.key))
        return
    if (['width', 'left'].includes(handle) && ['ArrowUp', 'ArrowDown'].includes(event.key)) return
    event.preventDefault()
    event.stopPropagation()
    const step = event.shiftKey ? 40 : 8
    // Reuse the same edge anchoring and bounds for pointer and keyboard adjustments.
    const fake = {
        button: 0,
        isPrimary: true,
        pointerId: -1,
        clientX: 0,
        clientY: 0,
        currentTarget: event.currentTarget,
        preventDefault() {},
    } as unknown as PointerEvent
    start(fake, handle)
    move({
        ...fake,
        clientX: event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0,
        clientY: event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0,
    } as PointerEvent)
    finish(true)
}
watch(
    () => props.editing,
    (editing) => {
        if (!editing) cancel()
    },
)
watch(
    () => props.canvasWidth,
    () => {
        if (gesture) cancel()
    },
)
onBeforeUnmount(() => {
    cancel()
    cancelAnimationFrame(measureFrame)
    observer?.disconnect()
    mutations?.disconnect()
})
</script>

<template>
    <section
        ref="frame"
        :data-widget="widget.id"
        :aria-label="t(m[widget.id])"
        class="absolute box-border min-w-0 [overflow-wrap:anywhere]"
        :class="
            editing
                ? selected
                    ? 'z-20 outline outline-2 outline-brand'
                    : 'outline outline-1 outline-dashed outline-divider'
                : ''
        "
        :style="{
            left: `${displayRect.x}px`,
            top: `${displayRect.y}px`,
            width: `${displayRect.width}px`,
        }"
        @pointerdown.capture="editing && emit('select')"
    >
        <div
            ref="content"
            data-widget-content
            class="min-w-0 overflow-hidden bg-surface-2"
            :style="{ height: size.height === null ? undefined : `${size.height}px` }"
        >
            <div
                ref="surface"
                data-widget-surface
                class="flex origin-top-left flex-col [&>*]:min-w-0 [&>*]:flex-[1_0_auto]"
                @load.capture="scheduleMeasure"
            >
                <slot />
            </div>
        </div>
        <template v-if="editing">
            <button
                type="button"
                data-drag-handle
                :aria-label="t(m.drag)"
                :title="t(m.drag)"
                class="absolute -top-3 left-4 z-30 flex max-w-[calc(100%-2rem)] touch-none select-none items-center gap-1 rounded border border-solid border-divider bg-surface-4 px-2 py-1 text-xs text-primary shadow-sm hover:bg-brand-highlight focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
                :class="draft ? 'cursor-grabbing' : 'cursor-grab'"
                @pointerdown.stop="start($event, 'move')"
                @lostpointercapture="cancel"
                @keydown="keyMove($event, 'move')"
            >
                ⠿ <span class="truncate">{{ t(m[widget.id]) }}</span>
            </button>
            <output
                v-if="draft"
                class="pointer-events-none absolute -bottom-7 left-0 z-30 whitespace-nowrap rounded bg-surface-4 px-2 py-1 text-xs tabular-nums text-primary"
            >
                {{ Math.round(displayRect.width) }} × {{ Math.round(displayRect.height) }} px ·
                {{ Math.round(displayRect.x) }}, {{ Math.round(displayRect.y) }}
            </output>
            <button
                v-for="handle in handles"
                :key="handle.axis"
                type="button"
                :data-resize="handle.axis"
                :aria-label="t(handle.label)"
                :title="t(handle.label)"
                class="absolute z-20 flex touch-none select-none items-center justify-center rounded border-0 p-0 text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
                :class="[
                    handle.style,
                    handle.corner
                        ? 'bg-brand-highlight hover:bg-brand'
                        : 'bg-transparent hover:bg-brand-highlight',
                ]"
                @pointerdown.stop="start($event, handle.axis)"
                @lostpointercapture="cancel"
                @keydown="keyMove($event, handle.axis)"
            >
                <svg
                    v-if="handle.corner"
                    width="14"
                    height="14"
                    viewBox="0 0 16 16"
                    fill="none"
                    aria-hidden="true"
                >
                    <path
                        d="M4 12L12 4M9 12L12 9"
                        stroke="currentColor"
                        stroke-width="2"
                        stroke-linecap="round"
                    />
                </svg>
                <span
                    v-else
                    class="rounded bg-brand"
                    :class="handle.vertical ? 'h-10 max-h-full w-1' : 'h-1 w-10'"
                />
            </button>
        </template>
    </section>
</template>
