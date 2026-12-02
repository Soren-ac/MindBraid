# Changelog

All notable user-facing changes are documented here. MindBraid follows
strict `x.y.z` release tags so each GitHub Release matches the plugin metadata
consumed by Obsidian.

## [0.1.12] - 2026-12-02

- Navigate presentations with the arrow keys, Page Up and Page Down,
  or Space and Backspace. Navigation also works when a presentation
  toolbar button has focus.

## [0.1.11] - 2026-12-02

- Create a mind map from the command palette or an empty mind map tab.
- Open images in a larger preview with zoom controls.

## [0.1.10] - 2026-11-30

- Save the bundled Markdown example and its three illustrations to the current
  vault, then open the editable note in a new tab.

## [0.1.9] - 2026-11-30

- Open a bundled English Markdown example on first enable. Reopen the
  read-only preview with the Open example Markdown command.
- Adjust the spotlight size during presentations and suppress hover tooltips
  on the presentation canvas.

## [0.1.8] - 2026-11-30

- Use the latest applicable action to undo or redo Markdown and map appearance
  edits from the canvas, including while a dropdown is focused.
- Show a grab cursor when panning in presentation mode and hide the system
  cursor while the laser pointer is active.

## [0.1.7] - 2026-11-30

- Improve radial, matrix, and hybrid layout spacing and connector routing.
  Preserve custom connector geometry when rendering or exporting the map.
- Center newly created topics and topics opened for editing on the canvas.
- Refine the attached-note editor with a clearer editing state and explicit
  Save and Cancel controls. Keep canvas shortcuts out of text fields.

## [0.1.5] - 2026-10-16

### Added

- Add a Diamond topic shape for decision-style topics. It is available from
  the per-topic Shape control and the Style library previews, and Diamond
  topics are included in SVG, PNG, JPEG, and PDF exports.

### Changed

- Pan the canvas with mouse wheel and trackpad scrolling. Hold Ctrl or Cmd
  while scrolling, or pinch on a trackpad, to zoom around the pointer, and hold
  Shift while using a mouse wheel to pan horizontally.

## [0.1.4] - 2026-08-08

### Added

- Add independent Presentation undo/redo controls in the settings sidebar,
  including the next visual action label and separate availability from
  Markdown history.
- Protect unusually large maps with a tab-local safe depth projection, a clear
  node-count notice, and an explicit **Show all** action.
- Add deterministic Playwright visual regression coverage for light/dark
  themes, Style/Palette composition, long topics, task controls, selection,
  inline editing, collapsed branches, and settings panels.
- Add Node 22 CI, release-version and artifact checks, and automated attested
  GitHub Release preparation.

### Fixed

- Keep topic text crisp before hover as well as during interactions.
- Keep Topic-panel decorations editable after node selection changes.
- Reset only inherited theme formatting, without clearing independent topic
  icons, markers, or labels.
- Refuse presentation undo/redo when the Markdown source changed while the
  operation was queued, and keep visual-history labels correct after a
  language switch.

### Changed

- Make the Obsidian Community Plugins directory the primary installation path.
