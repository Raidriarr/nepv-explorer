# NEPv Explorer Report

## Problem Statement

Nonlinear eigenvalue problems with eigenvector dependency can be difficult to understand because the matrix is not fixed. In this project, the current vector `v` creates a matrix `H(v)`, and that matrix suggests the next vector through its dominant eigenvector.

The goal of NEPv Explorer is to visualize this feedback loop in a beginner-friendly way. The app does not attempt to solve general NEPv problems. It uses small 2D toy models so the iteration can be shown on a unit circle.

A helpful way for me to understand NEPv was the map analogy. In a normal eigenvalue problem, the map is fixed and we look for a stable direction on that map. In NEPv, the direction we choose changes the map itself, and the changed map then suggests a new direction. That idea helped me design the website: the app shows the current vector, the matrix `H(v)` created by that vector, and the next direction suggested by the matrix.

## Methodology

The app runs a simple self-consistent field (SCF)-style iteration:

1. Start with an initial unit vector `v`.
2. Build a matrix `H(v)` from that vector.
3. Compute the dominant eigenvector of `H(v)`.
4. Use that eigenvector as the next guess.
5. Repeat for the selected number of iterations.

Two toy models are included:

- **Simple feedback model:** designed for learning the basic feedback loop.
- **Twisted operator model:** designed to make vector-dependent matrix orientation easier to see. The vector changes the orientation of the matrix, so the path can move in less obvious ways.

For the **Simple feedback model**, with `v = [x, y]`, the matrix is:

```text
H(v) =
[ 1 + αx²      βxy
  βxy          2 + αy² ]
```

This model is mainly for learning the feedback loop: the vector changes the matrix entries, and the matrix then suggests the next vector.

For the **Twisted operator model**, the app first builds:

```text
D(v) =
[ 1 + αx²      0
  0            2 + βy² ]
```

Then it rotates the matrix according to the current vector direction:

```text
φ = twist · atan2(y, x)

H(v) = R(φ)D(v)R(φ)^T
```

This model is mainly for making vector-dependent matrix orientation visible. Because the vector changes the orientation of the matrix, the path can move in less obvious ways.

The interface connects the computation to visual feedback through a unit-circle path, movement graph, live matrix display, starting-angle landscape, generated insight report, and correctness checks table.

## Evaluation Methods

Evaluation is based on computed diagnostics rather than a real-world benchmark:

- **Vector norm:** `||v||` should remain near 1 because vectors are normalized.
- **Residual:** measures how well `Hv ≈ λv`; smaller values are better.
- **Step-to-step movement:** measures how far the vector moved from the previous step.
- **Generated insight report:** summarizes whether the run appears to converge, appears cyclic, or does not clearly settle.
- **Starting-angle landscape:** shows whether different starting guesses end near different final directions.

These diagnostics are useful for this toy model, but they do not prove global correctness or uniqueness.

## Experimental Results

The default settings show an understandable path on the unit circle where the movement graph visibly shrinks over the selected iterations. For this toy model, that suggests the SCF iteration appears self-consistent.

The Simple feedback model often settles toward basic axis-like directions, which makes it useful for learning the loop. The Twisted operator model can produce richer paths because the matrix orientation changes with the vector. In some settings, the path may not settle quickly or may appear cyclic, meaning it bounces among repeated directions instead of approaching one fixed direction.

No fake benchmark accuracy or external performance results are claimed. Results depend on the selected toy model, parameters, starting angle, and iteration count.

## Limitations

This is a 2D educational visualization, not a full NEPv solver. It does not address large matrices, multiple eigenvectors, application-specific operators, numerical stability requirements, or production solver design.

A small residual and shrinking movement suggest that the toy iteration appears self-consistent, but they do not prove that the result is unique, globally correct, or representative of real NEPv applications.

The starting-angle landscape is a compact visual summary, not a formal basin-of-attraction analysis.

## AI Assistance and Verification

AI was used heavily for initial learning, simplifying the NEPv idea, finding the map analogy, generating code, UI iteration, wording, and drafting documentation. I did not use AI output as a direct final write-up only. I used it as a learning and drafting tool, then rewrote and organized the explanation around my own understanding of the project.

The map analogy also guided the interface design. I wanted the website to show the vector, the matrix created by that vector, and the next direction suggested by the matrix, instead of only showing formulas.

I checked the implementation by running the app locally, running `npm run build`, and inspecting computed diagnostics including vector norm, residual, step-to-step movement, the generated insight report, and the starting-angle landscape. Core claims about NEPv terminology, eigenvector-dependent matrix functions, and SCF-style iteration were cross-checked against external references after the initial AI-assisted learning.

Verification command:

```bash
npm run build
```

## Sources / References

References consulted / used for verification:

- Yunfeng Cai, Lei-Hong Zhang, Zhaojun Bai, and Ren-Cang Li. "On an Eigenvector-Dependent Nonlinear Eigenvalue Problem." *SIAM Journal on Matrix Analysis and Applications*, 2018.  
  Link: https://archive.ymsc.tsinghua.edu.cn/pacm_download/363/9262-ON_AN_EIGENVECTOR-DEPENDENT_NONLINEAR_EIGENVALUE_PROBLEM.pdf

- Zhaojun Bai, Ren-Cang Li, and Ding Lu. "Sharp Estimation of Convergence Rate for Self-Consistent Field Iteration to Solve Eigenvector-Dependent Nonlinear Eigenvalue Problems." *SIAM Journal on Matrix Analysis and Applications*, 2022.  
  Link: https://arxiv.org/abs/2009.09022

- Heinrich Voss. "Nonlinear Eigenvalue Problems." *Handbook of Linear Algebra*, 2013.  
  Link: https://www.mat.tuhh.de/forschung/rep/rep174.pdf

- React documentation.  
  Link: https://react.dev/

- Vite documentation.  
  Link: https://vite.dev/

These references were used to verify the terminology and framing, not to copy a full solver. The implemented models are intentionally small toy models designed for visualization.
