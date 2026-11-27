# Architecture

OpenAnimation Studio is an original project. It does not copy proprietary code, assets, file formats, or UI from Toon Boom products.

## High-level layout

- `src/app`: app shell, routing/UI composition.
- `src/modules/*`: independent feature domains with stable public interfaces.
- `src/shared/*`: shared types, state, utilities.
- `src-tauri`: desktop shell and native commands.

## MVP boundaries

- Storyboard: panels, scenes, timing metadata.
- Animation: timeline model, layers, playback engine hooks.
- Rigging: rig graph, deformers, asset references.
- Compositing: camera/effect graph, render pipeline hooks.
- Pipeline: project model, import/export adapters, asset registry.

## Next implementation steps

1. Define shared document/project schema and persistence.
2. Implement storyboard data model and panel editor UI.
3. Add timeline engine and canvas drawing primitives.
4. Add rig/deformer data structures with viewport evaluation.
5. Add export adapters (image sequence, video, project bundle).
