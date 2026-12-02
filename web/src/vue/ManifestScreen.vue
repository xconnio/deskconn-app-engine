<script setup lang="ts">
import { computed } from 'vue'
import { gridColumns, gridSpan, isVisible, type ErrorUri, type ManifestCaller, type ManifestFileLoader } from '../runtime'
import ManifestBlock from './ManifestBlock.vue'

// Renders a manifest app's screen: its layout, and a block for each visible child.
const props = defineProps<{
  screen: Record<string, any>
  /** What `context.*` bindings read, e.g. `capabilities`. */
  context: Record<string, unknown>
  caller: ManifestCaller
  errorUri?: ErrorUri
  /** Loads the app's own icon files; without it, only https icons show. */
  loadFile?: ManifestFileLoader
}>()

const layout = computed(() => props.screen.layout ?? {})
const columns = computed(() => gridColumns(layout.value.columns))
// Each child's key: its id, or its position when the id is missing or repeated.
const keys = computed(() => {
  const seen = new Set<unknown>()
  return children.value.map((child, i) => {
    const id = child.id
    if (id === undefined || id === null || seen.has(id)) return `#${i}`
    seen.add(id)
    return `id:${String(id)}`
  })
})
const children = computed(() =>
  ((layout.value.children ?? []) as Record<string, any>[]).filter((child) => isVisible(child.visible, props.context)),
)
</script>

<template>
  <!-- The outer box is the size query: each grid row is one cell (the grid's width less its
       gaps, divided by its columns) tall, so one-column blocks are square. -->
  <div v-if="layout.type === 'grid'" :style="{ containerType: 'inline-size', padding: '16px' }">
    <div
      :style="{
        display: 'grid',
        gridTemplateColumns: `repeat(${columns}, 1fr)`,
        gridAutoRows: `calc((100cqw - ${12 * (columns - 1)}px) / ${columns})`,
        gap: '12px',
      }"
    >
      <!-- Keyed by id so a block keeps its state while others show or hide. -->
      <ManifestBlock
        v-for="(child, i) in children"
        :key="keys[i]"
        :style="{ gridColumn: `span ${gridSpan(child.span, columns)}` }"
        :block="child.block ?? {}"
        :context="context"
        :caller="caller"
        :error-uri="errorUri"
        :load-file="loadFile"
      />
    </div>
  </div>
  <div v-else>Unsupported layout {{ layout.type }}</div>
</template>
