# Tzins: process notes

## Project premise

*Computationally Yours, Tzins* imagines a found plastiglomerate artwork encountered about ten thousand years in the future. Tzins is partly informed and partly assumed: a composite being with incomplete memories of its material histories, studio making, and contact with people.

These notes describe the ideas and the current digital study. They do not claim a fixed timeline or a final interpretation of the artwork.

## Starting metaphors

- **Fingerprints:** evidence of past human handling and contact.
- **Seashell geometry:** growth organized around a spiral and accumulated layers.
- **Pulsating lava:** heat, pressure, and material change.
- **A nearest past life:** an open prompt for another material or form to enter the work.

The metaphors are prompts for experiments. The current p5.js piece is an abstract, flowing wave study; it does not yet depict a literal shell or fingerprint.

## Current generative study

The p5.js sketch builds a three-dimensional wave sheet from bounded oscillations. The viewer can adjust the number of cycles, curve size, and tangent bend. A time-based deformation moves the surface continuously; a full-canvas shader adds a second liquid field behind it.

The wave and field draw from a restricted four-color palette: coral `#E65540`, pale green `#E8ECC2`, teal `#65A8A6`, and sage `#79896D`. Grain and a dispersing white particle whirlpool add surface texture. Sliders let the viewer compare settings without changing the source code.

## Iteration

The project moves between material questions and code experiments: what remains visible after touch, how a surface might carry a trace, and how a composite object could appear to remember. Each new piece and parameter change is a study rather than a definitive answer.

The interactive sketch and controls are in `index.html` and `src/sketch.js`. The WIP and final PNG galleries are managed through `gallery.json`.
