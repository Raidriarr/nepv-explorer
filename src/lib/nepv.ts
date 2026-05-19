/** Unit direction in the plane: v = [x, y], ‖v‖ = 1. */
export type Vec2 = readonly [number, number]

/** Symmetric 2×2 matrix H = [[h00, h01], [h01, h11]]. */
export type Mat2 = readonly [readonly [number, number], readonly [number, number]]

export type NepvModelKind = 'simple' | 'twisted'

export function normalize(v: Vec2): Vec2 {
  const n = Math.hypot(v[0], v[1])
  if (n < Number.EPSILON) {
    return [1, 0]
  }
  return [v[0] / n, v[1] / n]
}

/**
 * Simple feedback model:
 * H(v) = [[1 + αx², βxy], [βxy, 2 + αy²]] with v = [x, y].
 * (Unchanged from the original toy NEPv definition.)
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

function matmul2(A: Mat2, B: Mat2): Mat2 {
  const a00 = A[0][0]
  const a01 = A[0][1]
  const a10 = A[1][0]
  const a11 = A[1][1]
  const b00 = B[0][0]
  const b01 = B[0][1]
  const b10 = B[1][0]
  const b11 = B[1][1]
  return [
    [a00 * b00 + a01 * b10, a00 * b01 + a01 * b11],
    [a10 * b00 + a11 * b10, a10 * b01 + a11 * b11],
  ] as const
}

function transpose2(M: Mat2): Mat2 {
  return [
    [M[0][0], M[1][0]],
    [M[0][1], M[1][1]],
  ] as const
}

function rotation2(phi: number): Mat2 {
  const c = Math.cos(phi)
  const s = Math.sin(phi)
  return [
    [c, -s],
    [s, c],
  ] as const
}

/**
 * Twisted operator model:
 * θ = atan2(y, x), φ = twist·θ, D(v) = diag(1 + αx², 2 + βy²),
 * H(v) = R(φ) D(v) R(φ)ᵀ with R the 2D rotation by φ.
 */
export function buildHTwisted(
  v: Vec2,
  alpha: number,
  beta: number,
  twist: number,
): Mat2 {
  const [x, y] = v
  const theta = Math.atan2(y, x)
  const phi = twist * theta
  const D: Mat2 = [
    [1 + alpha * x * x, 0],
    [0, 2 + beta * y * y],
  ] as const
  const R = rotation2(phi)
  const Rt = transpose2(R)
  return matmul2(matmul2(R, D), Rt)
}

export function buildHForModel(
  model: NepvModelKind,
  v: Vec2,
  alpha: number,
  beta: number,
  twist: number,
): Mat2 {
  return model === 'simple'
    ? buildH(v, alpha, beta)
    : buildHTwisted(v, alpha, beta, twist)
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

export type StepMetricsSpec = Readonly<{
  model: NepvModelKind
  alpha: number
  beta: number
  twist: number
}>

export function stepMetricsForHistory(
  history: readonly Vec2[],
  spec: StepMetricsSpec,
): StepMetrics[] {
  const { model, alpha, beta, twist } = spec
  return history.map((v, k) => {
    const norm = vecNorm2(v)
    if (k === 0) {
      const H = buildHForModel(model, v, alpha, beta, twist)
      const eigenvalue = rayleighQuotient(H, v)
      const residual = residualNorm(H, v, eigenvalue)
      return { norm, eigenvalue, residual, change: 0 }
    }
    const vPrev = history[k - 1]
    const H = buildHForModel(model, vPrev, alpha, beta, twist)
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
  /** @default 'simple' */
  model?: NepvModelKind
  alpha: number
  beta: number
  /** Used only when model is 'twisted'. */
  twist?: number
  /** Initial direction; normalized before the first step. */
  v0: Vec2
  /** Number of fixed-point maps v ← top eigenvector of H(v); default 12. */
  iterations?: number
}>

/**
 * One NEPv-style SCF step: build H(v), then replace v by its dominant eigenvector (normalized).
 * Returns [v₀, v₁, …, vₙ] with n = `iterations` (length n + 1).
 */
export function runNepvIterations(params: NepvRunParams): Vec2[] {
  const {
    model = 'simple',
    alpha,
    beta,
    twist = 0,
    v0,
    iterations = 12,
  } = params
  let v = normalize(v0)
  const history: Vec2[] = [v]

  for (let i = 0; i < iterations; i++) {
    const H = buildHForModel(model, v, alpha, beta, twist)
    v = dominantEigenvector(H)
    history.push(v)
  }

  return history
}

export function formatVec2(v: Vec2, digits = 6): string {
  return `[${v[0].toFixed(digits)}, ${v[1].toFixed(digits)}]`
}
