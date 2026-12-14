# megha-cy2

Computationally Yours, Tzins

## Run the wave study

Open `index.html` through a local web server (for example, VS Code's Live Server extension). The page loads p5.js from a CDN, so an internet connection is needed.

The sliders rebuild the current piece with the selected settings:

- **Wave cycles:** 4 or 5 cycles per axis
- **Curve size:** overall scale of the curve
- **Tangent bend:** strength of the bounded tangent wave
- **Liquid chrome / full-canvas liquid field:** adjust the iridescent sheen on the wave and the moving gradient behind it
- **Wave opacity:** opacity of the sheet
- **Blue fade begins:** where the blue region fades into the black background
- **Grain density:** nonlinear slider from off to 80,000 particles, with finer control at low values (default 20,000)
- **Grain size:** adjustable independently, from 0.02 to 0.60
- **Wave opacity / grain opacity:** adjust the sheet and its grain independently
- **White whirlpool density / opacity:** set its particle count (off or up to 20,000) and brightness; white particles are 1.2× the grain size

The preview canvas is square. **Save 300 DPI JPG** exports the same composition at 3,600 × 3,600 with 300 DPI metadata (12 × 12 inches at print size). Use **New piece** to generate a new seed. Drag the artwork to orbit the 3D view.

A white particle whirlpool moves along the sheet and disperses beyond its edge. Its particle size matches the sheet grain.

## Project structure

- `config/` — project configuration
- `data/` — input data
- `diagram/` — diagrams and visual models
- `docs/photos/` — project documentation and photos
- `log/` — logs
- `outputs/` — generated outputs
- `press/` — press and communication materials
- `src/` — source code
- `tests/` — tests
