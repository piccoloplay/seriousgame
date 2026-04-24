// ══════════════════════════════════════
//  NERD MODE — patterns.js
//  Regex-based code checker.
//  Input:  codice utente + lista checks dal JSON del livello
//  Output: { status, message?, hint?, matched_regex? }
// ══════════════════════════════════════

/**
 * checks[] entry:
 *   { regex: "...", event: "pass"|"hint", message?, hint? }
 *
 * L'ordine conta: la prima pass che matcha vince.
 * Se nessuna pass matcha, viene restituita la prima hint che matcha.
 * Se nessuna matcha, status = "unknown".
 */
export function checkCode(code, checks) {
  if (!code || typeof code !== 'string') {
    return { status: 'empty' };
  }
  const stripped = stripComments(code);

  // prima passata: cerca pass
  for (const c of checks) {
    if (c.event !== 'pass') continue;
    try {
      const re = new RegExp(c.regex);
      if (re.test(stripped)) {
        return {
          status: 'pass',
          message: c.message || 'Corretto',
          matched_regex: c.regex
        };
      }
    } catch (e) {
      console.warn('Invalid regex in check:', c.regex, e);
    }
  }

  // seconda passata: cerca hint
  for (const c of checks) {
    if (c.event !== 'hint') continue;
    try {
      const re = new RegExp(c.regex);
      if (re.test(stripped)) {
        return {
          status: 'hint',
          hint: c.hint || 'Quasi, ma non è la soluzione attesa.',
          matched_regex: c.regex
        };
      }
    } catch (e) {
      console.warn('Invalid regex in check:', c.regex, e);
    }
  }

  // niente matcha
  return {
    status: 'unknown',
    hint: 'Non riconosco il pattern. Rileggi la traccia e prova diversamente.'
  };
}

/**
 * Rimuove commenti Python (# ...) per evitare che parole chiave
 * nei commenti facciano falsi-match.
 */
function stripComments(code) {
  return code
    .split('\n')
    .map(line => {
      // semplice: taglia dal primo # non dentro una stringa
      let inStr = null;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (inStr) {
          if (ch === inStr && line[i - 1] !== '\\') inStr = null;
        } else {
          if (ch === '"' || ch === "'") inStr = ch;
          else if (ch === '#') return line.slice(0, i);
        }
      }
      return line;
    })
    .join('\n');
}

/**
 * Prova a estrarre l'angolo usato nell'ultimo RY(...) del codice.
 * Ritorna un numero in radianti, o null se non estraibile.
 * Usato per driver animazioni parametriche (livello rotazioni).
 */
export function extractRYAngle(code) {
  const stripped = stripComments(code);
  const match = stripped.match(/qml\.RY\s*\(\s*([^,)]+)/);
  if (!match) return null;
  return evalSimpleAngle(match[1].trim());
}

/**
 * Interpreta espressioni angolari sicure: np.pi, math.pi, numerici,
 * divisioni e moltiplicazioni semplici. NIENTE eval().
 */
export function evalSimpleAngle(expr) {
  if (!expr) return null;
  // normalizza pi
  let s = expr
    .replace(/numpy\.pi/g, 'PI')
    .replace(/np\.pi/g, 'PI')
    .replace(/math\.pi/g, 'PI')
    .replace(/\bpi\b/gi, 'PI')
    .replace(/\s+/g, '');

  // accetta solo: cifre, punto, PI, + - * /, parentesi
  if (!/^[0-9.PI+\-*/()]+$/.test(s)) return null;

  // sostituisci PI con valore numerico
  s = s.replace(/PI/g, Math.PI.toString());

  try {
    // Function è più sicuro di eval ma ancora pericoloso in generale;
    // qui la whitelist regex sopra garantisce solo aritmetica base.
    // eslint-disable-next-line no-new-func
    const val = Function(`"use strict"; return (${s});`)();
    return typeof val === 'number' && isFinite(val) ? val : null;
  } catch (_) {
    return null;
  }
}
