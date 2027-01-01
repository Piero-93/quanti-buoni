import { test } from "node:test";
import assert from "node:assert/strict";
import { calcola, centesimi, quantita, totale, righeSalvate, normalizzaTagli, tagliSalvati, tagliBase, normalizzaMassimo, massimoSalvato, LIMITE_BUONI, MAX_TAGLI, TAGLI, MAX_BUONI } from "./calcola.js";

const migliore = (cent) => calcola(cent)[0];

test("totale zero e sotto il taglio minimo: nessun buono", () => {
  for (const cent of [0, 1, 399]) {
    const m = migliore(cent);
    assert.deepEqual(m.conteggi, [0, 0, 0]);
    assert.equal(m.valore, 0);
    assert.equal(m.resto, cent);
  }
});

test("casi semplici", () => {
  assert.deepEqual(migliore(400).conteggi, [1, 0, 0]);
  assert.deepEqual(migliore(570).conteggi, [0, 1, 0]);
  assert.deepEqual(migliore(800).conteggi, [2, 0, 0]); // 2×4 € e non 1×8 €: più buoni a pari valore
  assert.deepEqual(migliore(970).conteggi, [1, 1, 0]);
});

test("tetto a 8 buoni", () => {
  const m = migliore(10000);
  assert.equal(m.valore, 8 * 800);
  assert.equal(m.buoni, 8);
  assert.equal(m.resto, 10000 - 6400);
});

test("mai sopra il totale, mai oltre 8 buoni, risultati distinti e ordinati", () => {
  for (let cent = 0; cent <= 7000; cent += 10) {
    const r = calcola(cent);
    assert.ok(r.length >= 1);
    const chiavi = new Set(r.map((x) => x.conteggi.join(",")));
    assert.equal(chiavi.size, r.length);
    for (let i = 0; i < r.length; i++) {
      assert.ok(r[i].valore <= cent);
      assert.ok(r[i].buoni <= MAX_BUONI);
      assert.equal(r[i].resto, cent - r[i].valore);
      if (i > 0) assert.ok(r[i - 1].valore >= r[i].valore);
    }
  }
});

test("controllo incrociato con un conteggio indipendente", () => {
  const [a4, a57, a8] = TAGLI;
  for (let cent = 0; cent <= 7000; cent += 10) {
    let meglio = 0;
    for (let a = 0; a <= 8; a++)
      for (let b = 0; a + b <= 8; b++)
        for (let c = 0; a + b + c <= 8; c++) {
          const v = a * a4 + b * a57 + c * a8;
          if (v <= cent && v > meglio) meglio = v;
        }
    assert.equal(migliore(cent).valore, meglio, `totale ${cent}`);
  }
});

test("a parità di valore, più buoni", () => {
  // 1600 = 2x800 = 4x400: deve vincere 4x400
  const m = migliore(1600);
  assert.equal(m.valore, 1600);
  assert.deepEqual(m.conteggi, [4, 0, 0]);
  assert.equal(m.buoni, 4);
});

test("a pari valore nessuna combinazione ha più buoni della prima", () => {
  for (let cent = 0; cent <= 7000; cent += 10) {
    const r = calcola(cent);
    for (const x of r) {
      if (x.valore === r[0].valore) assert.ok(x.buoni <= r[0].buoni);
    }
  }
});

test("centesimi: virgola, punto, vuoti, non validi", () => {
  assert.equal(centesimi("1,99"), 199);
  assert.equal(centesimi("1.99"), 199);
  assert.equal(centesimi("0,10"), 10);
  assert.equal(centesimi("19,99"), 1999);
  assert.equal(centesimi("5"), 500);
  assert.equal(centesimi(",5"), 50);
  assert.equal(centesimi(""), 0);
  assert.equal(centesimi(undefined), 0);
  assert.equal(centesimi("abc"), 0);
  assert.equal(centesimi("-3"), 0);
  assert.equal(centesimi("."), 0);
});

test("quantità: default 1", () => {
  assert.equal(quantita(""), 1);
  assert.equal(quantita(undefined), 1);
  assert.equal(quantita("0"), 1);
  assert.equal(quantita("3"), 3);
});

test("totale senza errori da virgola mobile", () => {
  assert.equal(totale([{ prezzo: "1,99", quantita: "3" }]), 597);
  assert.equal(totale([{ prezzo: "0,10", quantita: "3" }]), 30);
  assert.equal(totale([{ prezzo: "19,99", quantita: "7" }]), 13993);
  assert.equal(totale([{ prezzo: "", quantita: "5" }]), 0);
  assert.equal(totale([{ prezzo: "2,50" }, { prezzo: "1.20", quantita: "2" }]), 490);
  assert.equal(totale([]), 0);
});

test("righeSalvate: valide, rovinate, vuote", () => {
  const ok = righeSalvate(JSON.stringify([{ prezzo: "1,99", quantita: "3", nota: "latte" }]));
  assert.deepEqual(ok, [{ prezzo: "1,99", quantita: "3", nota: "latte" }]);
  assert.deepEqual(righeSalvate('[{"prezzo":"2"}]'), [{ prezzo: "2", quantita: "1", nota: "" }]);
  for (const brutto of [null, "", "non json", "{}", "[]", "[1,null,\"x\"]", '"testo"']) {
    assert.equal(righeSalvate(brutto), null, String(brutto));
  }
});

test("tagli finiti: non si usano mai", () => {
  const senza4 = calcola(800, { attivi: [false, true, true] })[0];
  assert.deepEqual(senza4.conteggi, [0, 0, 1]);
  const senza8 = calcola(1600, { attivi: [true, true, false] })[0];
  assert.equal(senza8.conteggi[2], 0);
  assert.equal(senza8.valore, 1600); // 4 × 4 €
  const solo570 = calcola(2000, { attivi: [false, true, false] })[0];
  assert.deepEqual(solo570.conteggi, [0, 3, 0]); // 3 × 5,70 = 17,10
  const nessuno = calcola(2000, { attivi: [false, false, false] });
  assert.equal(nessuno.length, 1);
  assert.equal(nessuno[0].valore, 0);
  assert.equal(nessuno[0].resto, 2000);
});

test("con tutti i tagli attivi il risultato non cambia", () => {
  for (let cent = 0; cent <= 7000; cent += 70) {
    assert.deepEqual(calcola(cent, { attivi: [true, true, true] }), calcola(cent));
  }
});

test("tagli di partenza", () => {
  assert.deepEqual(tagliBase().map((x) => x.valore), [400, 570, 800]);
  assert.deepEqual(tagliBase().map((x) => x.colore), [0, 1, 2]);
  assert.ok(tagliBase().every((x) => x.attivo));
});

test("normalizzaTagli: ordina, toglie doppioni e valori non validi", () => {
  const r = normalizzaTagli([
    { valore: 1000, attivo: true },
    { valore: 400, attivo: false },
    { valore: 400, attivo: true }, // doppione
    { valore: 0 },
    { valore: -5 },
    { valore: NaN },
    { valore: "abc" },
    null,
    { valore: 99999999 },
  ]);
  assert.deepEqual(r.map((x) => x.valore), [400, 1000]);
  assert.equal(r[0].attivo, false);
});

test("normalizzaTagli: colori sempre diversi, massimo 8 tagli", () => {
  const molti = Array.from({ length: 12 }, (_, i) => ({ valore: (i + 1) * 100, colore: 0 }));
  const r = normalizzaTagli(molti);
  assert.equal(r.length, MAX_TAGLI);
  assert.equal(new Set(r.map((x) => x.colore)).size, MAX_TAGLI);
  // un taglio mantiene il proprio colore se è libero
  const k = normalizzaTagli([{ valore: 500, colore: 5 }, { valore: 300, colore: 5 }]);
  assert.equal(k.find((x) => x.valore === 500).colore, 5);
  assert.notEqual(k.find((x) => x.valore === 300).colore, 5);
});

test("tagliSalvati: validi, vuoti scelti, rovinati", () => {
  const ok = tagliSalvati(JSON.stringify([{ valore: 1000, attivo: false, colore: 3 }]));
  assert.deepEqual(ok, [{ valore: 1000, attivo: false, colore: 3 }]);
  assert.deepEqual(tagliSalvati("[]"), []);
  for (const brutto of [null, "", "x", "{}", '[{"valore":0}]', "[1,2]", '"testo"']) {
    assert.deepEqual(tagliSalvati(brutto), tagliBase(), String(brutto));
  }
});

test("calcola con tagli personalizzati", () => {
  // 10 € e 3 €, massimo 8 buoni: per 23 € il meglio è 2×10 + 1×3
  const r = calcola(2300, { tagli: [1000, 300] })[0];
  assert.deepEqual(r.conteggi, [2, 1]);
  assert.equal(r.valore, 2300);
  // un solo taglio
  assert.deepEqual(calcola(1000, { tagli: [250] })[0].conteggi, [4]);
  // nessun taglio: niente buoni, tutto da pagare
  const v = calcola(1000, { tagli: [] });
  assert.equal(v.length, 1);
  assert.equal(v[0].resto, 1000);
  // 8 tagli diversi non rallentano in modo visibile
  const inizio = Date.now();
  calcola(3777, { tagli: [100, 150, 250, 400, 570, 800, 1000, 1500] });
  assert.ok(Date.now() - inizio < 500);
});

test("massimo di buoni: valori validi, limite, riserva", () => {
  assert.equal(massimoSalvato(null), MAX_BUONI);
  assert.equal(massimoSalvato(""), MAX_BUONI);
  assert.equal(massimoSalvato("x"), MAX_BUONI);
  assert.equal(massimoSalvato("0"), MAX_BUONI);
  assert.equal(massimoSalvato("-3"), MAX_BUONI);
  assert.equal(massimoSalvato("5"), 5);
  assert.equal(massimoSalvato("100"), LIMITE_BUONI);
  assert.equal(normalizzaMassimo("abc", 6), 6); // in modifica: si tiene quello di prima
  assert.equal(normalizzaMassimo("3", 6), 3);
});

test("calcola rispetta il massimo scelto", () => {
  const r = calcola(10000, { max: 3 })[0];
  assert.equal(r.buoni, 3);
  assert.equal(r.valore, 3 * 800);
  assert.equal(calcola(10000, { max: 1 })[0].valore, 800);
  // al massimo di tutto (8 tagli, 12 buoni) il calcolo resta veloce
  const inizio = Date.now();
  calcola(9999, { tagli: [100, 150, 250, 400, 570, 800, 1000, 1500], max: LIMITE_BUONI });
  assert.ok(Date.now() - inizio < 1500, `troppo lento: ${Date.now() - inizio} ms`);
});
