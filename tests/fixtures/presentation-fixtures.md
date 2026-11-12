# Offline presentation regressions

These PPTX files contain synthetic content, with no user documents or external assets.
Both installed-desktop and tablet-browser tests use the pixel checks in `checkPresentation.ts`.

- `course-slides.pptx`: two slides with different backgrounds, embedded images and light text.
- `text-overflow.pptx`: two slides with matching preset/custom geometry. A short original frame contains multi-line Latin/Chinese text using shape autofit, or larger text without autofit. Explicit vertical and horizontal clipping have separate controls. The checks read ink below/beside the original frame, detecting actual clipping rather than successful drawing calls.
- `grouped-slides.pptx`: a group with a 2:1 coordinate transform contains colored shapes, an embedded image, text, a nested flipped group with a different child origin, and a chart. An ungrouped sibling checks canvas restoration. A connector inherits its color from its style reference. Each child has an independently specified expected visible location/color.
