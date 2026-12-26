/* Čistá herní logika: žádný obraz, zvuk ani DOM. Běží v prohlížeči i v Node (testy).
   Ven mluví přes hra.udalosti, dovnitř přes hra.stiskni / hra.pust / hra.posun(dt).

   Stavy segry: CHODI → BLIZI_SE → [ZA_DVERMI] → KLIKA → KOUKA → ODCHAZI, případně NACAPALA.
   ZA_DVERMI = stojí a mlčí (planý poplach, ticho). VRACI_SE = dva kroky a zpátky (návrat). */
(function (g) {
  const KROK_SIMULACE = 0.01;
  const NOVE_ZVYKY = { brzyPije: 0.5, brzySchova: 0.5 };

  function vytvorHru(CONFIG, noc, nahoda = Math.random, zvyky = NOVE_ZVYKY) {
    const S = CONFIG.segra, F = CONFIG.finty, V = CONFIG.vydrz, K = CONFIG.krknuti;
    const { uzly, cesty } = CONFIG.mapa;
    const mezi = ([a, b]) => a + (b - a) * nahoda();
    const cesta = (a, b) => cesty.find(c => (c.a === a && c.b === b) || (c.a === b && c.b === a));
    const strany = {
      L: { predsin: 'chodba', dvere: 'dvereL' },
      P: { predsin: 'kuchyn', dvere: 'dvereP' },
    };

    const hra = {
      cas: 0,
      stav: 'bezi',              // bezi | nacapan | vyhra
      vypito: 0,                 // v pivech, 1.5 = půlka druhého
      piva: noc.piva,
      kontrol: 0,
      udalosti: [],
      milda: { drzi: [], rezim: 'valise', prechod: 0, vydrz: V.max, vycerpan: false, krk: 0 }, // rezim: valise | pije | prechod | dela
      segra: {
        stav: 'CHODI', uzel: CONFIG.start[Math.floor(nahoda() * CONFIG.start.length)],
        z: null, do: null, ujeto: 0, delka: 0, pres: null, odstup: 0,
        t: 0, cekej: CONFIG.prvniProdleva, rozhodnuto: null, strana: null, kouka: 0, vidi: false,
        finta: null, druhy: false, podezreni: false, vola: false,
      },
      zvyky: { ...NOVE_ZVYKY, ...zvyky },
      posledni: null,            // co předcházelo kontrole – pro vysvětlení na konci
      stiskni, pust, pustVse, posun, poloha, blizkost,
    };
    const s = hra.segra, m = hra.milda;
    let konecKontroly = -Infinity, posledniVolani = 0, doKroku = 0, planych = 0, zmerPiti = Infinity;

    const hlas = (typ, data) => hra.udalosti.push({ typ, cas: hra.cas, ...data });

    /* ---------- Milda ---------- */
    function stiskni(co) { pust(co); m.drzi.push(co); }
    function pust(co) { m.drzi = m.drzi.filter(x => x !== co); }
    function pustVse() { m.drzi = []; }

    function posunMildu(dt) {
      const chce = m.drzi[m.drzi.length - 1]; // platí naposled stisknuté
      if (m.vycerpan && m.vydrz >= V.znovuOd) m.vycerpan = false;

      if (chce === 'delam' && !m.vycerpan) {
        if (m.rezim !== 'prechod' && m.rezim !== 'dela') { m.rezim = 'prechod'; m.prechod = 0; hlas('zacatekPrace'); }
        else if (m.rezim === 'prechod') {
          m.prechod += dt;
          if (m.prechod >= CONFIG.prechodDoPrace) m.rezim = 'dela';
        }
      } else if (chce === 'pivo') {
        m.rezim = 'pije';
        hra.vypito += dt / CONFIG.vypitiPiva;
      } else m.rezim = 'valise';

      if (m.rezim === 'prechod' || m.rezim === 'dela') {
        m.vydrz -= (noc.ubytekVydrze ?? V.ubytek) * dt;
        if (m.vydrz <= 0) { m.vydrz = 0; m.vycerpan = true; m.rezim = 'valise'; hlas('vycerpan'); }
      } else m.vydrz = Math.min(V.max, m.vydrz + V.dobijeni * dt);

      if (!noc.krknuti) return;
      if (m.rezim === 'pije') {
        m.krk += dt / K.po;
        if (m.krk >= 1) { m.krk = 0; hlas('krknuti'); zaslechla(); }
      } else m.krk = Math.max(0, m.krk - dt / K.klesani);
    }

    /* ---------- Segra ---------- */
    function zaslechla() { // jde najisto k obýváku; šestivteřinová pauza platí dál
      s.podezreni = true;
      if (s.stav === 'CHODI' && !s.do && !s.vola) s.cekej = Math.min(s.cekej, s.t + 0.4);
    }

    function vyraz(kam, stav) {
      const c = cesta(s.uzel, kam);
      s.z = s.uzel; s.do = kam; s.delka = c.delka; s.pres = c.pres; s.ujeto = 0; s.stav = stav; s.t = 0; s.odstup = 0;
      doKroku = 0; // první krok hned při vykročení
    }

    // Rychlost u dveří se přibrzdí tak, aby kroky zněly aspoň minKroky.
    const keDverim = delka => Math.min(tempo(), delka / (S.minKroky + 0.1));

    function hlasKrok() { const p = poloha(); hlas('krok', { x: p.x, y: p.y, stav: s.stav }); }

    function jdi(dt) {
      const v = s.stav === 'BLIZI_SE' ? keDverim(s.delka) : tempo();
      s.ujeto += v * dt;
      doKroku -= v * dt;
      if (doKroku <= 0 && s.ujeto < s.delka) { doKroku += S.delkaKroku; hlasKrok(); }
      if (s.ujeto < s.delka) return false;
      s.uzel = s.do; s.z = s.do = null;
      return true;
    }

    // 0..1: jak moc se nekonečná noc už rozjela; ostatní noci jedou naplno
    const naplno = () => noc.narust ? Math.min(1, hra.vypito / noc.narust.piv) : 1;
    const tempo = () => noc.narust ? noc.narust.rychlostOd + (noc.rychlost - noc.narust.rychlostOd) * naplno() : noc.rychlost;

    const klid = () => hra.cas - Math.max(konecKontroly, 0);
    const spechaKeDverim = () => s.podezreni || klid() > noc.nejdelsiKlid;

    function rozhodni() {
      s.vola = false;
      if (noc.volani && hra.kontrol > 0 && !spechaKeDverim() && hra.cas - posledniVolani > F.volaniPauza && nahoda() < noc.volani) {
        posledniVolani = hra.cas;
        hlas('volani', { x: poloha().x });
        s.vola = true; s.t = 0; s.cekej = F.volaniTrva;
        return;
      }
      const strana = s.uzel === 'chodba' ? 'L' : s.uzel === 'kuchyn' ? 'P' : null;
      if (!strana) return vyraz('chodba', 'CHODI'); // z ložnice a koupelny vede jen chodba
      const r = nahoda(), sance = CONFIG.sance;
      if (hra.kontrol === 0 || spechaKeDverim() || r < sance.dvere) return kDverim(strana);
      if (strana === 'P' || r < sance.dvere + sance.druhaStrana) return vyraz(strana === 'L' ? 'kuchyn' : 'chodba', 'CHODI');
      vyraz(nahoda() < 0.5 ? 'loznice' : 'koupelna', 'CHODI');
    }

    function vyberFintu() {
      const f = { plany: 0, navrat: 0, ticho: 0, ...noc.finty }, z = hra.zvyky;
      if (noc.ucise) { // hraje proti tomu, na co je hráč zvyklý
        f.plany *= 0.4 + 1.6 * z.brzySchova;
        f.ticho *= 0.4 + 1.6 * (1 - z.brzySchova);
        f.navrat *= 0.4 + 1.6 * z.brzyPije;
      }
      if (noc.narust) for (const k in f) f[k] *= noc.narust.fintyOd + (1 - noc.narust.fintyOd) * naplno();
      if (spechaKeDverim() || planych >= F.nejvicPlanych) f.plany = 0;
      const sila = Math.max(1, (f.plany + f.navrat + f.ticho) / F.nejvicFint);
      let r = nahoda() * sila;
      for (const k of ['plany', 'navrat', 'ticho']) if ((r -= f[k]) < 0) return k;
      return null;
    }

    function kDverim(strana) {
      const { delka } = cesta(s.uzel, strany[strana].dvere);
      const brzy = konecKontroly + S.minPauza - (hra.cas + delka / keDverim(delka));
      if (brzy > 0) { s.cekej = brzy + (s.podezreni ? 0.05 : nahoda() * 1.5); s.t = 0; s.rozhodnuto = strana; return; }
      s.rozhodnuto = null;
      s.strana = strana;
      s.finta = vyberFintu(); s.druhy = false;
      planych = s.finta === 'plany' ? planych + 1 : 0;
      hra.posledni = { strana, krokyOd: hra.cas, krokyDo: null, klika: null, finta: s.finta, druhy: false };
      vyraz(strany[strana].dvere, 'BLIZI_SE');
      hlas('bliziSe', { strana, finta: s.finta });
    }

    function klika() {
      s.stav = 'KLIKA'; s.t = 0; hra.kontrol++;
      hra.posledni.klika = hra.cas; hra.posledni.druhy = s.druhy;
      if (!s.druhy) zapamatuj('brzySchova', m.rezim === 'prechod' || m.rezim === 'dela');
      hlas('klika', { strana: s.strana, druhy: s.druhy });
    }

    function zapamatuj(co, ano) { hra.zvyky[co] += ((ano ? 1 : 0) - hra.zvyky[co]) * CONFIG.zvyky.uceni; }

    function posunSegru(dt) {
      s.t += dt;
      if (hra.cas >= zmerPiti) { zmerPiti = Infinity; zapamatuj('brzyPije', m.rezim === 'pije'); }
      switch (s.stav) {
        case 'CHODI':
          if (s.do) { if (jdi(dt)) { s.t = 0; s.cekej = s.podezreni ? 0.2 : mezi(noc.prodleva); } }
          else if (s.t >= s.cekej) s.rozhodnuto ? kDverim(s.rozhodnuto) : rozhodni();
          break;
        case 'BLIZI_SE':
          if (jdi(dt)) {
            hra.posledni.krokyDo = hra.cas;
            if (s.finta === 'plany' || s.finta === 'ticho') {
              s.stav = 'ZA_DVERMI'; s.t = 0; s.cekej = mezi(s.finta === 'plany' ? F.planyStoji : F.tichoStoji);
              hlas('stoji', { strana: s.strana });
            } else klika();
          }
          break;
        case 'ZA_DVERMI':
          if (s.t < s.cekej) break;
          if (s.finta === 'ticho') return klika();
          zapamatuj('brzySchova', m.rezim === 'prechod' || m.rezim === 'dela');
          hlas('odesla', { strana: s.strana });
          vyraz(strany[s.strana].predsin, 'ODCHAZI');
          break;
        case 'KLIKA':
          s.odstup = 0;
          if (s.t >= S.klikaDoOtevreni) {
            s.stav = 'KOUKA'; s.t = 0; s.vidi = false; s.podezreni = false;
            s.kouka = mezi(s.finta !== 'navrat' ? S.kouka : s.druhy ? F.navratDruhy : F.navratPrvni);
            hlas('otevreni', { strana: s.strana, druhy: s.druhy });
          }
          break;
        case 'KOUKA':
          if (s.t >= S.milost && !s.vidi) { s.vidi = true; hlas('vidi', { strana: s.strana }); }
          if (s.t >= s.kouka) {
            s.vidi = false; konecKontroly = hra.cas;
            if (!s.druhy) zmerPiti = hra.cas + CONFIG.zvyky.pijeDo;
            hlas('zavreni', { strana: s.strana, druhy: s.druhy });
            if (s.finta === 'navrat' && !s.druhy) { s.stav = 'VRACI_SE'; s.t = 0; s.druhy = true; doKroku = 0.15; s.kroku = 0; }
            else vyraz(strany[s.strana].predsin, 'ODCHAZI');
          }
          break;
        case 'VRACI_SE': // zavře, dva kroky, zastaví se – a znovu klika
          s.odstup = Math.min(1, s.t / F.navratKroky);
          if (s.kroku < 2 && s.t >= doKroku) { s.kroku++; doKroku += 0.5; hlasKrok(); }
          if (s.kroku === 2 && s.t >= F.navratKroky) { s.kroku = 3; hlas('zastavila', { strana: s.strana }); }
          if (s.t >= F.navratKroky + F.navratZastaveni) klika();
          break;
        case 'ODCHAZI':
          if (jdi(dt)) { s.stav = 'CHODI'; s.t = 0; s.cekej = s.podezreni ? 0.2 : mezi(noc.prodleva); s.strana = null; }
          break;
      }
    }

    /* ---------- Pohled ven ---------- */
    function poloha() {
      if (!s.do) { const u = uzly[s.uzel]; return { x: u.x + Math.sign(u.x) * s.odstup, y: u.y }; }
      const a = uzly[s.z], b = uzly[s.do], k = Math.min(1, s.ujeto / s.delka);
      if (!s.pres) return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
      const c = s.pres, q = 1 - k; // oblouk za obývákem
      return { x: q * q * a.x + 2 * q * k * c.x + k * k * b.x, y: q * q * a.y + 2 * q * k * c.y + k * k * b.y };
    }

    // 0 = na druhém konci bytu, 1 = stojí ve dveřích
    function blizkost() {
      const p = poloha();
      const d = Math.min(...['dvereL', 'dvereP'].map(u => Math.hypot(p.x - uzly[u].x, p.y - uzly[u].y)));
      return Math.max(0, 1 - d / 7);
    }

    function krok(dt) {
      hra.cas += dt;
      posunMildu(dt);
      posunSegru(dt);
      if (s.vidi && m.rezim !== 'dela') {
        hra.stav = 'nacapan'; s.stav = 'NACAPALA';
        hlas('nacapan', { strana: s.strana, rezim: m.vycerpan ? 'vycerpan' : m.rezim });
      } else if (hra.vypito >= hra.piva) {
        hra.vypito = hra.piva; hra.stav = 'vyhra';
        hlas('vyhra');
      }
    }

    function posun(dt) {
      let zbyva = Math.min(dt, CONFIG.maxSnimek);
      while (zbyva > 1e-9 && hra.stav === 'bezi') {
        const d = Math.min(zbyva, KROK_SIMULACE);
        krok(d); zbyva -= d;
      }
    }

    return hra;
  }

  g.vytvorHru = vytvorHru;
})(globalThis);
