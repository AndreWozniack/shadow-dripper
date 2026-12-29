// Modelos de loja. Os itens vêm do compêndio de equipamentos do sistema, com o nome e o preço de lá.
// Cada linha: "item", "item:estoque" ou "item:estoque:preço em PO", para o que o sistema deixa sem preço.
// Sem estoque, não acaba.

export const EQUIPAMENTO = {
  // Uso geral
  tocha: "z3xc7HGysC4ZCU8e", lanterna: "lCWOUkVp4N1geMRt", oleo: "80bCpXdZcj0Cz1fE", pederneira: "ERprfuTIFRFEix9G",
  racoes: "GX6OmWQiE7MzTmjX", mochila: "oSnfz4qcWlUL6cDZ", corda: "6ZRwVHFlh5QiyZWC", arpeu: "fqsLWV46NWH0L53l",
  cravos: "EPndk3DPOEOSvbga", pedecabra: "GbO6CggW71qMkgrG", estrepes: "SzpjMuJrhF5nMJ7H", vara: "15X5GTX96y339EKY",
  espelho: "GUqtnSXkcytZnNiO", frasco: "W2fFimb0y85wmOMb", ferramentas: "mSDuPGnQZA8ArsVP",
  // Armas
  adaga: "C3mc5OlKPSJNMrng", clava: "JM2XN855QYNhgtre", cajado: "9eTpsuEuzL3Vaxge", lanca: "brIFMH0sOVmqX02N",
  maca: "jGZyVuFJnW7QcBFX", machadinha: "3DxwBvjceq0FxcsC", espadacurta: "KQTWQwznjK80gVEU", cimitarra: "DKBDkJ3LcRv8scLv",
  espadalonga: "ZPUhNMmwXXrtbCXi", bastarda: "1T8oUkfkBtYTLNF3", espadagrande: "eqUuf9OGupuGPsBM", machadogrande: "9Pnhl6SOsbf6qDmt",
  martelo: "z98LNu4yOIe1B1eg", chicote: "GgSheZNm2cOQYpZP", corrente: "LW3MgxeOaEPPaiY2",
  // Distância
  arcocurto: "UfHAWj5weH111Bea", arcolongo: "GzA5T0aewhouRsa3", besta: "eeVEJexfirwWzOVu", funda: "FWgFPQDKkBiTMYhd",
  azagaia: "B3ZPeUtbChN8lrDm", zarabatana: "FkcwP4cmpdM5pcOm", shuriken: "sDHZZx1xaCRPmhXY",
  flechas: "tDNafhuDDdiVNUMy", virotes: "iv8fMPiRYfsN8ICy",
  // Proteção
  couro: "EoTEHXApVDS7rHfw", malha: "DeqtKQQzI6HTYvV0", placas: "o0261gnDqGC5hQB1", escudo: "UWp4WkkiaBMSXYPE",
  // Remédios
  unguento: "m857P6MI00wAONTp", estimulante: "dBQr9YPyhvwyPm0g", restaurador: "QV93CYmgcgJ3UCPf", curativo: "VjFsjhM6CZjZ04RT", repelente: "FeoRamUTz5jakMJ8"
};

const lista = texto => texto.split(" ").map(t => {
  const [item, estoque, po] = t.split(":");
  return { item, estoque: estoque ? Number(estoque) : null, po: po ? Number(po) : null };
});

export const MODELOS = {
  armazem: {
    nome: "Armazém", sobre: "tochas, rações, corda e material de exploração", retrato: "halfling-mercador",
    fala: "Ninguém volta por falta de tocha se comprar duas.",
    itens: lista("tocha lanterna:3 oleo pederneira racoes mochila corda arpeu cravos pedecabra estrepes vara espelho:2 frasco")
  },
  armas: {
    nome: "Forja", sobre: "armas corpo a corpo", retrato: "anao-ferreiro",
    fala: "O fio eu garanto. O braço é por sua conta.",
    itens: lista("adaga clava cajado lanca maca machadinha espadacurta espadalonga cimitarra:2 bastarda:2 espadagrande:1 machadogrande:1 martelo:1")
  },
  armaduras: {
    nome: "Armeira", sobre: "armaduras e escudos", retrato: "meio-orc-ferreira",
    fala: "Prove antes. Depois de amassada, não aceito de volta.",
    itens: lista("couro escudo malha:2 placas:1")
  },
  arcos: {
    nome: "Arcos e flechas", sobre: "armas de distância e munição", retrato: "elfa-mercadora",
    fala: "Conte as flechas na ida e na volta.",
    itens: lista("arcocurto arcolongo:2 besta:2 funda azagaia flechas virotes")
  },
  boticario: {
    nome: "Boticário", sobre: "remédios de ervas, com preço sugerido e estoque curto", retrato: "humana-curandeira",
    fala: "Amargo é sinal de que funciona.",
    itens: lista("unguento:3:5 estimulante:2:10 repelente:2:10 restaurador:1:15 curativo:1:15 frasco")
  },
  negro: {
    nome: "Mercado negro", sobre: "material de ladrão, com estoque curto", retrato: "goblin-mercador",
    fala: "Você não me viu, e eu não vi seu rosto.",
    itens: lista("ferramentas:1:5 adaga:3 espadacurta:1 zarabatana:1 shuriken:5 chicote:1 corrente:1 estrepes:3 pedecabra:2 arpeu:1 corda:2 espelho:1 couro:1")
  }
};
