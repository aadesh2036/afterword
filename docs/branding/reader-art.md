# Reader illustrations

## Current book landscape

[Web asset](../../web/public/hills.webp) · [Native asset](../../mobile/assets/images/hills.jpg)

The generation used this prompt.

> Paint a panoramic very wide 3:1 horizontal decorative watercolor landscape illustration as a header for a book journal, no text. An idyllic English countryside, rolling soft sage hills, winding cream path leading to a tiny warm ivory cottage with terracotta roof at the RIGHT THIRD, tall evergreen trees, distant layered blue-green mountain silhouettes, a round golden sun in soft warm ivory sky and a few tiny birds, and dark forest-green leafy branches framing the extreme right edge. Grassy hill and tiny delicate golden wildflowers in the right foreground. Cozy fine painterly picture book illustration for adults. Textured analog dry brush gouache, restrained muted natural colors and warm sun, exquisite detailing. All the interest on the RIGHT SIDE. Keep the entire left third VERY PALE, minimal, misty, fading out to plain pale cream, a whisper of hills at bottom left. Soft warm pale sky without any clouds in the top left. Full bleed artwork, no borders, no frames, no people, no owls, no lettering, no UI.

## Pip on language setup, Welcome and Home

[Pip’s vector drawing](../../web/public/pip.svg) uses a 240 × 240 viewBox. Keep the named groups intact for head, body, book and eye movement. Both clients use the same bundled SVG string so Pip appears offline. After editing the SVG, refresh the bundle from the repository root with

```sh
node -e "const fs=require('node:fs'); fs.writeFileSync('mobile/assets/pip.json', JSON.stringify(fs.readFileSync('web/public/pip.svg','utf8'))+'\\n')"
```
