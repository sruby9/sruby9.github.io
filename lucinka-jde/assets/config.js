/* Všechna čísla hry. Časy v sekundách, vzdálenosti v metrech bytu. */
(function (g) {
  const CONFIG = {
    napoj: {
      nazev: 'pivo',        // 1. pád
      genitiv: 'piva',      // „zbývalo 1,4 piva“
      tlacitko: 'PIVO',
      etiketa: 'Plzeň',     // nápis na obalu
      obal: 'plechovka',    // 'plechovka' | 'lahev'
      barva: '#e9a93a',     // tekutina
      barvaObalu: '#1f7043',
      barvaEtikety: '#f6ecd2',
      barvaPisma: '#17502f',
      barvaLinky: '#d9a63a',
    },

    vypitiPiva: 12,         // držení na jedno pivo
    prechodDoPrace: 0.35,   // než je Milda v bezpečí

    segra: {
      minKroky: 1.5,        // kroky slyšet před klikou
      klikaDoOtevreni: 0.7, // cvaknutí → dveře se otevřou
      milost: 0.3,          // otevření → vidí
      kouka: [1.5, 3.5],
      minPauza: 6,          // konec kontroly → další klika
      delkaKroku: 0.75,
    },

    // Mapa bytu. Posluchač (gauč) sedí v [0, 0], x = vlevo/vpravo.
    mapa: {
      uzly: {
        loznice:  { x: -10, y: 5 },
        koupelna: { x: -8,  y: -5 },
        chodba:   { x: -7,  y: 1 },
        dvereL:   { x: -3,  y: 1 },
        dvereP:   { x: 3,   y: 1 },
        kuchyn:   { x: 7,   y: 1 },
      },
      cesty: [
        { a: 'loznice',  b: 'chodba',   delka: 4.5 },
        { a: 'koupelna', b: 'chodba',   delka: 4 },
        { a: 'chodba',   b: 'dvereL',   delka: 4 },
        { a: 'kuchyn',   b: 'dvereP',   delka: 4 },
        { a: 'chodba',   b: 'kuchyn',   delka: 9, pres: { x: 0, y: -9 } }, // chodba za obývákem
      ],
    },

    vydrz: { max: 100, ubytek: 15, dobijeni: 12, znovuOd: 25 },
    krknuti: { po: 4, klesani: 3 },   // s pití v kuse; z plného na nulu za

    finty: {
      planyStoji: [0.3, 0.9],         // dojde ke dveřím, postojí a odejde
      nejvicPlanych: 2,               // víc planých poplachů po sobě nebude
      tichoStoji: [1, 2.6],           // stojí potichu za dveřmi, prozradí ji stín
      navratPrvni: [1.5, 1.9],        // obě kouknutí dohromady nejvýš 3 s
      navratDruhy: [0.6, 1],
      navratKroky: 1,                 // dva kroky od dveří
      navratZastaveni: 0.5,           // slyšitelně se zastaví
      volaniPauza: 11,                // nejdřív po tolika s zavolá znovu
      volaniTrva: 3,                  // po tu dobu stojí, aby hlas nepřekryl kroky
      nejvicFint: 0.8,                // vždy zbude šance na obyčejnou kontrolu
    },
    zvyky: { uceni: 0.35, pijeDo: 1 },// jak rychle se učí; „pije hned“ = do 1 s od zavření

    // finty = šance na jednu návštěvu u dveří. ucise = šance se mění podle zvyků hráče.
    noci: [
      {
        id: 'patek', piva: 3, rychlost: 1.5, prodleva: [0.5, 2.2], nejdelsiKlid: 13,
        krknuti: false, proud: true, finty: {}, volani: 0.7, napoveda: true,
        ubytekVydrze: 8,     // na rozkoukanou; další noci mají vydrz.ubytek
      },
      {
        id: 'sobota', piva: 3, rychlost: 1.55, prodleva: [0.4, 1.9], nejdelsiKlid: 13,
        krknuti: true, proud: true, finty: { plany: 0.4 }, volani: 0.7,
      },
      {
        id: 'nedele', piva: 3, rychlost: 1.6, prodleva: [0.4, 1.7], nejdelsiKlid: 12,
        krknuti: true, proud: true, finty: { navrat: 0.45, plany: 0.15 }, volani: 0.7,
      },
      {
        id: 'pondeli', piva: 3, rychlost: 1.65, prodleva: [0.3, 1.5], nejdelsiKlid: 12,
        krknuti: true, proud: false, finty: { ticho: 0.5, plany: 0.2 }, volani: 0.7,
      },
      {
        id: 'svatek', piva: 3, rychlost: 2, prodleva: [0.2, 1], nejdelsiKlid: 11,
        krknuti: true, proud: true, finty: { ticho: 0.25, navrat: 0.25, plany: 0.25 }, volani: 0.7, ucise: true, finale: true,
      },
      {
        // rychlost a finty rostou s vypitými pivy až na plnou hodnotu
        id: 'nekonecna', piva: Infinity, rychlost: 2.3, prodleva: [0.2, 1], nejdelsiKlid: 11,
        krknuti: true, proud: true, finty: { ticho: 0.3, navrat: 0.3, plany: 0.3 }, volani: 0.7, ucise: true,
        narust: { piv: 8, rychlostOd: 1.5, fintyOd: 0.3 },
        vypadky: { cyklus: 5, tma: 2 }, // z každých pěti piv se poslední dvě pijí potmě
      },
    ],
    start: ['loznice', 'kuchyn'],     // náhodně, ať chodí z obou stran
    prvniProdleva: 2,                 // klid na začátku noci
    sance: { dvere: 0.5, druhaStrana: 0.3 }, // jinak zajde do ložnice nebo koupelny

    nacapani: { ticho: 0.4, vysledekPo: 3.4, preskocitPo: 1.4 },
    vypadekPo: 1.1,          // v noci bez proudu ještě chvíli svítí
    maxSnimek: 0.1,          // delší zásek hru zpomalí, neposkočí
  };
  g.CONFIG = CONFIG;
})(globalThis);
