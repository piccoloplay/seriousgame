// ══════════════════════════════════════
//  NERD MODE — statevector.js
//  Utility di display per vettori di stato complessi
//  e conversioni Bloch.
// ══════════════════════════════════════

/**
 * Formatta un componente complesso in stringa leggibile.
 * [re, im] → "0.707+0.000j"  (oppure "0.707" se im≈0)
 */
export function fmtComplex(pair, digits = 3) {
  const [re, im] = pair;
  const r = round(re, digits);
  const i = round(im, digits);
  if (Math.abs(i) < 1e-6) return `${r}`;
  if (Math.abs(r) < 1e-6) return `${i}j`;
  const sign = i >= 0 ? '+' : '';
  return `${r}${sign}${i}j`;
}

/**
 * Formatta un intero statevector [[re,im], ...] in stringa compatta.
 */
export function fmtStatevector(sv, digits = 3) {
  if (!Array.isArray(sv) || sv.length === 0) return '—';
  return '[' + sv.map(c => fmtComplex(c, digits)).join(', ') + ']';
}

/**
 * Formatta probabilità come lista fixed-width.
 */
export function fmtProbs(probs, digits = 3) {
  if (!Array.isArray(probs)) return '—';
  return '[' + probs.map(p => p.toFixed(digits)).join(', ') + ']';
}

/**
 * Calcola lo statevector di un singolo qubit dopo RY(theta) applicato a |0⟩.
 * RY(theta)|0⟩ = cos(θ/2)|0⟩ + sin(θ/2)|1⟩
 */
export function singleQubitRY(theta) {
  const a = Math.cos(theta / 2);
  const b = Math.sin(theta / 2);
  return [[a, 0], [b, 0]];
}

/**
 * Probabilità a partire da uno statevector complesso.
 */
export function probsFromSV(sv) {
  return sv.map(([re, im]) => re * re + im * im);
}

/**
 * Converte (θ, φ) Bloch → vettore unitario 3D.
 * |ψ⟩ = cos(θ/2)|0⟩ + e^{iφ} sin(θ/2)|1⟩
 * punto sulla sfera: (sinθ cosφ, sinθ sinφ, cosθ)
 * (Convenzione standard: |0⟩ = +Z, |1⟩ = -Z, |+⟩ = +X.)
 */
export function blochFromAngles(theta, phi = 0) {
  return [
    Math.sin(theta) * Math.cos(phi),
    Math.sin(theta) * Math.sin(phi),
    Math.cos(theta)
  ];
}

function round(x, digits) {
  if (Math.abs(x) < 10 ** -(digits + 2)) return (0).toFixed(digits);
  return Number(x.toFixed(digits)).toString();
}
