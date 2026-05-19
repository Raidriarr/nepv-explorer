/** Unit direction in the plane: v = [x, y], ‖v‖ = 1. */
export type Vec2 = readonly [number, number]

/** Symmetric 2×2 matrix H = [[h00, h01], [h01, h11]]. */
export type Mat2 = readonly [readonly [number, number], readonly [number, number]]

export function normalize(v: Vec2): Vec2 {
  const n = Math.hypot(v[0], v[1])
  if (n < Number.EPSILON) {
    return [1, 0]
  }
  return [v[0] / n, v[1] / n]
}

/**
 * H(v) = [[1 + αx², βxy], [βxy, 2 + αy²]] with v = [x, y].
 */
export function buildH(v: Vec2, alpha: number, beta: number): Mat2 {
  const [x, y] = v
  const h00 = 1 + alpha * x * x
  const h01 = beta * x * y
  const h11 = 2 + alpha * y * y
  return [
    [h00, h01],
    [h01, h11],
  ] as const
}

/** ‖v‖₂ */
export function vecNorm2(v: Vec2): number {
  return Math.hypot(v[0], v[1])
}

export function matvec2(H: Mat2, v: Vec2): Vec2 {
  const [x, y] = v
  const h00 = H[0][0]
  const h01 = H[0][1]
  const h11 = H[1][1]
  return [h00 * x + h01 * y, h01 * x + h11 * y] as const
}

/** Rayleigh quotient vᵀHv for symmetric H and unit v (same formula for any v). */
export function rayleighQuotient(H: Mat2, v: Vec2): number {
  const [x, y] = v
  const a = H[0][0]
  const b = H[0][1]
  const d = H[1][1]
  return a * x * x + 2 * b * x * y + d * y * y
}

/** ‖Hv − λv‖₂ */
export function residualNorm(H: Mat2, v: Vec2, lambda: number): number {
  const hv = matvec2(H, v)
  return Math.hypot(hv[0] - lambda * v[0], hv[1] - lambda * v[1])
}

/**
 * Per-step diagnostics aligned with the fixed-point map.
 *
 * - Step 0: H = H(v₀), same v₀; λ is the Rayleigh quotient, residual measures
 *   how far v₀ is from being an eigenvector of H(v₀); change is 0.
 * - Step k ≥ 1: H = H(vₖ₋₁) (the matrix used to produce vₖ); λ = vₖᵀHvₖ;
 *   residual = ‖Hvₖ − λvₖ‖ (≈ 0 for the analytic eigenvector); change = ‖vₖ − vₖ₋₁‖.
 */
export type StepMetrics = Readonly<{
  norm: number
  eigenvalue: number
  residual: number
  change: number
}>

export function stepMetricsForHistory(
  alpha: number,
  beta: number,
  history: readonly Vec2[],
): StepMetrics[] {
  return history.map((v, k) => {
    const norm = vecNorm2(v)
    if (k === 0) {
      const H = buildH(v, alpha, beta)
      const eigenvalue = rayleighQuotient(H, v)
      const residual = residualNorm(H, v, eigenvalue)
      return { norm, eigenvalue, residual, change: 0 }
    }
    const vPrev = history[k - 1]
    const H = buildH(vPrev, alpha, beta)
    const eigenvalue = rayleighQuotient(H, v)
    const residual = residualNorm(H, v, eigenvalue)
    const change = Math.hypot(v[0] - vPrev[0], v[1] - vPrev[1])
    return { norm, eigenvalue, residual, change }
  })
}

/**
 * User-facing number formatting: fixed decimals unless very small/large.
 */
export function formatScalar(n: number): string {
  if (!Number.isFinite(n)) {
    return 'NaN'
  }
  const a = Math.abs(n)
  if (a !== 0 && (a < 1e-6 || a >= 1e5)) {
    return n.toExponential(4)
  }
  return n.toFixed(6)
}

/**
 * Unit eigenvector for the largest eigenvalue of a symmetric 2×2 matrix.
 * Uses the analytic spectrum of [[a, b], [b, d]].
 */
export function dominantEigenvector(H: Mat2): Vec2 {
  const a = H[0][0]
  const b = H[0][1]
  const d = H[1][1]

  const halfTrace = (a + d) * 0.5
  const disc = ((a - d) * 0.5) ** 2 + b * b

  if (disc < 1e-30) {
    return [1, 0]
  }

  const r = Math.sqrt(disc)
  const lambda = halfTrace + r

  let x = b
  let y = lambda - a
  let n = Math.hypot(x, y)

  if (n < 1e-14) {
    x = lambda - d
    y = b
    n = Math.hypot(x, y)
  }

  if (n < 1e-14) {
    return normalize(a >= d ? ([1, 0] as const) : ([0, 1] as const))
  }

  return [x / n, y / n] as const
}

export type NepvRunParams = Readonly<{
  alpha: number
  beta: number
  /** Initial direction; normalized before the first step. */
  v0: Vec2
  /** Number of fixed-point maps v ← top eigenvector of H(v); default 10. */
  iterations?: number
}>

/**
 * One NEPv-style SCF step: build H(v), then replace v by its dominant eigenvector (normalized).
 * Returns [v₀, v₁, …, vₙ] with n = `iterations` (length n + 1).
 */
export function runNepvIterations(params: NepvRunParams): Vec2[] {
  const { alpha, beta, v0, iterations = 10 } = params
  let v = normalize(v0)
  const history: Vec2[] = [v]

  for (let i = 0; i < iterations; i++) {
    const H = buildH(v, alpha, beta)
    v = dominantEigenvector(H)
    history.push(v)
  }

  return history
}

export function formatVec2(v: Vec2, digits = 6): string {
  return `[${v[0].toFixed(digits)}, ${v[1].toFixed(digits)}]`
}
