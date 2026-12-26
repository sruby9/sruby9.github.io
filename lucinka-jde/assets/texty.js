/* Všechny texty hry. */
(function (g) {
  g.TEXTY = {
    nazev: 'Lucinka jde',
    podtitul: 'Dopij. A nenech se načapat.',
    start: 'Lehnout na gauč',
    sluchatka: 'Nasaď si sluchátka. Uslyšíš, odkud jde.',
    klavesy: 'Na počítači: A = {napoj}, D = dělám.',
    vlnka: 'Ukazovat kroky i na okraji obrazu',
    delam: 'DĚLÁM',

    vyberNoc: 'Vyber noc',
    zamceno: 'zatím zamčeno',
    zpet: 'Výběr noci',

    noci: {
      patek:   { nadpis: 'Pátek',   zkratka: 'Pá', vyhra: 'Přežil jsi pátek.',   dovetek: 'Zítra je sobota. Lucinka má volno.', dal: 'Dál na sobotu' },
      sobota:  { nadpis: 'Sobota',  zkratka: 'So', vyhra: 'Přežil jsi sobotu.',  dovetek: 'Zítra je neděle. Lucinka má podezření.', dal: 'Dál na neděli',
        uvod: 'Nepij dlouho v kuse, krkneš si. A ne vždycky otevře.' },
      nedele:  { nadpis: 'Neděle',  zkratka: 'Ne', vyhra: 'Přežil jsi neděli.',  dovetek: 'Zítra je pondělí. Hlásí bouřku.', dal: 'Dál na pondělí',
        uvod: 'Když zavře, ještě nemusí být pryč.' },
      pondeli: { nadpis: 'Pondělí', zkratka: 'Po', vyhra: 'Přežil jsi pondělí.', dovetek: 'Zítra je svátek. Lucinka už tě má přečteného.', dal: 'Dál na svátek',
        uvod: 'Vypadl proud. Když ztichne, hlídej stín pod dveřmi.' },
      svatek:  { nadpis: 'Svátek',  zkratka: 'Sv', vyhra: 'Přežil jsi svátek.',  dovetek: 'Lucinka si otevřela plzeň taky. A jednu přinesla tobě.', dal: 'Dál na nekonečnou noc',
        uvod: 'Dneska už ví, jak to děláš.' },
      nekonecna: { nadpis: 'Nekonečná noc', zkratka: '∞', uvod: 'Pij, dokud tě nechytí.' },
    },

    napoveda: {
      pij: 'Drž {NAPOJ} a pij',
      vlevo: 'Slyšíš? Jde zleva',
      vpravo: 'Slyšíš? Jde zprava',
      klika: 'Klika! Drž DĚLÁM',
      drz: 'Nepouštěj, kouká',
      pryc: 'Je pryč. Pij dál',
      vydrz: 'Předstírání unavuje. Šetři Výdrž',
    },

    udalosti: {
      krknuti: 'Krk! To slyšela',
      vycerpan: 'Došla ti Výdrž!',
      tma: 'Zase vypadl proud',
      svetlo: 'Proud je zpátky',
      volani: '„Milane, co děláš?“',
    },
    konec: { milane: '„Milane…“', milaneNahlas: 'Milane.', posun: '„Posuň se.“', posunNahlas: 'Posuň se.' },
    volaniNahlas: 'Milane, co děláš?',

    prace: {
      pradlo: 'Milda skládá prádlo',
      vysavac: 'Milda luxuje',
      notebook: 'Milda čučí do notebooku',
      prach: 'Milda utírá prach',
    },

    hlavniHlaska: 'Milane, neválej se tu jak starej fotr!',
    dalsiHlasky: [
      'To je dneska kolikátý, Milane?',
      'Ten gauč už má tvůj tvar!',
      'Jasně. A nádobí se umyje samo, že jo?',
      'Já se otočím na pět minut!',
    ],

    vysledek: {
      zbyvalo: 'Zbývalo',
      vypito: 'Vypito',
      rekord: 'Rekord',
      novyRekord: 'Nový rekord!',
      vydrzel: 'Vydržel jsi',
      trest: 'Trest',
      znovu: 'Ještě jednou',
      proc: {
        zleva: 'Přišla zleva z chodby.',
        zprava: 'Přišla zprava z kuchyně.',
        kroky: 'Kroky byly slyšet {s} s, pak cvakla klika.',
        ticho: 'Pak stála {s} s potichu za dveřmi.',
        navrat: 'Zavřela, zastavila se a klika cvakla podruhé.',
        pil: 'A ty jsi pil dál.',
        valel: 'A ty ses válel dál.',
        pozde: 'Práci jsi začal předstírat pozdě.',
        vycerpan: 'A tobě zrovna došla Výdrž.',
      },
    },
    tresty: ['Vynést koš', 'Umýt nádobí', 'Vyluxovat', 'Jet s ní do nábytku'],

    vyhra: { cas: 'Dopito za {s} s', rekord: 'Dopito za {s} s. Tvůj rekord!', nejlepsi: 'Dopito za {s} s, rekord je {r} s', znovu: 'Zahrát znovu' },
    zvyky: { // jen ve svátek: čeho si na hráči všimla
      brzyPije: 'Všimla si, že piješ hned, jak zavře.',
      brzySchova: 'Všimla si, že se schováváš už při prvních krocích.',
      pozdeSchova: 'Všimla si, že to necháváš na poslední chvíli.',
    },
    pauza: { nadpis: 'Pauza', text: 'Pokračuješ, jakmile podržíš jedno z tlačítek.' },
    zasoba: 'Zbývá plechovek: {n}',
    vypitoPlechovek: 'Vypito: {n}',
    pauzaTlacitko: 'Pozastavit hru',
  };
})(globalThis);
