/* Všechny zvuky generované kódem (Web Audio) + nahraná hláška. */
(function (g) {
  let ctx, vystup, hra, dozvuk, sum, smycky = null, nahravka = null, prvek = null, hraje = null, volani = [], vola = null;

  const ted = () => ctx.currentTime;

  /* Zvuk může hře sebrat hovor, Siri nebo jiná aplikace. Dokud neběží, nic se nehraje
     (jinak by se to po návratu ozvalo naráz), a hra se ho snaží vzít zpátky. */
  let bezelo = false, uspano = false;
  const nejde = () => !ctx || (bezelo && ctx.state !== 'running');
  function ozivit() { if (ctx && !uspano && ctx.state !== 'running') ctx.resume().catch(() => {}); }
  for (const typ of ['touchend', 'pointerup', 'click', 'keydown']) g.addEventListener(typ, ozivit, true); // iPhone to dovolí jen z klepnutí

  function buffer(sekundy, fn) {
    const n = Math.floor(ctx.sampleRate * sekundy), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = fn(i / n);
    return b;
  }

  /* Volat jen z klepnutí – iPhone jinak zvuk nepustí. */
  function odemkni(kolikVolani = 0) {
    uspano = false;
    if (ctx) { ozivit(); return; }
    const AC = g.AudioContext || g.webkitAudioContext;
    if (!AC) return;
    try { navigator.audioSession.type = 'playback'; } catch { /* jen novější Safari */ }
    ctx = new AC();
    ctx.addEventListener('statechange', () => { if (ctx.state === 'running') bezelo = true; else setTimeout(ozivit, 250); });
    ozivit();
    vystup = ctx.createDynamicsCompressor();
    vystup.threshold.value = -10;
    vystup.connect(ctx.destination);
    hra = ctx.createGain(); hra.connect(vystup); // vše kromě leknutí; ztiší se naráz
    sum = buffer(2, () => Math.random() * 2 - 1);
    dozvuk = ctx.createConvolver();
    dozvuk.buffer = buffer(1.1, k => (Math.random() * 2 - 1) * Math.pow(1 - k, 3.5));
    dozvuk.connect(hra);
    pripravKrknuti(); pripravHlas(); pripravVolani(kolikVolani);
  }

  /* ---------- stavebnice ---------- */
  function strana(x) {
    if (!ctx.createStereoPanner) return ctx.createGain();
    const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, x)); return p;
  }
  function obalka(uzel, t, nabeh, hlasitost, dozniva) {
    uzel.gain.setValueAtTime(0.0001, t);
    uzel.gain.linearRampToValueAtTime(hlasitost, t + nabeh);
    uzel.gain.exponentialRampToValueAtTime(0.0001, t + nabeh + dozniva);
  }
  function ton(kam, { typ = 'sine', f, f2 = f, t = ted(), nabeh = 0.004, hl = 0.3, doba = 0.1 }) {
    const o = ctx.createOscillator(), a = ctx.createGain();
    o.type = typ; o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f2, t + nabeh + doba);
    obalka(a, t, nabeh, hl, doba);
    o.connect(a).connect(kam); o.start(t); o.stop(t + nabeh + doba + 0.05);
    return o;
  }
  function sumeni(kam, { filtr = 'bandpass', f, f2 = f, q = 1, t = ted(), nabeh = 0.003, hl = 0.3, doba = 0.1 }) {
    const z = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), a = ctx.createGain();
    z.buffer = sum; z.loop = true;
    fl.type = filtr; fl.Q.value = q;
    fl.frequency.setValueAtTime(f, t); fl.frequency.exponentialRampToValueAtTime(f2, t + nabeh + doba);
    obalka(a, t, nabeh, hl, doba);
    z.connect(fl).connect(a).connect(kam);
    z.start(t, Math.random()); z.stop(t + nabeh + doba + 0.05);
  }

  /* ---------- segra ---------- */
  function krok(x, y) {
    if (nejde()) return;
    const d = Math.hypot(x, y);
    const hl = Math.min(1, 3.4 / d) ** 1.35;             // hlasitost
    const zdi = ctx.createBiquadFilter();                // dálka = dunivější
    zdi.type = 'lowpass'; zdi.frequency.value = 250 + 3200 * hl * hl;
    const p = strana(Math.max(-0.88, Math.min(0.88, x / 3.2))), sila = ctx.createGain(); sila.gain.value = 2.3;
    const mokre = ctx.createGain(); mokre.gain.value = 0.5 * (1 - hl) + 0.12;
    zdi.connect(sila).connect(p); p.connect(hra); p.connect(mokre).connect(dozvuk);
    const t = ted(), v = 0.92 + Math.random() * 0.16;
    ton(zdi, { f: 105 * v, f2: 46, t, hl: 0.95 * hl, doba: 0.16 });               // pata
    sumeni(zdi, { f: 700 * v, q: 0.8, t, hl: 0.5 * hl, doba: 0.06 });
    sumeni(zdi, { f: 1900 * v, q: 1.2, t: t + 0.09, hl: 0.42 * hl, doba: 0.05 }); // plácnutí pantofle
  }
  const uDveri = s => { const p = strana(s === 'L' ? -0.95 : 0.95); p.connect(hra); const m = ctx.createGain(); m.gain.value = 0.2; p.connect(m).connect(dozvuk); return p; };

  function klika(s) {
    if (nejde()) return;
    const p = uDveri(s), t = ted();
    [0, 0.13].forEach((o, i) => {
      sumeni(p, { f: 2600 - i * 900, q: 3, t: t + o, hl: 0.9, doba: 0.035 });
      ton(p, { typ: 'square', f: 1450 - i * 500, f2: 700, t: t + o, hl: 0.16, doba: 0.03 });
      ton(p, { f: 210, f2: 120, t: t + o, hl: 0.5, doba: 0.07 });
    });
  }
  function vrzani(s, nahoru) {
    if (nejde()) return;
    const p = uDveri(s), t = ted(), doba = nahoru ? 0.95 : 0.4;
    const o = ctx.createOscillator(), a = ctx.createGain(), chv = ctx.createOscillator(), chvG = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(nahoru ? 88 : 130, t);
    o.frequency.linearRampToValueAtTime(nahoru ? 165 : 85, t + doba * 0.6);
    o.frequency.linearRampToValueAtTime(nahoru ? 118 : 70, t + doba);
    chv.frequency.value = 17; chvG.gain.value = 22; chv.connect(chvG).connect(o.frequency);
    [[620, 9], [1350, 12], [2300, 10]].forEach(([f, q]) => {
      const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; o.connect(b).connect(a);
    });
    a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(0.85, t + 0.12); a.gain.linearRampToValueAtTime(0.0001, t + doba);
    a.connect(p); o.start(t); chv.start(t); o.stop(t + doba); chv.stop(t + doba);
    if (!nahoru) { ton(p, { f: 130, f2: 50, t: t + doba, hl: 0.9, doba: 0.18 }); sumeni(p, { filtr: 'lowpass', f: 900, t: t + doba, hl: 0.5, doba: 0.09 }); }
  }

  function zastaveni(s) { // šoupnutí pantofle: zastavila se
    if (nejde()) return;
    const p = uDveri(s), t = ted();
    sumeni(p, { f: 1500, f2: 500, q: 1.1, t, nabeh: 0.03, hl: 0.75, doba: 0.2 });
    ton(p, { f: 95, f2: 55, t: t + 0.05, hl: 0.5, doba: 0.1 });
  }

  /* ---------- Milda ---------- */
  /* Krknutí: nepravidelné rázy v krku (jako drnčení) rozezní pusu, která se otevře do „bué“ a zase zavře.
     Spočítá se jednou předem. Každá varianta: délka v s, výška rázů v Hz, vlhkost 0–1. */
  const KRKNUTI = [
    { doba: 1.15, vyska: 74, vlhko: 0.35 }, // poctivé
    { doba: 1.35, vyska: 60, vlhko: 0.5 },  // hluboké, od podlahy
    { doba: 0.95, vyska: 88, vlhko: 0.25 }, // krátké a hlasité
  ];
  function vyrobKrknuti(sr, { doba, vyska, vlhko }) {
    const n = Math.floor(sr * doba), d = new Float32Array(n);
    const mezi = (body, k) => { // lomená čára [[čas 0–1, hodnota], …]
      let i = 1; while (i < body.length - 1 && k > body[i][0]) i++;
      const [x0, y0] = body[i - 1], [x1, y1] = body[i];
      return y0 + (y1 - y0) * Math.max(0, Math.min(1, (k - x0) / (x1 - x0)));
    };
    const pusa = [ // rezonance pusy: frekvence v čase, šířka, síla
      { f: [[0, 300], [0.25, 640], [0.6, 700], [1, 400]], sirka: 110, sila: 1 },
      { f: [[0, 750], [0.25, 1050], [0.6, 1250], [1, 900]], sirka: 140, sila: 0.75 },
      { f: [[0, 2100], [0.4, 2450], [1, 2200]], sirka: 220, sila: 0.35 },
      { f: [[0, 3300], [1, 3200]], sirka: 320, sila: 0.16 },
    ].map(r => ({ ...r, y1: 0, y2: 0 }));
    const rytmus = [[0, 0.8], [0.18, 1.25], [0.5, 1.05], [0.8, 0.75], [1, 0.42]];  // ke konci se rozpadá na jednotlivé rázy
    const hlasitost = [[0, 0], [0.03, 0.9], [0.1, 0.65], [0.3, 1], [0.65, 0.9], [0.88, 0.5], [1, 0]];
    let faze = 1, krok = 0, raz = 0, sila = 1, nejvic = 0;
    for (let i = 0; i < n; i++) {
      const k = i / n;
      faze += krok;
      if (faze >= 1) { // další ráz; každý je trochu jinak dlouhý a silný
        faze -= 1; raz = 0;
        krok = vyska * mezi(rytmus, k) * (0.84 + Math.random() * 0.32) / sr;
        sila = Math.random() < 0.14 ? 0.3 : 0.7 + Math.random() * 0.3;
      }
      const t = raz++ / sr, sum = Math.random() * 2 - 1;
      const buzeni = sila * (Math.exp(-t * 900) + sum * vlhko * Math.exp(-t * 260)) + sum * 0.012;
      let y = 0;
      for (const r of pusa) {
        const R = Math.exp(-Math.PI * r.sirka / sr), w = 2 * Math.PI * mezi(r.f, k) / sr;
        const v = buzeni * 2 * Math.sin(w) + 2 * R * Math.cos(w) * r.y1 - R * R * r.y2;
        r.y2 = r.y1; r.y1 = v; y += v * r.sila;
      }
      d[i] = y * mezi(hlasitost, k);
      nejvic = Math.max(nejvic, Math.abs(d[i]));
    }
    for (let i = 0; i < n; i++) d[i] = Math.tanh(d[i] / nejvic * 2.2); // lehké přebuzení, ať je slyšet i z malého reproduktoru
    return d;
  }
  let krkance = [], poslKrk = -1;
  function pripravKrknuti() {
    krkance = KRKNUTI.map(v => {
      const d = vyrobKrknuti(ctx.sampleRate, v), b = ctx.createBuffer(1, d.length, ctx.sampleRate);
      b.getChannelData(0).set(d);
      return b;
    });
  }
  function krknuti() {
    if (nejde() || !krkance.length) return;
    poslKrk = (poslKrk + 1 + Math.floor(Math.random() * (krkance.length - 1))) % krkance.length; // nikdy dvakrát totéž
    const z = ctx.createBufferSource(), a = ctx.createGain(), m = ctx.createGain();
    z.buffer = krkance[poslKrk]; z.playbackRate.value = 0.95 + Math.random() * 0.1;
    a.gain.value = 1.1; m.gain.value = 0.22;
    z.connect(a).connect(hra); a.connect(m).connect(dozvuk); z.start();
  }
  function plechovka() {
    if (nejde()) return;
    const t = ted();
    ton(hra, { typ: 'triangle', f: 2100, f2: 900, t, hl: 0.25, doba: 0.03 });
    sumeni(hra, { filtr: 'highpass', f: 3200, t: t + 0.03, hl: 0.4, doba: 0.28 });
    sumeni(hra, { filtr: 'highpass', f: 6000, t: t + 0.2, nabeh: 0.1, hl: 0.07, doba: 1.1 });
  }
  function lok() {
    if (nejde()) return;
    const t = ted(), v = 0.9 + Math.random() * 0.2;
    ton(hra, { f: 170 * v, f2: 330 * v, t, nabeh: 0.02, hl: 0.26, doba: 0.09 });
    ton(hra, { f: 120 * v, f2: 210 * v, t: t + 0.13, nabeh: 0.02, hl: 0.2, doba: 0.08 });
  }
  function vydech() {
    if (nejde()) return;
    const t = ted();
    ton(hra, { typ: 'triangle', f: 1700, f2: 1100, t, hl: 0.3, doba: 0.12 }); // prázdná plechovka na stole
    ton(hra, { typ: 'triangle', f: 1300, f2: 900, t: t + 0.1, hl: 0.16, doba: 0.1 });
    sumeni(hra, { f: 1100, f2: 420, q: 1.4, t: t + 0.5, nabeh: 0.25, hl: 0.4, doba: 1.1 });
  }

  function cinknuti() {
    if (nejde()) return;
    const t = ted();
    [2350, 3120, 4480].forEach((f, i) => ton(hra, { typ: 'triangle', f, f2: f * .97, t: t + i * .012, hl: .2 - i * .05, doba: .35 }));
    ton(hra, { f: 420, f2: 300, t, hl: .3, doba: .07 });
  }
  function zuchnuti() { if (nejde()) return; ton(hra, { f: 120, f2: 48, hl: .8, doba: .2 }); sumeni(hra, { f: 600, hl: .4, doba: .08 }); }
  function gol() { // hala vybuchne radostí
    if (nejde()) return;
    const t = ted();
    sumeni(hra, { f: 700, f2: 1250, q: .7, t, nabeh: .35, hl: .5, doba: 2.6 });
    [233, 294].forEach(f => ton(hra, { typ: 'sawtooth', f, t: t + .1, nabeh: .04, hl: .09, doba: .9 }));
  }
  function vypadekProudu() {
    if (nejde()) return;
    const t = ted();
    sumeni(hra, { f: 2200, q: 2, t, hl: .7, doba: .04 });
    ton(hra, { typ: 'sawtooth', f: 180, f2: 28, t, hl: .22, doba: .7 });
  }

  /* ---------- pozadí: televize, hodiny, srdce ---------- */
  function spustPozadi(proud = true) {
    if (!ctx || smycky) return;
    const a = ctx.createGain(); a.gain.value = 1; a.connect(hra);
    if (!proud) { smycky = { uzly: [], a, tik: 0, tikNahoru: false, srdce: 0.4 }; return; } // bez televize
    const bzuk = ctx.createOscillator(), bg = ctx.createGain();
    bzuk.type = 'sawtooth'; bzuk.frequency.value = 50; bg.gain.value = 0.012; bzuk.connect(bg).connect(a); bzuk.start();
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), sg = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain();
    s.buffer = sum; s.loop = true; f.type = 'bandpass'; f.frequency.value = 480; f.Q.value = 0.9; sg.gain.value = 0.02;
    l.frequency.value = 0.23; lg.gain.value = 0.009; l.connect(lg).connect(sg.gain); // dav v televizi se vlní
    s.connect(f).connect(sg).connect(a); s.start(); l.start();
    smycky = { uzly: [bzuk, s, l], a, tik: 0, tikNahoru: false, srdce: 0.4 };
  }
  function zastavPozadi() {
    if (!smycky) return;
    smycky.uzly.forEach(u => u.stop()); smycky.a.disconnect(); smycky = null;
  }
  function tikej(dt, blizkost) {
    if (!smycky || nejde()) return;
    if ((smycky.tik -= dt) <= 0) {
      smycky.tik += 1; smycky.tikNahoru = !smycky.tikNahoru;
      sumeni(hra, { f: smycky.tikNahoru ? 2900 : 2300, q: 6, hl: 0.13, doba: 0.025 });
    }
    if ((smycky.srdce -= dt) <= 0) {
      smycky.srdce = Math.max(smycky.srdce + 60 / (58 + 85 * blizkost), 0.1);
      const hl = 0.12 + 0.5 * blizkost, t = ted();
      ton(hra, { f: 62, f2: 38, t, nabeh: 0.01, hl, doba: 0.13 });
      ton(hra, { f: 52, f2: 34, t: t + 0.17, nabeh: 0.01, hl: hl * 0.7, doba: 0.12 });
    }
  }

  /* ---------- načapání ---------- */
  function umlc() { if (ctx) { hra.gain.cancelScheduledValues(ted()); hra.gain.setValueAtTime(0, ted()); } zastavPozadi(); }
  function obnov() { if (ctx) { hra.gain.cancelScheduledValues(ted()); hra.gain.setValueAtTime(1, ted()); } }
  function leknuti() {
    if (nejde()) return;
    const t = ted();
    sumeni(vystup, { f: 3000, q: 2, t, hl: .8, doba: .03 }); // vypínač světla
    [311, 330, 467, 495, 740, 932].forEach(f => ton(vystup, { typ: 'sawtooth', f, f2: f * 0.94, t, hl: 0.15, doba: 0.75 }));
    ton(vystup, { f: 150, f2: 36, t, hl: 1, doba: 0.6 });
    sumeni(vystup, { filtr: 'highpass', f: 1500, t, hl: 0.55, doba: 0.22 });
  }

  /* ---------- hlas ---------- */
  function pripravHlas() {
    // Jen nahrávka. Hlas telefonu (speechSynthesis) sem nepatří: na iPhonu sebere hře zvuk a kroky pak nejsou slyšet.
    fetch('assets/hlaska.mp3').then(o => o.ok ? o.arrayBuffer() : Promise.reject())
      .then(d => new Promise((ano, ne) => ctx.decodeAudioData(d, ano, ne)))
      .then(b => { nahravka = b; })
      .catch(() => { // hra otevřená ze souboru: fetch nejde, zbývá prvek <audio>
        const a = new Audio('assets/hlaska.mp3');
        a.preload = 'auto';
        a.addEventListener('canplaythrough', () => { prvek = a; }, { once: true });
      });
  }
  function pripravVolani(kolik) { // předem vyrobené věty; ze souboru (bez webu) zůstane jen text
    for (let i = 0; i < kolik; i++) fetch(`assets/volani-${i + 1}.mp3`).then(o => o.ok ? o.arrayBuffer() : Promise.reject())
      .then(d => new Promise((ano, ne) => ctx.decodeAudioData(d, ano, ne))).then(b => { volani[i] = b; }).catch(() => {});
  }
  function zavolej(i, x) { // z jiného pokoje: tlumeně přes zeď, ze strany, kde zrovna je
    if (nejde() || !volani[i]) return;
    const zed = ctx.createBiquadFilter(), a = ctx.createGain(), p = strana(Math.max(-0.8, Math.min(0.8, x / 6))), m = ctx.createGain();
    zed.type = 'lowpass'; zed.frequency.value = 1900; zed.Q.value = 0.4; a.gain.value = 0.55; m.gain.value = 0.55;
    vola = ctx.createBufferSource(); vola.buffer = volani[i];
    vola.connect(zed).connect(a).connect(p); p.connect(hra); p.connect(m).connect(dozvuk); vola.start();
  }
  function rekni() { // hlavní hláška
    if (nejde()) return;
    if (nahravka) {
      const a = ctx.createGain(); a.gain.value = 1.25;
      hraje = ctx.createBufferSource(); hraje.buffer = nahravka;
      hraje.connect(a).connect(vystup); hraje.start();
    } else if (prvek) { prvek.currentTime = 0; prvek.play().catch(() => {}); }
  }
  function zmlkni() {
    if (vola) { try { vola.stop(); } catch { /* už dozněla */ } vola = null; }
    if (hraje) { try { hraje.stop(); } catch { /* už dohrála */ } hraje = null; }
    if (prvek) prvek.pause();
  }

  g.Zvuk = {
    odemkni, krok, klika, vrzani, plechovka, lok, vydech, spustPozadi, zastavPozadi, tikej,
    umlc, obnov, leknuti, rekni, zavolej, cinknuti, zuchnuti, gol, vypadekProudu,
    zastaveni, krknuti,
    zmlkni,
    uspi: () => { uspano = true; if (ctx) ctx.suspend(); }, probud: () => { uspano = false; ozivit(); },
  };
})(globalThis);
