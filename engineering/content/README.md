# Content format — draft 1

One JSON file per lesson, Markdown strings with LaTeX delimiters. UTF-8. Stable IDs independent of display titles. Sources are references, not permission to reproduce copyrighted text. Drafts are never published automatically.

## Editorial sequence
1. Prerequisites and measurable objectives.
2. Definitions and laws before applications; state assumptions and units.
3. Coherent explanation and derivation where appropriate.
4. One worked example with reasoning, then a linked model or experiment.
5. Summary and independent checks linked to skill IDs.

## Proposed layout
- content/lessons/<id>.json
- content/chapters/<id>.json
- content/skills/<id>.json
- content/tasks/<id>.json
- content/sources/<id>.json

Only the lesson schema is implemented in this draft. Other schemas and runtime integration remain pending. Markdown must be rendered safely, with raw HTML disabled. Validate references, unique IDs, prerequisite cycles and review status before publication. Review status is not proof of actual review: retain reviewer and evidence separately.

Pilot: graphs and motion. School textbook source mapping pending. Existing app remains unchanged.
