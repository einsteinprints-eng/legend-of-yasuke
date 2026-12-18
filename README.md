# The Legend of Yasuke

An original arcade action game that runs in the browser. On the eve of his wedding, Yasuke's bride Hana is taken by Lord Arashi, and Yasuke sets out to steal the three storm seals, then follows Hana's torn sash up the mountain to the Storm Altar. Seven boards across two acts.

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
- Board 3, Paper Shrine: strike three hanging charms to fix the drifting stairways, then break Akane's cast for the Gale Seal.
- The Raven Gate: the ransom exchange goes wrong, and Arashi takes Hana up the mountain.
- Board 4, Thunder Causeway: rope bridges under lightning marks, war drums to bounce up the ridges, and Toma with his shield.
- Board 5, Bell Tower Prison: brace up the bell shaft, free two prisoners to power the lift, and jump Ren's bell waves.
- Board 6, Sky Shrine: frosted ledges, three storm conduits to cut, and Akane on the split level.
- Board 7, Storm Altar: Lord Arashi, and the storm dragon he becomes. Then the ending, and the Storm Trial unlocks.
- Dragon scrolls: grab one and a five-second storm breaks with a rising whistle, striking every enemy on screen again and again.
- Bosses: Shiori, Nami, Akane, Toma, Ren, Arashi and the dragon, each with a tell to read and an opening to punish.
- Continue from the furthest board (hold down and press jump on the title). Finish the story for the Storm Trial (hold up and press jump).
- Original music: arcade themes in Japanese scales and a boom-bap beat for the board.

## Building

`index.html` is built from `src/page.html`, `src/game.js`, `src/act2.js` (boards 3 to 7), `art/atlas.json` and `art/env.json`:

```
python3 src/build.py
```

- `art/sheets/`: character sprite sheets. `python3 art/tools/atlas.py` cuts them into `art/atlas.json`.
- `art/env/`: backgrounds and scenery pieces. `python3 art/tools/env.py` cuts them into `art/env.json`.
- Both tools need Pillow and NumPy.
