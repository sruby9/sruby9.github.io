/* Propojení logiky, obrazu, zvuku a ovládání. */
{
  const $ = id => document.getElementById(id);
  const T = TEXTY, koren = $('hra'), S = CONFIG.segra;
  const klid = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ladit = new URLSearchParams(location.search).has('debug');
  const cislo = n => n.toFixed(1).replace('.', ',');
  const nahodny = a => a[Math.floor(Math.random() * a.length)];

  let faze = 'uvod';       // uvod | hra | nacapani | vysledek | konec | vyhra
  let stoji = false;       // pauza
  let hra = null;
  /* postup, rekordy a nastavení; bez úložiště se hraje dál, jen se nic nepamatuje */
  const KLIC = 'segra-jde';
  const ulozeno = { odemceno: 0, rekordy: {}, zvyky: undefined, vlnky: true, umi: [] };
  try { const u = JSON.parse(localStorage.getItem(KLIC)); if (u && typeof u === 'object') Object.assign(ulozeno, u); } catch { /* soukromý režim */ }
  function uloz() { try { localStorage.setItem(KLIC, JSON.stringify(ulozeno)); } catch { /* soukromý režim */ } }
  const nekonecna = () => CONFIG.noci[cislNoc].piva === Infinity;
  const posledniNoc = CONFIG.noci.length - 1;
  if (ulozeno.rekordy.svatek) ulozeno.odemceno = posledniNoc; // kdo dohrál dřív, má nekonečnou noc taky
  ulozeno.odemceno = Math.max(0, Math.min(posledniNoc, ulozeno.odemceno | 0));
  let cislNoc = ulozeno.odemceno;
  let cte = 0;             // kolik událostí logiky už je zpracováno
  let cas = 0, odNacapani = 0, posledniLok = 0, vyprask = false;
  let konecT = 0, konecKrok = 0; // závěrečná scéna po poslední noci
  let zhaslo = false;      // výpadek proudu už proběhl
  let dopito = 0;          // celých piv v téhle noci
  let vlnky = ulozeno.vlnky;
  let napovedaHotova = ulozeno.umi.includes('zaklad'), radaDo = 0;
  function umi(co) { if (!ulozeno.umi.includes(co)) { ulozeno.umi.push(co); uloz(); } }
  let prace = 'notebook';
  // vyhlazené hodnoty pro obraz
  let obr = novyObraz();
  function novyObraz() { return { L: novaKridla(), P: novaKridla(), pije: 0, praceK: 0, blizkost: 0, pena: 0, krk: 1, padl: 0 }; }
  function novaKridla() { return { otevreno: 0, klika: 0, stin: 0, oci: 0, pohled: 0, vicka: 1, postava: false }; }

  /* ---------- texty ---------- */
  const dosad = t => t.replace('{napoj}', CONFIG.napoj.nazev).replace('{NAPOJ}', CONFIG.napoj.tlacitko);
  $('uvod').querySelector('h1').textContent = T.nazev;
  $('podtitul').textContent = T.podtitul;
  $('start').textContent = T.start;
  $('sluchatka').textContent = T.sluchatka;
  $('klavesy').textContent = dosad(T.klavesy);
  $('uvod').querySelector('label span').textContent = T.vlnka;
  $('tlPivo').querySelector('b').textContent = CONFIG.napoj.tlacitko;
  $('tlDelam').querySelector('b').textContent = T.delam;
  let hlaska = T.hlavniHlaska, dalsiHlasky = [];
  $('znovu').textContent = T.vysledek.znovu;
  $('znovuVyhra').textContent = T.vyhra.znovu;
  $('pauza').querySelector('h2').textContent = T.pauza.nadpis;
  $('pauza').querySelector('p').textContent = T.pauza.text;
  for (const b of document.querySelectorAll('.zpet')) { b.textContent = T.zpet; b.addEventListener('click', doMenu); }
  $('noci').setAttribute('aria-label', T.vyberNoc);
  $('vlnka').checked = vlnky;
  $('pauzaTl').setAttribute('aria-label', T.pauzaTlacitko);
  Scena.nastavNapoj(CONFIG.napoj);
  koren.style.setProperty('--obal', CONFIG.napoj.barvaObalu);

  function ukazNoci() {
    $('noci').replaceChildren(...CONFIG.noci.map((n, i) => {
      const b = document.createElement('button'), t = T.noci[n.id];
      b.type = 'button'; b.textContent = t.zkratka; b.disabled = i > ulozeno.odemceno;
      b.setAttribute('aria-label', b.disabled ? `${t.nadpis}, ${T.zamceno}` : t.nadpis);
      b.setAttribute('aria-pressed', i === cislNoc);
      b.addEventListener('click', () => { cislNoc = i; ukazNoci(); });
      return b;
    }));
  }
  function doMenu() {
    Zvuk.zmlkni(); Zvuk.umlc();
    hra = null; pustVse(); zvi(null); pauza(false); $('hlaska').classList.remove('je');
    konecT = 0; koren.classList.remove('poKonci'); obr = novyObraz(); ukazNoci(); nastavFazi('uvod');
  }
  function nastavFazi(f) { faze = f; koren.dataset.faze = f; }
  function rada(text, doba = 0) {
    if (text) $('napoveda').textContent = text;
    $('napoveda').classList.toggle('je', !!text);
    radaDo = doba ? cas + doba : Infinity;
  }

  /* ---------- průběh ---------- */
  function zacniNoc(n = cislNoc) {
    cislNoc = n;
    const noc = CONFIG.noci[n];
    Zvuk.odemkni(); Zvuk.zmlkni(); Zvuk.obnov(); Zvuk.zastavPozadi(); Zvuk.spustPozadi(); Zvuk.plechovka(); zhaslo = false; konecT = 0; koren.classList.remove('poKonci');
    hra = vytvorHru(CONFIG, noc, Math.random, ulozeno.zvyky);
    $('tlPivo').querySelector('.krk').hidden = !noc.krknuti;
    cte = 0; posledniLok = 0;
    obr = novyObraz(); obr.pena = 1;
    $('noc').textContent = T.noci[noc.id].nadpis;
    $('zasoba').replaceChildren(...Array.from({ length: noc.piva === Infinity ? 1 : noc.piva }, () => document.createElement('i')));
    dopito = 0; ukazZasobu();
    $('hlaska').classList.remove('je');
    pustVse(); pauza(false); nastavFazi('hra');
    if (noc.napoveda && !napovedaHotova) { rada(dosad(T.napoveda.pij)); zvi('pivo'); } else { rada(noc.proud && T.noci[noc.id].uvod || '', 4.5); zvi(null); }
  }
  function ukazZasobu() {
    if (nekonecna()) {
      let b = $('zasoba').querySelector('b');
      if (!b) $('zasoba').append(b = document.createElement('b'));
      b.textContent = `${dopito}×`;
      $('zasoba').setAttribute('aria-label', T.vypitoPlechovek.replace('{n}', dopito));
      return;
    }
    [...$('zasoba').children].forEach((el, i) => el.classList.toggle('prazdna', i >= hra.piva - dopito));
    $('zasoba').setAttribute('aria-label', T.zasoba.replace('{n}', hra.piva - dopito));
  }
  function zvi(co) { $('tlPivo').classList.toggle('zve', co === 'pivo'); $('tlDelam').classList.toggle('zve', co === 'delam'); }

  function zpracuj(u) {
    const uci = CONFIG.noci[cislNoc].napoveda && !napovedaHotova, N = T.napoveda;
    switch (u.typ) {
      case 'krok':
        Zvuk.krok(u.x, u.y);
        Scena.vlna(u.x, Math.min(1, 3.4 / Math.hypot(u.x, u.y)) ** 1.6 * Math.min(1, Math.abs(u.x) / 2));
        break;
      case 'bliziSe': if (uci) { rada(u.strana === 'L' ? N.vlevo : N.vpravo); zvi(null); } break;
      case 'klika': Zvuk.klika(u.strana); Scena.vlna(u.strana === 'L' ? -1 : 1, 1, 'klika'); if (uci) { rada(N.klika); zvi('delam'); } break;
      case 'otevreni': Zvuk.vrzani(u.strana, true); if (uci) rada(N.drz); break;
      case 'zavreni':
        Zvuk.vrzani(u.strana, false);
        if (uci) { rada(N.pryc, 2.5); zvi(null); napovedaHotova = true; umi('zaklad'); }
        break;
      case 'zacatekPrace': prace = nahodny(Scena.prace.filter(p => p !== prace)); if (!uci && cas > radaDo - .1) rada(T.prace[prace], 1.4); break;
      case 'zastavila': Zvuk.zastaveni(u.strana); Scena.vlna(u.strana === 'L' ? -1 : 1, .8); break;
      case 'krknuti': Zvuk.krknuti(); obr.krk = 0; rada(T.udalosti.krknuti, 1.6); if (navigator.vibrate) navigator.vibrate(60); break;
      case 'vycerpan': rada(T.udalosti.vycerpan, 1.6); if (navigator.vibrate) navigator.vibrate([30, 40, 30]); break;
      case 'volani': Zvuk.zavolej(T.volaniNahlas); rada(T.udalosti.volani, 2); break;
      case 'nacapan': nacapan(u); break;
      case 'vyhra': vyhra(); break;
    }
  }

  // Poprvé hlavní hláška vždy, potom z poloviny; zbytek se střídá, dokud se nevystřídají všechny.
  function vyberHlasku() {
    if (!ulozeno.umi.includes('hlaska')) { umi('hlaska'); return T.hlavniHlaska; }
    if (Math.random() < CONFIG.hlavniHlaska) return T.hlavniHlaska;
    if (!dalsiHlasky.length) dalsiHlasky = T.dalsiHlasky.map(h => [Math.random(), h]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    return dalsiHlasky.pop();
  }
  function kolikVypil() { // nekonečná noc: místo zbytku počítáme vypité
    const V = T.vysledek, id = CONFIG.noci[cislNoc].id, vypil = Math.floor(hra.vypito * 10) / 10, drive = ulozeno.rekordy[id] || 0;
    if (vypil > drive) ulozeno.rekordy[id] = vypil;
    return [[V.vypito, `${cislo(vypil)} ${CONFIG.napoj.genitiv}`], [V.rekord, vypil > drive ? V.novyRekord : `${cislo(drive)} ${CONFIG.napoj.genitiv}`]];
  }
  function nacapan(u) {
    hlaska = vyberHlasku(); $('hlaska').textContent = hlaska;
    nastavFazi('nacapani'); odNacapani = 0; vyprask = false; pustVse(); zvi(null);
    Zvuk.umlc();
    const p = hra.posledni, V = T.vysledek;
    const radky = [
      ...nekonecna() ? kolikVypil() : [[V.zbyvalo, `${cislo(Math.max(.1, hra.piva - hra.vypito))} ${CONFIG.napoj.genitiv}`]],
      [V.vydrzel, `${Math.round(hra.cas)} s`],
      [V.trest, nahodny(T.tresty)],
    ];
    $('vysledek').querySelector('dl').replaceChildren(...radky.flatMap(([a, b]) => {
      const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = a; dd.textContent = b; return [dt, dd];
    }));
    $('proc').textContent = [
      u.strana === 'L' ? V.proc.zleva : V.proc.zprava,
      p.druhy ? V.proc.navrat
        : p.finta === 'ticho' ? `${V.proc.kroky.split(',')[0].replace('{s}', cislo(p.krokyDo - p.krokyOd))}. ${V.proc.ticho.replace('{s}', cislo(p.klika - p.krokyDo))}`
          : V.proc.kroky.replace('{s}', cislo(p.klika - p.krokyOd)),
      { pije: V.proc.pil, valise: V.proc.valel, prechod: V.proc.pozde, vycerpan: V.proc.vycerpan }[u.rezim],
      cehoSiVsimla(),
    ].filter(Boolean).join(' ');
    ulozeno.zvyky = hra.zvyky; uloz();
  }
  function cehoSiVsimla() { // jen noc, ve které podle zvyků opravdu hraje
    if (!CONFIG.noci[cislNoc].ucise) return '';
    const z = hra.zvyky, [co, sila] = [['brzyPije', z.brzyPije], ['brzySchova', z.brzySchova], ['pozdeSchova', 1 - z.brzySchova]].sort((a, b) => b[1] - a[1])[0];
    return sila > .75 ? T.zvyky[co] : '';
  }
  function posunNacapani(dt) {
    const N = CONFIG.nacapani, pred = odNacapani; odNacapani += dt;
    if (odNacapani < N.ticho) return;
    if (!vyprask) {
      vyprask = true; Zvuk.leknuti(); $('hlaska').classList.add('je');
      if (navigator.vibrate) navigator.vibrate([90, 40, 220]);
    }
    const hlasit = N.ticho + 0.35;
    if (pred < hlasit && odNacapani >= hlasit) hlaska === T.hlavniHlaska ? Zvuk.rekni(hlaska) : Zvuk.promluv(hlaska);
    if (faze === 'nacapani' && odNacapani >= N.ticho + N.vysledekPo) nastavFazi('vysledek');
  }
  /* Závěr: segra přijde, sedne si vedle a otevře si taky. [čas, co se stane] */
  const K = Scena.KONEC, zprava = x => { Zvuk.krok(x, 1); Scena.vlna(x, .6); };
  const scenar = [
    [1.5, () => zprava(7)], [2, () => zprava(6)], [2.5, () => zprava(5)], [2.9, () => zprava(3.6)],
    [3.4, () => { Zvuk.klika('P'); Scena.vlna(1, 1, 'klika'); }],
    [4.1, () => Zvuk.vrzani('P', true)],
    [4.8, () => { rada(T.konec.milane, 1.2); Zvuk.promluv(T.konec.milaneNahlas); }],
    [K.pruchod, () => Zvuk.krok(3, 1)], [K.pruchod + .4, () => Zvuk.krok(1.8, 1)], [K.pruchod + .75, () => Zvuk.vrzani('P', false)],
    [K.nohy, () => { Zvuk.zuchnuti(); rada(T.konec.posun, 1.2); Zvuk.promluv(T.konec.posunNahlas); }],
    [K.jeji, () => Zvuk.plechovka()], [K.jeho, () => Zvuk.plechovka()],
    [K.cink, () => { Zvuk.cinknuti(); if (navigator.vibrate) navigator.vibrate(40); }],
    [K.gol, () => Zvuk.gol()],
    [K.titulek, () => { koren.classList.add('poKonci'); nastavFazi('vyhra'); }],
  ];
  function posunKonec(dt) {
    konecT += dt;
    while (faze === 'konec' && konecKrok < scenar.length && konecT >= scenar[konecKrok][0]) scenar[konecKrok++][1]();
    Zvuk.tikej(dt, konecT > 1.5 && konecT < K.nohy ? .9 : 0);
  }

  function vyhra() {
    const posledni = !!CONFIG.noci[cislNoc].finale;
    nastavFazi(posledni ? 'konec' : 'vyhra'); pustVse(); zvi(null); rada(''); Zvuk.vydech();
    if (posledni) { konecT = .001; konecKrok = 0; } else Zvuk.zastavPozadi();
    const id = CONFIG.noci[cislNoc].id, t = T.noci[id], s = Math.round(hra.cas), drive = ulozeno.rekordy[id], dalsi = cislNoc < posledniNoc;
    if (!drive || s < drive) ulozeno.rekordy[id] = s;
    ulozeno.odemceno = Math.max(ulozeno.odemceno, Math.min(posledniNoc, cislNoc + 1));
    ulozeno.zvyky = hra.zvyky; uloz();
    $('vyhra').querySelector('h2').textContent = t.vyhra;
    $('dovetek').textContent = t.dovetek;
    $('casVyhry').textContent = (!drive ? T.vyhra.cas : s < drive ? T.vyhra.rekord : T.vyhra.nejlepsi).replace('{s}', s).replace('{r}', drive);
    $('dal').hidden = !dalsi; $('dal').textContent = t.dal || '';
  }

  /* ---------- pauza ---------- */
  function pauza(zap) {
    stoji = zap && faze === 'hra'; koren.classList.toggle('stoji', stoji);
    if (stoji) Zvuk.uspi(); else if (!document.hidden) Zvuk.probud();
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (faze === 'hra') pauza(true); else Zvuk.uspi(); Zvuk.zmlkni(); }
    else if (!stoji) Zvuk.probud();
  });
  addEventListener('blur', () => { if (faze === 'hra') pauza(true); });
  $('pauzaTl').addEventListener('click', () => pauza(true));

  /* ---------- ovládání ---------- */
  const prsty = { pivo: new Set(), delam: new Set() }, tlac = { pivo: $('tlPivo'), delam: $('tlDelam') };
  function stisk(co, id) {
    if (faze !== 'hra') return;
    // Po pauze platí stav, ve kterém hra stála, dokud hráč nestiskne tlačítko.
    if (stoji) { hra.pustVse(); prsty.pivo.clear(); prsty.delam.clear(); pauza(false); }
    if (!prsty[co].size || hra.milda.drzi.at(-1) !== co) hra.stiskni(co);
    prsty[co].add(id); ukazStisk();
  }
  function uvolni(co, id) {
    if (!prsty[co].delete(id)) return;
    if (!prsty[co].size && hra && !stoji) hra.pust(co);
    ukazStisk();
  }
  function pustVse() { prsty.pivo.clear(); prsty.delam.clear(); if (hra) hra.pustVse(); ukazStisk(); }
  function ukazStisk() { for (const k in tlac) tlac[k].classList.toggle('drzi', prsty[k].size > 0); }
  for (const co in tlac) {
    const el = tlac[co];
    el.addEventListener('pointerdown', e => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch { /* prst už je pryč */ } stisk(co, e.pointerId); });
    for (const typ of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(typ, e => uvolni(co, e.pointerId));
    el.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
  }
  const klavesa = { KeyA: 'pivo', KeyD: 'delam' };
  addEventListener('keydown', e => {
    if (klavesa[e.code] && !e.repeat) stisk(klavesa[e.code], e.code);
    if (e.code === 'Escape' && faze === 'hra') pauza(true);
  });
  addEventListener('keyup', e => { if (klavesa[e.code]) uvolni(klavesa[e.code], e.code); });
  for (const typ of ['contextmenu', 'selectstart', 'gesturestart', 'dblclick']) document.addEventListener(typ, e => e.preventDefault());

  $('start').addEventListener('click', () => zacniNoc());
  $('dal').addEventListener('click', () => zacniNoc(cislNoc + 1));
  $('znovu').addEventListener('click', () => zacniNoc());
  $('znovuVyhra').addEventListener('click', () => zacniNoc());
  $('vlnka').addEventListener('change', e => { vlnky = ulozeno.vlnky = e.target.checked; uloz(); });
  koren.addEventListener('pointerdown', () => { // netrpělivý hráč může seřvání přeskočit
    if (faze === 'konec' && konecT > 1) { konecT = Math.max(konecT, K.gol + .5); rada(''); Zvuk.zmlkni(); konecKrok = scenar.length; koren.classList.add('poKonci'); nastavFazi('vyhra'); return; }
    if (faze === 'nacapani' && odNacapani > CONFIG.nacapani.ticho + CONFIG.nacapani.preskocitPo) nastavFazi('vysledek');
  });

  /* ---------- obraz ---------- */
  const k = (dt, rychl) => 1 - Math.exp(-dt * rychl);
  function pripravObraz(dt) {
    const bezi = faze === 'hra', s = hra && hra.segra, stav = s && s.stav;
    for (const str of ['L', 'P']) {
      const d = obr[str], moje = bezi && s.strana === str;
      if (faze === 'uvod') { // z levých dveří už někdo kouká
        const m = str === 'L';
        Object.assign(d, { otevreno: m ? .62 : 0, postava: m, oci: m ? 1 : 0, vicka: cas % 4.3 < .14 ? .08 : 1, pohled: Math.sin(cas * .5) });
        continue;
      }
      const vKonci = faze === 'konec' && str === 'P', vesla = konecT > K.pruchod;
      const otevrene = (moje && stav === 'KOUKA') || (vKonci && konecT > 4.1 && konecT < K.pruchod + .75);
      if (otevrene) d.postava = true;
      d.otevreno += ((otevrene ? 1 : 0) - d.otevreno) * k(dt, otevrene ? 11 : 9);
      if (d.otevreno < .01) { d.otevreno = 0; if (!otevrene) d.postava = false; }
      d.klika += (((moje && stav === 'KLIKA' && s.t < .45) || (vKonci && konecT > 3.4 && konecT < 3.85) ? 1 : 0) - d.klika) * k(dt, 28);
      d.stin += (((vKonci && konecT > 2.9 && konecT < 4.1) || moje && (stav === 'KLIKA' || stav === 'ZA_DVERMI' || (stav === 'VRACI_SE' && s.t > .8) || (stav === 'BLIZI_SE' && s.ujeto > s.delka * .72)) ? 1 : 0) - d.stin) * k(dt, 12);
      d.oci += ((otevrene ? 1 : 0) - d.oci) * k(dt, 14);
      if (vKonci && vesla) d.postava = false;
      // rozhlíží se; když Milda předstírá, podezíravě přimhouří
      d.t = cas; d.pohled = otevrene ? Math.sin((vKonci ? konecT : s.t) * 2.4) : 0; d.naklon = d.pohled;
      d.vicka += ((otevrene && hra && hra.milda.rezim === 'dela' && s.t > .7 ? .5 : 1) - d.vicka) * k(dt, 8);
    }
    const m = hra && hra.milda.rezim;
    obr.pije += ((faze === 'hra' && m === 'pije' ? 1 : 0) - obr.pije) * k(dt, 13);
    obr.praceK += ((faze === 'hra' && (m === 'dela' || m === 'prechod') ? 1 : 0) - obr.praceK) * k(dt, 13);
    obr.padl += ((faze === 'hra' && hra.milda.vycerpan && m === 'valise' ? 1 : 0) - obr.padl) * k(dt, 9);
    obr.pena = Math.max(0, obr.pena - dt / 1.6); obr.krk = Math.min(1, obr.krk + dt / 1.1);
    for (const x of ['pije', 'praceK', 'padl']) if (obr[x] < .005) obr[x] = 0;
    obr.blizkost += ((faze === 'hra' ? hra.blizkost() : 0) - obr.blizkost) * k(dt, 4);
    if (!hra) return;
    const krk = $('tlPivo').querySelector('.krk');
    $('tlPivo').firstElementChild.style.transform = `scaleY(${zbyva()})`;
    krk.firstElementChild.style.transform = `scaleX(${hra.milda.krk})`;
    krk.classList.toggle('pozor', hra.milda.krk > .7);
    $('tlDelam').firstElementChild.style.transform = `scaleY(${hra.milda.vydrz / CONFIG.vydrz.max})`;
    $('tlDelam').classList.toggle('vycerpan', hra.milda.vycerpan);
  }
  // kolik zbývá v právě otevřeném pivu
  const zbyva = () => !hra ? 1 : hra.vypito >= hra.piva ? 0 : 1 - hra.vypito % 1;

  function kresli(dt) {
    if ((faze === 'nacapani' || faze === 'vysledek') && vyprask) return Scena.nacapani(odNacapani - CONFIG.nacapani.ticho, klid, hra.posledni.strana, hra.udalosti.at(-1).rezim === 'pije');
    Scena.pokoj({
      t: cas, blizkost: obr.blizkost, dvere: obr, pije: obr.pije, prace, praceK: obr.praceK, zbyva: zbyva(), vlnky,
      tma: faze === 'nacapani' ? .94 : 0, proud: !hra || !zhaslo,
      prazdne: !hra ? 0 : Math.floor(hra.vypito), vyhrano: !!hra && hra.stav === 'vyhra', pena: obr.pena, krk: obr.krk, padl: obr.padl, konec: konecT,
      ociVeTme: faze === 'nacapani' ? { s: hra.posledni.strana, k: klid ? 0 : Math.min(1, odNacapani / CONFIG.nacapani.ticho) } : null,
    }, dt);
  }

  /* ---------- ladění ?debug=1 ---------- */
  function ladeni() {
    const el = $('ladeni');
    if (!el.firstChild) {
      el.hidden = false; el.append(document.createElement('div'));
      CONFIG.noci.forEach((n, i) => { const b = document.createElement('button'); b.textContent = `${i + 1}. ${n.id}`; b.onclick = () => zacniNoc(i); el.append(b); });
    }
    if (!hra) return;
    const s = hra.segra, p = hra.poloha(), sir = 25, vys = 9, m = Array.from({ length: vys }, () => Array(sir).fill('·'));
    const dej = (x, y, z) => { m[Math.max(0, Math.min(vys - 1, Math.round(4 - y * .8)))][Math.max(0, Math.min(sir - 1, Math.round(12 + x * 1.15)))] = z; };
    for (const [id, u] of Object.entries(CONFIG.mapa.uzly)) dej(u.x, u.y, { loznice: 'L', koupelna: 'K', chodba: 'C', kuchyn: 'Y', dvereL: '|', dvereP: '|' }[id]);
    dej(0, 0, 'M'); dej(p.x, p.y, '@');
    el.firstChild.textContent = m.map(r => r.join('')).join('\n') +
      `\n@ ${s.stav} ${s.strana || ''} ${s.do ? s.z + '>' + s.do : s.uzel}\nt ${s.t.toFixed(1)}  cas ${hra.cas.toFixed(1)}  kontrol ${hra.kontrol}  ${s.finta || '-'}${s.podezreni ? ' !' : ''}\nzvyky pije ${hra.zvyky.brzyPije.toFixed(2)} schova ${hra.zvyky.brzySchova.toFixed(2)}\nMilda ${hra.milda.rezim}  vypito ${hra.vypito.toFixed(2)}/${hra.piva}`;
  }

  ukazNoci();

  function jeTma() {
    const n = CONFIG.noci[cislNoc], v = n.vypadky;
    return v ? dopito % v.cyklus >= v.cyklus - v.tma : !n.proud && hra.cas > CONFIG.vypadekPo;
  }

  /* ---------- smyčka ---------- */
  function velikost() { const r = koren.getBoundingClientRect(); Scena.velikost($('platno'), r.width, r.height, Math.min(devicePixelRatio || 1, 2)); }
  const hlidac = new ResizeObserver(velikost); hlidac.observe(koren);
  velikost();

  let minule = performance.now();
  function snimek(ted) {
    requestAnimationFrame(snimek);
    const dt = Math.min((ted - minule) / 1000, CONFIG.maxSnimek); minule = ted;
    if (stoji || dt <= 0) return;
    cas += dt;
    if (faze === 'hra') {
      hra.posun(dt);
      while (cte < hra.udalosti.length && faze === 'hra') zpracuj(hra.udalosti[cte++]);
      if (faze === 'hra') {
        if (Math.floor(hra.vypito) > dopito) { dopito = Math.floor(hra.vypito); ukazZasobu(); Zvuk.plechovka(); posledniLok = .6; obr.pena = 1; }
        if (hra.milda.vydrz < 45 && !ulozeno.umi.includes('vydrz')) { umi('vydrz'); rada(T.napoveda.vydrz, 2.5); }
        const maBytTma = jeTma();
        if (maBytTma !== zhaslo) {
          zhaslo = maBytTma; Zvuk.zastavPozadi(); Zvuk.spustPozadi(!zhaslo); Zvuk.vypadekProudu();
          rada(nekonecna() ? T.udalosti[zhaslo ? 'tma' : 'svetlo'] : T.noci[CONFIG.noci[cislNoc].id].uvod, nekonecna() ? 2 : 4.5);
        }
        Zvuk.tikej(dt, hra.blizkost());
        if (hra.milda.rezim === 'pije') { if ((posledniLok -= dt) <= 0) { posledniLok = .55; Zvuk.lok(); } } else posledniLok = .12;
      }
    } else if (faze === 'nacapani' || faze === 'vysledek') posunNacapani(dt);
    else if (faze === 'konec') posunKonec(dt);
    else if (faze === 'vyhra' && konecT) konecT += dt;
    if (cas > radaDo) rada('');
    if (faze === 'nacapani' && !vyprask) kresli(0); // ticho: všechno zamrzne
    else { pripravObraz(dt); kresli(dt); }
    if (ladit) ladeni();
  }
  requestAnimationFrame(snimek);
  // Offline z plochy; jen tam, kde hra běží z webu (ne ze souboru).
  if (location.protocol !== 'file:' && 'serviceWorker' in navigator) { try { navigator.serviceWorker.register('sw.js').catch(() => {}); } catch { /* rám bez povolení */ } }
  if (ladit) globalThis.ladici = { get hra() { return hra; }, get faze() { return faze; }, get konecT() { return konecT; } };
}
