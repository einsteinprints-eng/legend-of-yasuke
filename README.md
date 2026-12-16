# The Legend of Yasuke

An original arcade action game that runs in the browser. On the eve of his wedding, Yasuke's bride Hana is taken by Lord Arashi, and Yasuke sets out to steal the three storm seals, starting with the Burning Terraces and the Flooded Foundry.

## Play

Open `index.html` in any modern browser. It's one file with nothing to install. To play it online, turn on GitHub Pages for this repository (Settings, then Pages, then deploy from the `main` branch).

| Action | Keys |
|---|---|
| Move | Arrow keys or A / D |
| Jump (hold to leap higher, keep holding to glide) | Space, X or K |
| Sword | Z or J |
| Throw a bronze seal | C or L (hold to keep throwing), or Up + sword |
| Descending slash | Down + sword in the air |
| Climb a chain | Up at the chain, Down to slide, jump to leap off |
| Brace on marked walls | Hold toward the wall in the air, then jump |
| Pause | P, Esc or Enter |

On phones and tablets the on-screen pad appears automatically.

## What's in it

- Board 1, Burning Terraces: cut counterweight ropes to raise the lifts, bounce off the war drum, ring the gong to lower the rope bridge.
- Board 2, Flooded Foundry: run the quays and iron gantries over the flood, climb chains, open two sluice wheels to raise the gate and power the freight lift.
- Guards and pilgrims keep arriving, marching in or dropping from above. Slash a thrown charm to knock it back.
- Lightning scrolls: grab one and lightning strikes down every enemy on screen.
- Shiori, guardian of the Ember Seal, at the hillside shrine, and Nami, guardian of the Tide Seal, who sweeps the vault one level at a time with her fan.
- Original music: arcade themes in Japanese scales and a boom-bap beat for the board.

## Building

`index.html` is built from `src/page.html`, `src/game.js`, `art/atlas.json` and `art/env.json`:

```
python3 src/build.py
```

- `art/sheets/`: character sprite sheets. `python3 art/tools/atlas.py` cuts them into `art/atlas.json`.
- `art/env/`: backgrounds and scenery pieces. `python3 art/tools/env.py` cuts them into `art/env.json`.
- Both tools need Pillow and NumPy.
