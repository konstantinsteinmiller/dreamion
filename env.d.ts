/// <reference types="vite/client" />

// Ambient declarations for the dev-only Vite virtual modules (see vite.config.ts).
// Kept in this SCRIPT-level d.ts (no imports/exports) so the `declare module`
// entries are unambiguously global and resolve during `vue-tsc --build`.
declare module 'virtual:campaign-overrides' {
  // Map of stage-id (string keys, since JSON) → MawStage. Authored by the
  // campaign level editor via the dev-only Vite plugin.
  const overrides: Record<string, unknown>
  export default overrides
}

declare module 'virtual:world-placements' {
  // Map of scene key → EditorPlacementOverride. Authored by the town level
  // editor's "Save to code" button and merged over the hand-authored
  // WORLD_PLACEMENTS at load. See src/dream/worldFurnishings.ts.
  const overrides: Record<string, unknown>
  export default overrides
}
