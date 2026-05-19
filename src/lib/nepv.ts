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
