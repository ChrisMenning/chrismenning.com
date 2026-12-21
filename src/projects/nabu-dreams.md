---
title: Nabu's Dreams
order: 23
featured: true
summary: "Nabu's screensaver: thousands of particles moving between fifteen simulations — a starling murmuration, reaction-diffusion, Game of Life, slime mould, strange attractors, the Hopf fibration, a lensed black hole and the Lorenz butterfly that shows what he's thinking about."
projectTags:
  - software
  - open-source
skills: [python, web, self-hosting, AI]
year: 2026
status: ongoing
---

The idea was to create a screensaver for Nabu's face app using my love of particle systems. 

It runs in your browser. If you'd rather see it full screen, [open /dreams/](/dreams/) — this page has a smaller frame than it deserves.

<figure class="project-figure">
  <div class="video-embed">
    <iframe src="/dreams/?embed=1" title="Nabu's Dreams — a generative particle screensaver, slim mode" allow="fullscreen; autoplay" allowfullscreen loading="lazy"></iframe>
  </div>
  <figcaption>// Nabu's Dreams · slim mode (?embed=1) · pick a look below, or let it cycle · [full screen →](/dreams/)</figcaption>
</figure>

**[Open it full screen →](/dreams/)** — the frame above is cropped and the controls are reduced to the look chips. On the full page you get the Lorenz sliders, the palettes and every tuning knob there is.

## What's on the screen

The same cloud of a few thousand particles draws all of it, and it moves between looks by flocking: each look starts where the last one's particles are and eases into its own shape. Left alone they come round one after another, dealt from a shuffled deck so nothing repeats back to back.

**The birds and the chemistry**

- **Murmuration** — starlings in 3D, each one steering by its seven nearest neighbours. A falcon makes a pass every 10–17 seconds and the flock folds around it.
- **Crystal** — diffusion-limited aggregation: random walkers wander until they touch the growing crystal and freeze there. The walkers are rationed across the slot so the crystal is still finishing when the next look arrives.
- **Turing** — Gray-Scott reaction-diffusion at f = .037, k = .06. The particles sit where the activator is high, so you're looking at the fingerprint of a Turing pattern rather than the pattern itself.

**Life, three ways**

Conway, HighLife and Day & Night all lived here for a while and were dropped. These three stayed, each with a different temperament:

- **Anneal** — a majority vote that coarsens into blobs. Each particle lives in one cell and, when its cell dies, shuffles to a live neighbour within two.
- **Brian's Brain** — streaking sparks; dying cells stay visible, dimmer as they fade.
- **Star Wars** — a Generations rule with four states, which is what gives you ships and debris.

**Slime, maps, spheres and holes**

- **Physarum** — slime-mould agents follow and lay down a trail; with seven food sources scattered about, they link them into a network the way a real mould links oat flakes.
- **Clifford** — an attractor map whose coefficients drift on slow sine waves around shapes known to be good. Every frame the whole cloud takes one step, so it's a fresh sample of the attractor, morphing as the coefficients wander.
- **De Jong** — a Peter de Jong map, mirrored, drifting the same way. It comes from the Pollinator kiosk's Tangle screensaver, where I got the idea.
- **Gumowski–Mira** — a single drifting coefficient that swings between bird and flower orbits.
- **Kaleidoscope** — a Clifford folded into five to eight mirrored wedges, like Tangle's fold button.
- **Hopf fibration** — the 3-sphere as a family of great circles, one over each point of an ordinary sphere, every circle linked with every other. Stereographic projection brings them into 3D while a slow turn through the fourth dimension reshapes them, and a flying camera orbits, dives down the axis through the hole in the middle, and rides round among the tori.
- **Lattice** — a cube lattice the camera turns between the five directions where it lines up into a tiling: hexagons down the long diagonal, squares down an edge, rectangles across a face, stripes and rhombi along (2,1,0) and (2,1,1). It slows almost to a halt as each one forms, lingers at its sharpest, then drifts apart.
- **Black hole** — a Schwarzschild hole with an accretion disk from the innermost stable orbit inward. The gas orbits at Kepler's rate, drifts in and plunges; the light is lensed with the thin-lens formula, so the far side of the disk arches over the top, a second image shows faintly inside the Einstein ring, and the side coming toward you is brighter. Behind it all, a lensed starfield. The camera orbits, tilts from above to edge-on, falls in and flies past.
## The butterfly

Lorenz gets its own mention because on the face it isn't just one more look. Rho, sigma and beta are set by what Nabu is actually doing: **Working** is the classic chaotic setting (28, 10, 8⅓); **Reading** cools it to rho 23 with a slower flow; **Thinking hard** pushes rho to 36 and speeds it up; **Long turn** lets the coefficients drift; **Torus knot** takes rho to 99.96, where the butterfly settles into a clean torus knot. The view turns slowly round the vertical, and a kick scatters the cloud and turns the view with it. On the face, `link.js` drives all of this live from what he's doing at the moment.

The one thing missing from this page is the reason the butterfly is in the dream at all: a tour that flies the attractor past the nodes of his own knowledge graph, each wing a different thread of memory. That needs the graph, and the graph lives in the house, not out here. So for now the butterfly is just beautiful — which, if I'm honest, is also why I kept it.

More about him on the [Nabu](/projects/nabu/) page, and about how the face thinks in [Self-reflective AI](/projects/self-reflective-ai/).

## Ink

Five palettes, dim to bright: **Phosphor** (one grey — the CRT face's own ink, no colour at all), **Aurora** (the default: blue through cyan to mint), **Ember**, **Orchid** and **Ice**. Colours are drawn in Display P3 where the screen can show it, sRGB elsewhere. Trails fade rather than clear, so every look leaves a ghost of the last, and a light bloom is composited on top — two downscaled copies added back, the way phosphor bleeds.

## Asking for a specific dream

The URL takes a few parameters, which is how this page's frame knows to be quiet:

- `?n=` — particle count. Left alone it picks about one particle per 220 px of screen, clamped between 3,000 and 12,000 (the CRT face runs 1,800 on 345,600 px).
- `?dur=` — seconds each look gets before the next arrives.
- `?pattern=` — start on one look: `murmur`, `dla`, `turing`, `life`, `physarum`, `clifford`, `dejong`, `mira`, `kaleido`, `hopf`, `lattice`, `blackhole` or `lorenz`. `life:brain` picks a Life rule too.
- `?rule=` — the Life rule when Life comes up: `anneal`, `brain` or `starwars`.
- `?embed=1` — slim mode: no title, no blurb, no sliders, just the looks row. That's what's in the frame at the top of this page.

Anything you change with the controls is remembered in your browser between visits. The full page also has keys: space or `n` for the next look, `f` for fullscreen, `h` to hide everything, `a` to toggle cycling, `k` to kick the butterfly.