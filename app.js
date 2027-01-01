import {
  calcola, centesimi, quantita, totale, righeSalvate, normalizzaTagli, tagliSalvati, tagliBase, normalizzaMassimo, massimoSalvato,
  MAX_BUONI, LIMITE_BUONI, MAX_TAGLI,
} from "./calcola.js?v=6";

const righeEl = document.getElementById("righe");
const totaleEl = document.getElementById("totale");
const risultatiEl = document.getElementById("risultati");
const tagliEl = document.getElementById("tagli");

/** Stato: una lista di { prezzo, quantita } come testo digitato. */
let righe = [];

/** I buoni che si hanno: { valore (centesimi), attivo, colore }. Modificabili, salvati sul telefono. */
let tagli = tagliBase();

/** Massimo di buoni per spesa (8 di partenza), modificabile e salvato. */
let massimo = MAX_BUONI;

const euro = (cent) =>
  (cent / 100).toLocaleString("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";

function nuovaRiga() {
  return { prezzo: "", quantita: "1", nota: "" };
}

function costruisciRighe() {
  righeEl.replaceChildren();
  righe.forEach((riga, i) => {
    const el = document.createElement("div");
    el.className = "riga";
    el.innerHTML = `
      <input type="text" inputmode="decimal" enterkeyhint="next" autocomplete="off" placeholder="Prezzo" aria-label="Prezzo" data-campo="prezzo">
      <div class="stepper">
        <button type="button" data-azione="meno" aria-label="Diminuisci quantità">−</button>
        <input type="text" inputmode="numeric" enterkeyhint="next" autocomplete="off" aria-label="Quantità" data-campo="quantita">
        <button type="button" data-azione="piu" aria-label="Aumenta quantità">+</button>
      </div>
      <button type="button" class="togli" data-azione="togli" aria-label="Togli articolo">×</button>
      <input type="text" class="nota" autocomplete="off" maxlength="60" placeholder="Nota" enterkeyhint="next" aria-label="Nota" data-campo="nota">
      <output class="sub"></output>`;
    el.querySelector('[data-campo="prezzo"]').value = riga.prezzo;
    el.querySelector('[data-campo="quantita"]').value = riga.quantita;
    el.querySelector('[data-campo="nota"]').value = riga.nota;
    el.dataset.indice = String(i);
    righeEl.append(el);
  });
  aggiorna();
}

function aggiorna() {
  righeEl.querySelectorAll(".riga").forEach((el) => {
    const r = righe[Number(el.dataset.indice)];
    const q = quantita(r.quantita);
    const sub = centesimi(r.prezzo) * q;
    el.querySelector(".sub").textContent = sub > 0 && q > 1 ? `${q} × ${euro(centesimi(r.prezzo))} = ${euro(sub)}` : "";
  });

  try { localStorage.setItem("spesa", JSON.stringify(righe)); } catch {}

  const tot = totale(righe);
  totaleEl.textContent = euro(tot);
  mostraRisultati(tot);
}

const chipHtml = (conteggi) =>
  conteggi
    .map((n, k) => (n > 0 ? `<span class="chip t${tagli[k].colore}"><b>${n}</b> × ${euro(tagli[k].valore)}</span>` : ""))
    .join("") || '<span class="chip nessuno">Nessun buono</span>';

const formula = (conteggi) =>
  conteggi
    .map((n, k) => (n > 0 ? `<span>${n}×${euro(tagli[k].valore).replace(",00", "").replace(" €", "")}</span>` : ""))
    .filter(Boolean)
    .join(" + ") || "Nessun buono";

const nBuoni = (n) => `${n} ${n === 1 ? "buono" : "buoni"}`;

/** Corpo di una combinazione: buoni da dare, valore coperto, quanto resta da pagare. */
const corpo = (ris) => `
  <div class="chips">${chipHtml(ris.conteggi)}</div>
  <dl>
    <div><dt>Buoni</dt><dd>${euro(ris.valore)}</dd></div>
    <div class="resto"><dt>Da pagare</dt><dd>${euro(ris.resto)}</dd></div>
  </dl>`;

function mostraRisultati(tot) {
  risultatiEl.replaceChildren();
  if (tot <= 0) {
    risultatiEl.innerHTML = `<p class="vuoto">Nella scheda Spesa scrivi il prezzo di un articolo.</p>`;
    return;
  }
  const [migliore, ...altre] = calcola(tot, { tagli: tagli.map((t) => t.valore), attivi: tagli.map((t) => t.attivo), max: massimo });

  risultatiEl.innerHTML = `
    <article class="hero">
      <div class="titolo"><span class="badge">Migliore</span><span>${nBuoni(migliore.buoni)} su ${massimo}</span></div>
      ${corpo(migliore)}
    </article>`;

  if (altre.length > 0) {
    const blocco = document.createElement("div");
    blocco.className = "alternative";
    blocco.innerHTML = "<h2>Altre combinazioni</h2>";
    altre.forEach((ris) => {
      const d = document.createElement("details");
      d.className = "alt";
      d.name = "alt"; // se ne apre una sola alla volta
      d.innerHTML = `
        <summary><span class="formula">${formula(ris.conteggi)}</span><span class="piu">da pagare ${euro(ris.resto)}</span></summary>
        <div class="apertura">
          <div class="titolo"><span>${nBuoni(ris.buoni)}</span></div>
          ${corpo(ris)}
        </div>`;
      blocco.append(d);
    });
    risultatiEl.append(blocco);
  }
}

const salvaTagli = () => {
  try { localStorage.setItem("buoni", JSON.stringify(tagli)); } catch {}
};

function costruisciTagli() {
  tagliEl.replaceChildren();
  if (tagli.length === 0) {
    tagliEl.innerHTML = '<span class="nessuno-tagli">Nessuno: tocca Modifica</span>';
    return;
  }
  tagli.forEach((t, k) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = `taglio t${t.colore}`;
    b.dataset.taglio = String(k);
    b.setAttribute("aria-pressed", String(t.attivo));
    b.textContent = euro(t.valore);
    tagliEl.append(b);
  });
}

tagliEl.addEventListener("click", (e) => {
  const k = e.target.closest("[data-taglio]")?.dataset.taglio;
  if (k === undefined) return;
  tagli[k].attivo = !tagli[k].attivo;
  salvaTagli();
  costruisciTagli();
  aggiorna();
});

// --- Modifica dei buoni: si lavora su una bozza, che vale solo se si preme Salva
const editorEl = document.getElementById("editor");
const editorRigheEl = document.getElementById("editor-righe");
const aggiungiTaglioEl = document.getElementById("editor-aggiungi");
const massimoEl = document.getElementById("editor-massimo");
let bozza = []; // { testo, attivo, colore }

const comeTesto = (cent) => (cent % 100 === 0 ? String(cent / 100) : (cent / 100).toFixed(2).replace(".", ","));

function costruisciEditor() {
  editorRigheEl.replaceChildren();
  bozza.forEach((b, i) => {
    const r = document.createElement("div");
    r.className = "riga-taglio";
    r.dataset.indice = String(i);
    r.innerHTML = `
      <span class="pallino ${b.colore >= 0 ? `t${b.colore}` : ""}"></span>
      <input type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" placeholder="0,00" aria-label="Valore del buono in euro">
      <span class="euro">€</span>
      <button type="button" class="togli" data-azione="togli" aria-label="Togli questo buono">×</button>`;
    r.querySelector("input").value = b.testo;
    editorRigheEl.append(r);
  });
  aggiungiTaglioEl.disabled = bozza.length >= MAX_TAGLI;
}

document.getElementById("modifica-tagli").addEventListener("click", () => {
  bozza = tagli.map((t) => ({ testo: comeTesto(t.valore), attivo: t.attivo, colore: t.colore }));
  massimoEl.value = String(massimo);
  costruisciEditor();
  editorEl.showModal();
});

editorRigheEl.addEventListener("input", (e) => {
  bozza[Number(e.target.closest(".riga-taglio").dataset.indice)].testo = e.target.value;
});
editorEl.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target.matches("input")) { e.preventDefault(); e.target.blur(); } // niente invio del modulo per sbaglio
});
document.querySelector(".riga-massimo").addEventListener("click", (e) => {
  const azione = e.target.closest("[data-azione]")?.dataset.azione;
  if (!azione) return;
  const n = normalizzaMassimo(massimoEl.value, massimo) + (azione === "piu" ? 1 : -1);
  massimoEl.value = String(Math.min(LIMITE_BUONI, Math.max(1, n)));
});
editorRigheEl.addEventListener("click", (e) => {
  if (e.target.closest("[data-azione='togli']")) {
    bozza.splice(Number(e.target.closest(".riga-taglio").dataset.indice), 1);
    costruisciEditor();
  }
});
aggiungiTaglioEl.addEventListener("click", () => {
  bozza.push({ testo: "", attivo: true, colore: -1 });
  costruisciEditor();
  editorRigheEl.lastElementChild.querySelector("input").focus();
});
document.getElementById("editor-ripristina").addEventListener("click", () => {
  bozza = tagliBase().map((t) => ({ testo: comeTesto(t.valore), attivo: true, colore: t.colore }));
  massimoEl.value = String(MAX_BUONI);
  costruisciEditor();
});
editorEl.addEventListener("close", () => {
  if (editorEl.returnValue === "salva") {
    tagli = normalizzaTagli(bozza.map((b) => ({ valore: centesimi(b.testo), attivo: b.attivo, colore: b.colore })));
    massimo = normalizzaMassimo(massimoEl.value, massimo);
    salvaTagli();
    try { localStorage.setItem("massimo", String(massimo)); } catch {}
    costruisciTagli();
    aggiorna();
  }
  editorEl.returnValue = "";
});
editorEl.addEventListener("click", (e) => {
  if (e.target === editorEl) editorEl.close("annulla"); // tocco fuori dalla scheda
});

/** Schede Spesa / Buoni: il contenuto resta nella pagina, si nasconde solo l'altra. */
function vaiA(nome) {
  document.querySelectorAll("[data-scheda]").forEach((b) => {
    b.setAttribute("aria-selected", String(b.dataset.scheda === nome));
  });
  document.getElementById("pannello-spesa").hidden = nome !== "spesa";
  document.getElementById("pannello-buoni").hidden = nome !== "buoni";
  window.scrollTo(0, 0);
}
document.querySelector(".schede").addEventListener("click", (e) => {
  const nome = e.target.closest("[data-scheda]")?.dataset.scheda;
  if (nome) vaiA(nome);
});

/** Tiene sempre una riga vuota in fondo, così si può continuare a scrivere. */
function assicuraRigaVuota() {
  const ultima = righe[righe.length - 1];
  if (!ultima || ultima.prezzo.trim() !== "") {
    righe.push(nuovaRiga());
    return true;
  }
  return false;
}

righeEl.addEventListener("input", (e) => {
  const campo = e.target.dataset.campo;
  if (!campo) return;
  const i = Number(e.target.closest(".riga").dataset.indice);
  righe[i][campo] = e.target.value;
  if (assicuraRigaVuota()) {
    // aggiungo solo la nuova riga in fondo, senza ricostruire (si perderebbe il fuoco)
    const el = righeEl.lastElementChild.cloneNode(true);
    el.dataset.indice = String(righe.length - 1);
    el.querySelector('[data-campo="prezzo"]').value = "";
    el.querySelector('[data-campo="quantita"]').value = "1";
    el.querySelector('[data-campo="nota"]').value = "";
    el.querySelector(".sub").textContent = "";
    righeEl.append(el);
  }
  aggiorna();
});

// Invio: passa al prezzo della riga dopo; sull'ultima chiude la tastiera
righeEl.addEventListener("keydown", (e) => {
  if (e.key !== "Enter" || !e.target.matches("input")) return;
  e.preventDefault();
  const i = Number(e.target.closest(".riga").dataset.indice);
  const prossimo = righeEl.querySelector(`.riga[data-indice="${i + 1}"] [data-campo="prezzo"]`);
  if (prossimo) prossimo.focus();
  else e.target.blur();
});

righeEl.addEventListener("click", (e) => {
  const azione = e.target.closest("[data-azione]")?.dataset.azione;
  if (!azione) return;
  const i = Number(e.target.closest(".riga").dataset.indice);
  if (azione === "togli") {
    righe.splice(i, 1);
    if (righe.length === 0) righe.push(nuovaRiga());
    costruisciRighe();
    return;
  }
  const q = quantita(righe[i].quantita) + (azione === "piu" ? 1 : -1);
  righe[i].quantita = String(Math.max(1, q));
  e.target.closest(".riga").querySelector('[data-campo="quantita"]').value = righe[i].quantita;
  aggiorna();
});

document.getElementById("aggiungi").addEventListener("click", () => {
  if (righe[righe.length - 1].prezzo.trim() !== "") righe.push(nuovaRiga());
  costruisciRighe();
  righeEl.lastElementChild.querySelector('[data-campo="prezzo"]').focus();
});

const confermaEl = document.getElementById("conferma");

function azzeraSpesa() {
  righe = [nuovaRiga()];
  costruisciRighe();
  vaiA("spesa");
  righeEl.querySelector('[data-campo="prezzo"]').focus();
}

document.getElementById("nuova").addEventListener("click", () => {
  const haDati = righe.some((r) => r.prezzo.trim() || r.nota.trim() || quantita(r.quantita) !== 1);
  if (haDati) confermaEl.showModal();
  else azzeraSpesa(); // niente da perdere, niente domanda
});
confermaEl.addEventListener("close", () => {
  if (confermaEl.returnValue === "ok") azzeraSpesa();
  confermaEl.returnValue = "";
});
confermaEl.addEventListener("click", (e) => {
  if (e.target === confermaEl) confermaEl.close("annulla"); // tocco fuori dalla scheda
});

/** Tema chiaro/scuro: segue il telefono finché non si tocca il bottone, poi si ricorda la scelta. */
const SOLE = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
const LUNA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>';
const scuroSistema = window.matchMedia("(prefers-color-scheme: dark)");
const bottoneTema = document.getElementById("tema");

function temaAttuale() {
  return document.documentElement.dataset.tema || (scuroSistema.matches ? "scuro" : "chiaro");
}

function mostraTema() {
  const scuro = temaAttuale() === "scuro";
  bottoneTema.innerHTML = scuro ? SOLE : LUNA; // l'icona dice cosa si ottiene toccando
  bottoneTema.setAttribute("aria-label", scuro ? "Passa al tema chiaro" : "Passa al tema scuro");
  document.querySelector('meta[name="theme-color"]').content = scuro ? "#101512" : "#ffffff";
}

bottoneTema.addEventListener("click", () => {
  const nuovo = temaAttuale() === "scuro" ? "chiaro" : "scuro";
  document.documentElement.dataset.tema = nuovo;
  try { localStorage.setItem("tema", nuovo); } catch {}
  mostraTema();
});
scuroSistema.addEventListener("change", mostraTema);
mostraTema();

try {
  righe = righeSalvate(localStorage.getItem("spesa")) ?? [nuovaRiga()];
} catch {
  righe = [nuovaRiga()];
}
assicuraRigaVuota();
try { tagli = tagliSalvati(localStorage.getItem("buoni")); } catch {}
try { massimo = massimoSalvato(localStorage.getItem("massimo")); } catch {}
costruisciTagli();
costruisciRighe();

// Uso senza rete (solo su HTTPS o localhost)
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
