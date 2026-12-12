# Physics Foundations Map

**A map of four courses that carry most of undergraduate physics, and of the few ideas that tie them together.**

Differential Equations · Mathematical Methods · Vibrations & Waves · Optics

[![The topic map](docs/preview.png)](https://diyar947.github.io/physics-foundations-map/)

**[Open the interactive map →](https://diyar947.github.io/physics-foundations-map/)** (or open `index.html` from a local copy)
Drag to pan, scroll or pinch to zoom, click any card to trace its links, press **H** to replay how the map grew.

---

## Why a map

These four courses are usually taught as separate semesters, but they keep solving the same handful of problems
in different clothes. A damped oscillator in mechanics, an RLC circuit in a differential-equations course and the
refractive index of glass in optics are one equation. Fourier series, Sturm–Liouville theory, normal modes and
diffraction are all "expand in an orthogonal basis of eigenfunctions".

The map puts every chapter on one board and draws those shared ideas explicitly, so each new chapter attaches to
something already understood instead of starting from zero.

## How to read it

| On the map | Meaning |
|---|---|
| **Groups** (four corners) | one course each; **cards** are its chapters |
| **Common Backbone** (centre) | seven ideas shared across courses |
| **Colored arrows** | one color per backbone idea, pointing to every chapter where it appears |
| **White arrows** | direct chapter-to-chapter links, labelled with the reason |
| 🔶 | the chapter contains a key result worth proving yourself |
| 🟧 **Orange card** | that proof is not done yet |
| 🟩 **Green card** | learned: explained and proved without notes (the 🔶 stays) |

### The backbone

1. **Linear operator** — `L[y] = λy`: linear ODEs, matrices and wave equations are all linear maps.
2. **Eigenvalue problem** — systems of ODEs, Sturm–Liouville, diagonalization, coupled oscillators, polarization.
3. **Orthogonality + expansion** — Fourier series, Sturm–Liouville, Gram–Schmidt, standing waves, diffraction.
4. **Fourier analysis** — separation of variables, real integrals by residues, wave packets, Fourier optics.
5. **Complex exponential, phasor** — `e^(iωt)` turns derivatives into multiplication.
6. **Wave equation** — from strings to Maxwell's equations to light.
7. **Resonance, Lorentzian** — driven oscillators, the Lorentz model of `n(ω)`, Kramers–Kronig.

## Resources

One main book per course, read cover to cover; the rest only where the main book is not enough.

| Course | Main book | Support |
|---|---|---|
| Differential Equations | Gilbert Strang, *Differential Equations and Linear Algebra* | MIT OCW 18.03 *Differential Equations* |
| Mathematical Methods | Mary L. Boas, *Mathematical Methods in the Physical Sciences* (3rd ed.) | Tristan Needham, *Visual Complex Analysis* |
| Vibrations & Waves | George C. King, *Vibrations and Waves* | MIT OCW 8.03 *Vibrations and Waves* |
| Optics | Eugene Hecht, *Optics* (5th ed.) | Daniel Fleisch, *A Student's Guide to Maxwell's Equations* |

**Method and roadmap:** Jakob Schwichtenberg, *Teach Yourself Physics*, especially
ch. 21 *The Master Key* (derive every result yourself), ch. 22 *Practice*, and ch. 16 *Mathematics*.

## Progress over time

The map is committed once a day, so every day of work is a dated step. Cards turn from orange to green as they are learned; the 🔶 mark keeps showing which ones carry a proof.

- [`TIMELINE.md`](TIMELINE.md): day-by-day log and per-course progress, rebuilt from the git history after every update.
- The viewer's **History** panel replays the same history on the map itself.
- [`journal/`](journal/): optional short notes per study session.

## Use it yourself

The map is a plain [JSON Canvas](https://jsoncanvas.org) file, so it opens in [Obsidian](https://obsidian.md)
and in any JSON Canvas tool.

- **Fork it** and recolor the cards as you learn them; commit once a day as in
  [docs/updating.md](docs/updating.md) to get your own timeline.
- **Swap the content**: the viewer and the timeline work with any `.canvas` file.
- **Run the viewer locally**:

  ```bash
  python3 tools/timeline.py      # optional: builds the history for the viewer
  python3 -m http.server 8000    # open http://localhost:8000
  ```

## Repository layout

```
Topic_Map.canvas        the map (JSON Canvas)
index.html, viewer/     static viewer, no build step, no dependencies
tools/timeline.py       git history → TIMELINE.md + timeline.json
TIMELINE.md             generated progress log
journal/                optional session notes
docs/                   setup notes and preview image
.github/workflows/      timeline update on push, GitHub Pages deploy
```
