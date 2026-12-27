<script setup lang="ts">
import { Button, useVIntl } from '@modrinth/ui'
import {
    BoxGeometry,
    Color,
    DirectionalLight,
    GridHelper,
    HemisphereLight,
    InstancedMesh,
    Matrix4,
    MeshLambertMaterial,
    PerspectiveCamera,
    Raycaster,
    Scene,
    Vector2,
    WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import type { SchematicPreviewManifest } from '@/lab/schematic-preview/backend'

import { blueprintMessages as m } from './blueprint-messages'

const props = defineProps<{
    manifest: SchematicPreviewManifest
    blocks: Array<[number, number, number, number]>
}>()
const { formatMessage: t } = useVIntl()
const host = ref<HTMLElement>(),
    layer = ref(props.manifest.size[1]),
    hovered = ref(''),
    failed = ref(false)
const layerLabel = computed(() => t(m.layer, { layer: layer.value }))
let renderer: WebGLRenderer | undefined,
    scene: Scene,
    camera: PerspectiveCamera,
    controls: OrbitControls,
    mesh: InstancedMesh | undefined,
    observer: ResizeObserver | undefined,
    grid: GridHelper
let shown: typeof props.blocks = []
const ray = new Raycaster(),
    pointer = new Vector2()
function color(name: string) {
    let hash = 0
    for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
    return new Color().setHSL((hash % 360) / 360, 0.36, 0.56)
}
function draw() {
    if (renderer && !failed.value) renderer.render(scene, camera)
}
function reset() {
    if (!renderer || failed.value) return
    const [x, y, z] = props.manifest.size,
        span = Math.max(x, y, z)
    camera.position.set(span * 1.35, span * 1.05, span * 1.35)
    camera.near = 0.05
    camera.far = Math.max(100, span * 25)
    camera.updateProjectionMatrix()
    controls.target.set(0, y / 3, 0)
    controls.update()
    draw()
}
function rebuild() {
    if (!renderer || failed.value) return
    if (mesh) {
        scene.remove(mesh)
        mesh.geometry.dispose()
        ;(mesh.material as MeshLambertMaterial).dispose()
    }
    const [sx, , sz] = props.manifest.size
    shown = props.blocks.filter((block) => block[1] < layer.value)
    mesh = new InstancedMesh(
        new BoxGeometry(0.96, 0.96, 0.96),
        new MeshLambertMaterial(),
        shown.length,
    )
    const matrix = new Matrix4()
    shown.forEach(([x, y, z, state], index) => {
        mesh!.setMatrixAt(
            index,
            matrix.makeTranslation(x + 0.5 - sx / 2, y + 0.5, z + 0.5 - sz / 2),
        )
        mesh!.setColorAt(index, color(props.manifest.palette[state].name))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
    scene.add(mesh)
    hovered.value = ''
    draw()
}
function inspect(event: PointerEvent) {
    if (!renderer || !mesh || event.buttons) return
    const rect = renderer.domElement.getBoundingClientRect()
    pointer.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        1 - ((event.clientY - rect.top) / rect.height) * 2,
    )
    ray.setFromCamera(pointer, camera)
    const hit = ray.intersectObject(mesh)[0]
    const block = hit?.instanceId === undefined ? undefined : shown[hit.instanceId]
    hovered.value = block
        ? `${props.manifest.palette[block[3]].name} · ${block.slice(0, 3).join(', ')} · ${Object.entries(
              props.manifest.palette[block[3]].properties,
          )
              .map(([k, v]) => `${k}=${v}`)
              .join(', ')}`
        : ''
}
onMounted(() => {
    try {
        renderer = new WebGLRenderer({ antialias: true })
        renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
        host.value!.appendChild(renderer.domElement)
        scene = new Scene()
        scene.background = new Color(getComputedStyle(host.value!).backgroundColor)
        camera = new PerspectiveCamera(45, 1, 0.05, 1000)
        controls = new OrbitControls(camera, renderer.domElement)
        controls.addEventListener('change', draw)
        scene.add(new HemisphereLight(0xffffff, 0x666666, 2))
        const light = new DirectionalLight(0xffffff, 2)
        light.position.set(6, 10, 4)
        scene.add(light)
        const span = Math.max(props.manifest.size[0], props.manifest.size[2]) + 2
        grid = new GridHelper(span, Math.min(span, 128))
        scene.add(grid)
        observer = new ResizeObserver(() => {
            if (!renderer || !host.value) return
            const { width, height } = host.value.getBoundingClientRect()
            renderer.setSize(width, height)
            camera.aspect = width / Math.max(1, height)
            camera.updateProjectionMatrix()
            draw()
        })
        observer.observe(host.value!)
        rebuild()
        reset()
    } catch {
        failed.value = true
    }
})
watch(layer, rebuild)
onBeforeUnmount(() => {
    observer?.disconnect()
    controls?.dispose()
    renderer?.dispose()
    renderer?.forceContextLoss()
    mesh?.geometry.dispose()
    ;(mesh?.material as MeshLambertMaterial | undefined)?.dispose()
    grid?.geometry.dispose()
    ;(grid?.material as MeshLambertMaterial | undefined)?.dispose()
})
</script>

<template>
    <div class="flex min-w-0 flex-col gap-3">
        <div class="flex flex-wrap items-center gap-3">
            <Button @click="reset">{{ t(m.reset) }}</Button>
            <label class="flex flex-1 items-center gap-3 text-sm"
                >{{ layerLabel }}
                <input
                    v-model.number="layer"
                    type="range"
                    min="1"
                    :max="manifest.size[1]"
                    class="min-w-20 flex-1"
                />
            </label>
        </div>
        <div
            ref="host"
            class="relative h-[26rem] min-h-48 overflow-hidden rounded-lg bg-surface-3 [&>canvas]:block"
            @pointermove="inspect"
            @pointerleave="hovered = ''"
        >
            <p v-if="failed" role="alert" class="p-4 text-red">{{ t(m.renderFailed) }}</p>
        </div>
        <p class="m-0 min-h-6 break-all text-xs text-secondary">{{ hovered || t(m.controls) }}</p>
        <p class="m-0 text-xs text-secondary">{{ t(m.simplified) }}</p>
    </div>
</template>
