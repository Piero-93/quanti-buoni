// Logica pura dei buoni pasto: niente DOM, si prova con `node --test`.
// Tutti gli importi sono in centesimi interi, per evitare errori sui decimali.

export const TAGLI = [400, 570, 800]; // buoni Edenred da 4,00 / 5,70 / 8,00 €
export const MAX_BUONI = 8; // per ogni spesa
export const MAX_RISULTATI = 4;

/** "1,99" o "1.99" -> 199. Vuoto o non valido -> 0. */
export function centesimi(testo) {
  const pulito = String(testo ?? "").trim().replace(",", ".");
  if (!/^\d*\.?\d*$/.test(pulito) || pulito === "" || pulito === ".") return 0;
  return Math.round(Number(pulito) * 100);
}

/** Quantità: intero >= 1; se manca o non è valida vale 1. */
export function quantita(testo) {
  const n = Number.parseInt(String(testo ?? "").trim(), 10);
  return Number.isFinite(n) && n >= 1 ? n : 1;
}

/** righe: [{ prezzo: "1,99", quantita: "3" }, ...] -> totale in centesimi. */
export function totale(righe) {
  return righe.reduce(
    (somma, r) => somma + centesimi(r.prezzo) * quantita(r.quantita),
    0,
  );
}

/**
 * Le migliori combinazioni di buoni che non superano il totale.
 * Ordine: valore coperto decrescente, poi più buoni (si usano il più possibile).
 * `attivi`: un booleano per taglio, false = quel taglio è finito e non si usa.
 * Ogni risultato: { conteggi: [n per taglio], buoni, valore, resto }.
 */
export function calcola(totaleCent, { tagli = TAGLI, max = MAX_BUONI, attivi } = {}) {
  const candidati = [];

  const prova = (indice, conteggi, buoni, valore) => {
    if (indice === tagli.length) {
      candidati.push({
        conteggi: [...conteggi],
        buoni,
        valore,
        resto: totaleCent - valore,
      });
      return;
    }
    const limite = attivi?.[indice] === false ? 0 : max; // taglio finito: solo 0 buoni
    for (let n = 0; n <= limite && buoni + n <= max; n++) {
      const v = valore + n * tagli[indice];
      if (v > totaleCent) break;
      conteggi.push(n);
      prova(indice + 1, conteggi, buoni + n, v);
      conteggi.pop();
    }
  };
  prova(0, [], 0, 0);

  candidati.sort((a, b) => b.valore - a.valore || b.buoni - a.buoni);
  return candidati.slice(0, MAX_RISULTATI);
}

/** Legge la spesa salvata (JSON). Se è vuota o rovinata restituisce null. */
export function righeSalvate(testo) {
  try {
    const dati = JSON.parse(testo);
    if (!Array.isArray(dati)) return null;
    const righe = dati
      .filter((r) => r && typeof r === "object")
      .map((r) => ({
        prezzo: String(r.prezzo ?? "").slice(0, 20),
        quantita: String(r.quantita ?? "1").slice(0, 4),
        nota: String(r.nota ?? "").slice(0, 60),
      }));
    return righe.length > 0 ? righe : null;
  } catch {
    return null;
  }
}

export const MAX_TAGLI = 8; // quanti tagli diversi si possono tenere
export const COLORI = 8; // colori disponibili per distinguere i tagli
const VALORE_MASSIMO = 100000; // 1000 €: oltre è certamente un errore di battitura

/** I tre tagli Edenred di partenza. */
export const tagliBase = () => TAGLI.map((valore, colore) => ({ valore, attivo: true, colore }));

/**
 * Ripulisce una lista di tagli { valore (centesimi), attivo, colore }:
 * toglie valori non validi e doppioni, ordina dal più piccolo, dà a ognuno un colore diverso.
 */
export function normalizzaTagli(bozza) {
  const visti = new Set();
  const lista = [];
  for (const t of bozza) {
    const valore = Math.round(Number(t?.valore));
    if (!Number.isFinite(valore) || valore <= 0 || valore > VALORE_MASSIMO || visti.has(valore)) continue;
    visti.add(valore);
    lista.push({ valore, attivo: t.attivo !== false, colore: Number.isInteger(t.colore) ? t.colore : -1 });
    if (lista.length === MAX_TAGLI) break;
  }
  const usati = new Set();
  for (const t of lista) {
    if (t.colore >= 0 && t.colore < COLORI && !usati.has(t.colore)) usati.add(t.colore);
    else t.colore = -1;
  }
  for (const t of lista) {
    if (t.colore >= 0) continue;
    let libero = 0;
    while (usati.has(libero)) libero++;
    t.colore = libero;
    usati.add(libero);
  }
  return lista.sort((a, b) => a.valore - b.valore);
}

/** Legge i tagli salvati (JSON). Se mancano o sono rovinati: i tre di partenza. */
export function tagliSalvati(testo) {
  try {
    const dati = JSON.parse(testo);
    if (Array.isArray(dati)) {
      const lista = normalizzaTagli(dati);
      if (lista.length > 0 || dati.length === 0) return lista; // lista vuota scelta dall'utente
    }
  } catch {
    // si usano quelli di partenza
  }
  return tagliBase();
}

export const LIMITE_BUONI = 12; // tetto al massimo personalizzabile: oltre le combinazioni crescono troppo

/** Massimo di buoni per spesa: intero da 1 a LIMITE_BUONI, altrimenti il valore di riserva. */
export function normalizzaMassimo(valore, riserva = MAX_BUONI) {
  const n = Number.parseInt(String(valore ?? "").trim(), 10);
  if (!Number.isFinite(n) || n < 1) return riserva;
  return Math.min(n, LIMITE_BUONI);
}

/** Legge il massimo salvato (testo). Se manca o è rovinato: 8. */
export function massimoSalvato(testo) {
  return normalizzaMassimo(testo, MAX_BUONI);
}
