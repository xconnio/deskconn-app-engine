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
// The visible children, each with its key: its id, or its position when the id is missing or
// repeated. Keys come from every child, shown or not, so a block's key never changes as others
// show or hide.
const children = computed(() => {
  const seen = new Set<string>()
  return ((layout.value.children ?? []) as Record<string, any>[]).flatMap((child, i) => {
    const id = child.id
    const idKey = `id:${String(id)}`
    const key = id === undefined || id === null || seen.has(idKey) ? `#${i}` : (seen.add(idKey), idKey)
    return isVisible(child.visible, props.context) ? [{ child, key }] : []
  })
})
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
        v-for="{ child, key } in children"
        :key="key"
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
