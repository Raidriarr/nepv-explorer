# NEPv Explorer

NEPv Explorer is a React + TypeScript + Vite website for visualizing a small nonlinear eigenvalue problem with eigenvector dependency. It is designed as an educational internship project: the goal is to make the feedback loop visible, not to provide a production NEPv solver.

## What NEPv Means

NEPv stands for a nonlinear eigenvalue problem where the matrix depends on the vector being searched for. In this demo, a current direction `v` creates a matrix `H(v)`. At each step, the app freezes the current matrix `H(v)`, computes its dominant eigenvector, and uses that eigenvector as the next guess.

In simple words: the direction changes the matrix, and the changed matrix suggests a new direction.

## Main Features

- Interactive 2D unit-circle visualization
- Draggable starting vector
- Simple feedback model for learning the basic SCF loop
- Twisted operator model where the vector changes the matrix orientation
- Sliders for `alpha`, `beta`, `twist`, initial angle, and iteration count
- Live matrix `H(v)` display
- Movement graph showing step-to-step change
- Starting angle landscape showing how different initial guesses end
- Generated insight report based on computed diagnostics
- Correctness checks table with norm, eigenvalue, residual, and movement
- Limitations and honesty section

## How to Use the Demo

1. Drag the purple start point or adjust the initial angle.
2. Choose either the Simple feedback model or Twisted operator model.
3. Change `alpha`, `beta`, `twist`, and iteration count.
4. Watch the path on the unit circle.
5. Use the movement graph and residual table to judge whether the run appears self-consistent.
6. Compare the starting angle landscape to see how different initial guesses behave.

## Toy Models

### Simple feedback model

For `v = [x, y]`, the matrix is:

```text
H(v) =
[ 1 + αx²      βxy
  βxy          2 + αy² ]
```

This model is mainly for learning the basic SCF feedback loop.

### Twisted operator model

The twisted model first builds a diagonal matrix:

```text
D(v) =
[ 1 + αx²      0
  0            2 + βy² ]
```

Then it rotates that matrix using the current vector direction:

```text
φ = twist · atan2(y, x)

H(v) = R(φ) D(v) R(φ)^T
```

This model makes the vector-dependent matrix orientation easier to see.

## Clone

```bash
git clone https://github.com/Raidriarr/nepv-explorer.git
cd nepv-explorer
```

## Install

```bash
npm install
```

## Run Locally

```bash
npm run dev
```

Then open the local URL printed by Vite, usually:

```text
http://localhost:5173/
```

## Build

```bash
npm run build
```

The production build is written to `dist/`.

## Project Structure

```text
nepv-explorer/
  public/                 Static public assets
  src/
    components/           React visualization components
      MovementGraph.tsx   Step-to-step movement plot
      UnitCircleView.tsx  Interactive unit-circle view
    lib/
      nepv.ts             Toy NEPv models and SCF iteration logic
    App.tsx               Main app layout and computed report logic
    App.css               App-specific styling
    index.css             Global styling
    main.tsx              React entry point
  index.html              Vite HTML entry
  package.json            Scripts and dependencies
  REPORT.md               Project report
```

## Limitations

This project uses small 2D toy models so the geometry can be shown on a circle. It is not a full NEPv solver and is not tied to a real physics or engineering application.

The Simple feedback model is mainly for learning the feedback loop. The Twisted operator model makes vector-dependent matrix orientation easier to see. A shrinking movement graph and tiny residual suggest that a run appears self-consistent for this toy model, but they do not prove uniqueness or global correctness.

## AI Usage Note

AI assistance was used for learning support, code generation, UI iteration, report wording, and documentation drafting. Outputs were checked by running the app, running `npm run build`, and inspecting computed diagnostics such as vector norm, residual, step-to-step movement, the generated insight report, and the starting-angle landscape.
