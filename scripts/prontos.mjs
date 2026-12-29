// Cria no mundo os 20 personagens prontos de nível 1, montados com os compêndios do sistema Shadowdark.
// Este arquivo leva só nomes e números. A arte não vem no módulo: se a pasta TOKENS existir
// no servidor, cada ficha usa <classe>-<nome>.webp dela; senão, fica o ícone padrão.
const ID = "shadow-dripper";
const TOKENS = "sda-assets/tokens-pjs";
const P = "Compendium.shadowdark.";
const ANC = { anao: "80h0XXptGDZvGAIZ", elfo: "mpqXJtii4nj4ukKk", goblin: "QG1lAZeLfBtXR6zh", halfling: "rglUPGtBSAAG3dhK", humano: "w3gbUH2DOBxfZPHO", meioorc: "0lJ8Pj0UPsbSSUTm" };
const CLA = { guerreiro: "hO7KrvqDRH6kvftJ", ladrao: "C6wkCa2w5dlgSq7f", mago: "035nuVkU9q2wtMPs", sacerdote: "oZWzXx1WRLg286zD" };
const ANT = { guardiao: "lFoVSBNURSvYTb4U", marinheiro: "4QQNmFHKVIY6aOpW", procurado: "eRi9oX0cqwQwV7tk", nobre: "sBbHjpCaF0iIoDNM", banido: "NIx2lDW62eRK9tLu", menestrel: "Ev3IVBU0Sb7Fcwib", batedor: "FRz7qiokf1r9BcjJ", estudioso: "cDYtsQeu2ZJOlvJp", cirurgiao: "WPurxk1YhBu4ZwzW", orfao: "Ca3oriMsfAdfg7kL", soldado: "UlC61DRdwHpl8dpt", herbalista: "QGPfVeAbnZGwj9S7", joalheiro: "2bf6cUSTzdI7CMHE", rua: "jkZbwzeer9YNCf29" };
const DEU = { gede: "FhDBOHUircue27aV", terragnis: "hNbUUJnD6HIda5tl", madeera: "p91vJhT8FXvb2mLj", perdidos: "r1j3fFsxwgxvIqxl", ord: "w9GdZSr5XYNjIeeR", shune: "bRTH2GeVuEbWw2Dw", ramlaat: "6qeBzYJUTgrMhUcW" };
const IDI = { comum: "DQzHvoMWSZ0eiRWP", merrano: "MtNt0wGJ3OaDVl7x", anao: "DBK9gi6d0SGVlRwv", elfico: "wABiw5UhzG2G8Kpa", silvestre: "Lf6kATbC1uNPLnPi", orc: "1iECxGKqGpV3k6VZ", goblin: "NN9wFGgwk49oOQeN", gigante: "hW4BI5ySXhxQiYiV", draconico: "GVbmj6D47b9lbOHz", diabolico: "b5yBrLaRIl7ZEWKu", reptiliano: "FluOqMSSPoS6hT1H", thaniano: "FQcnF3JQRw9wL7PN", primordial: "ufwua5RXnJXlA0St", celestial: "EP8NdjL8B5xXK7u9" };
const EQU = { couro: "EoTEHXApVDS7rHfw", malha: "DeqtKQQzI6HTYvV0", escudo: "UWp4WkkiaBMSXYPE", arcolongo: "GzA5T0aewhouRsa3", arcocurto: "UfHAWj5weH111Bea", besta: "eeVEJexfirwWzOVu", adaga: "C3mc5OlKPSJNMrng", espadagrande: "eqUuf9OGupuGPsBM", bastarda: "1T8oUkfkBtYTLNF3", espadacurta: "KQTWQwznjK80gVEU", espadalonga: "ZPUhNMmwXXrtbCXi", machadogrande: "9Pnhl6SOsbf6qDmt", lanca: "brIFMH0sOVmqX02N", maca: "jGZyVuFJnW7QcBFX", cajado: "9eTpsuEuzL3Vaxge", flechas: "tDNafhuDDdiVNUMy", virotes: "iv8fMPiRYfsN8ICy", tocha: "z3xc7HGysC4ZCU8e", pederneira: "ERprfuTIFRFEix9G", racoes: "GX6OmWQiE7MzTmjX", corda: "6ZRwVHFlh5QiyZWC", cravos: "EPndk3DPOEOSvbga", arpeu: "fqsLWV46NWH0L53l", vara: "15X5GTX96y339EKY", frasco: "W2fFimb0y85wmOMb", garrafa: "bGrhQMkhE2qwjL4j", oleo: "80bCpXdZcj0Cz1fE", pedecabra: "GbO6CggW71qMkgrG", estrepes: "SzpjMuJrhF5nMJ7H", espelho: "GUqtnSXkcytZnNiO", mochila: "oSnfz4qcWlUL6cDZ", ferramentas: "mSDuPGnQZA8ArsVP", simbolo: "uS2iSw8NLx8V0jb7" };
const MAG = { armadura: "5238nq4yqxIA53wL", luz: "WCWsRH7oi6ARjE6F", maos: "ItN82uLU3PhJFLNm", detectar: "Rt1sdRbZ43mfec1t", missil: "T17hSoJlvZ9kfvNY", sono: "n1I5OLR6M2e0jLbi", encantar: "0VCMisYBNpLkx28M", curar: "N9NvonT0RL6PyiiV", expulsar: "mByUvcHIVEPWscfH", protecao: "ZNBBGiXdR7bEpE79", escudofe: "fWuTV4r9FIUDe1EX", armasagrada: "55VYMMlUp2BhYyeR" };
const TAL = { for2: "6t06nSjj1hd6o5SV", con2: "ZfaFn8TDum3NXYZN", des2: "vIbwotCa1eqCVZMU", sab2: "excvhYcpm1qd09IV", int2: "aRY0hjpvzYpdRbfR", for1: "IDGFaxKnYJWWuWQ7", sab1: "vRW8GSIKWXyOAKbw", ambicioso: "DYWFJu5XeazJYc0P", maestria: "5bpWuaT0KTNzuzCu", carregador: "7JTDRLtHc6FOrIEc", bravura: "F0NXUJcnBOYKzhMi", ataques: "WSm6JESNoyFBnkW2", corpo: "93QoQQ6cI7xa4TCm", robusto: "MW43tnJr6lqE1Ty8", costas: "KLDZKFY6SrqQKSva", costas1: "HzzgAIdhoAyfeItJ", ladroagem: "TiaXUSTLoJpjfyxD", visao: "dTEZW21LUNoYL3JU", poderoso: "LR6h4lXVXwx7AFQ6", vantmagia: "IZZnFjWhZurAIZPP", conj1: "0WmG5j0Wv685YTqO", conjmago: "Td6iQW4hVJLZLVLi", conjsac: "EYRxfb5BUEzH1w3b", aprendendo: "LFMT8qZ6ZL3LvYFM", missil: "VRZxd1xswPr1GaKs", sentidos: "Gf5dApLfOorbQn4R", furtivo: "zkOiprnKS5uttiO6", iniciativa: "UVsf7VJCOrBm42Yz", expulsar: "LfHTnYW8I65x8Y31", divindade: "QxhyKNW4aDQqolMi", magiaextra: "Ey3P0EplF5SHIdey" };
const DACLASSE = { guerreiro: "bravura carregador", ladrao: "costas ladroagem", mago: "aprendendo conjmago missil", sacerdote: "conjsac expulsar divindade" };
const LIVRE = { guerreiro: "mochila", ladrao: "mochila ferramentas", mago: "mochila", sacerdote: "mochila simbolo" };
const ALI = { o: "lawful", n: "neutral", c: "chaotic" };
// talento que soma: [atributo, valor]. A ficha guarda o valor sem o talento, que soma sozinho.
const SOMA = { for2: ["str", 2], con2: ["con", 2], des2: ["dex", 2], sab2: ["wis", 2], int2: ["int", 2], for1: ["str", 1], sab1: ["wis", 1] };
// nome | token | classe | ancestralidade | alinhamento | FOR DES CON INT SAB CAR | PV CA PO | antecedente | divindade | idiomas | talentos | magias | equipamento
const FICHAS = `
Grumby Billows|grumby|guerreiro|halfling|n|7 17 14 11 16 9|8 14 10|guardiao|gede|comum|furtivo con2 maestria:arcolongo||couro arcolongo flechas flechas adaga tocha tocha pederneira racoes corda
Jasper de Reme|jasper|guerreiro|humano|n|16 13 12 12 10 9|5 12 6|marinheiro|gede|comum merrano|ambicioso ataques for2 maestria:espadagrande||couro espadagrande adaga adaga tocha tocha pederneira arpeu corda racoes cravos
Thyria Dagos|thyria|guerreiro|humano|o|17 8 13 12 12 14|6 12 6|procurado|terragnis|comum merrano|ambicioso ataques for2 maestria:bastarda||couro escudo bastarda lanca lanca tocha pederneira arpeu corda racoes cravos vara
Jorbin Elmo-de-ferro|jorbin|guerreiro|anao|o|17 10 16 9 12 11|10 15 4|soldado|madeera|comum anao|robusto for2 maestria:machadogrande||malha machadogrande escudo lanca lanca cravos arpeu corda pederneira tocha tocha vara racoes
Yriel Lirandar|yriel|guerreiro|elfo|o|16 12 14 10 13 9|8 16 7|guardiao|gede|comum elfico silvestre|visao for2 maestria:bastarda||malha bastarda escudo arcolongo flechas cravos arpeu corda racoes pederneira tocha tocha vara
Borg Morde-barril|borg|ladrao|anao|o|16 11 13 11 7 16|7 11 6|nobre|madeera|comum anao|robusto for2||couro espadacurta besta virotes tocha tocha pederneira racoes arpeu corda cravos frasco pedecabra
Elias, o Exilado|elias|ladrao|elfo|n|11 17 13 7 11 6|4 14 5|banido|gede|comum elfico silvestre|visao des2||couro adaga arcocurto flechas tocha tocha pederneira racoes arpeu corda
Sid de Zulara|sid|ladrao|meioorc|n|13 16 9 14 8 12|2 14 7|menestrel|perdidos|comum orc|poderoso costas1||couro adaga adaga besta virotes tocha pederneira racoes arpeu corda
Ralina Biggins|ralina|ladrao|halfling|n|11 17 9 12 8 15|3 14 12|batedor|gede|comum|furtivo iniciativa||couro adaga besta virotes pederneira tocha racoes cravos arpeu corda
Martin Rast|martin|ladrao|humano|n|9 18 10 12 12 14|3 15 9|nobre|perdidos|comum thaniano|ambicioso costas1 des2||couro adaga adaga pederneira tocha racoes cravos corda arpeu
Thorin Gendry|thorin|mago|anao|o|15 14 10 16 10 11|5 12 12|batedor|madeera|comum anao goblin gigante draconico diabolico|robusto vantmagia:maos|armadura luz maos|cajado pedecabra racoes frasco corda arpeu cravos estrepes
Gargesh|gargesh|mago|humano|n|13 10 16 16 9 12|6 10 8|estudioso|ord|comum reptiliano silvestre thaniano diabolico primordial|ambicioso int2 conj1|detectar missil sono|cajado adaga tocha pederneira corda racoes oleo garrafa espelho
Morgatha Yew|morgatha|mago|humano|c|6 9 10 18 11 16|2 9 5|cirurgiao|shune|comum reptiliano thaniano orc diabolico primordial|ambicioso vantmagia:encantar conj1|encantar luz sono|adaga garrafa oleo oleo pederneira espelho racoes estrepes
Zaldini, o Vermelho|zaldini|mago|goblin|c|8 15 11 17 9 12|3 12 8|procurado|ramlaat|comum goblin orc thaniano diabolico draconico|sentidos conj1|encantar maos missil|adaga garrafa vara pederneira tocha racoes oleo oleo arpeu corda
Creeg Espinho-cinza|creeg|mago|humano|o|7 13 10 18 14 11|3 11 6|marinheiro|ord|comum elfico goblin merrano draconico primordial|ambicioso int2 magiaextra|detectar missil sono armadura|cajado adaga oleo pederneira tocha racoes estrepes corda arpeu espelho
Sneech|sneech|sacerdote|goblin|c|12 10 10 9 16 6|4 13 4|orfao|ramlaat|comum goblin diabolico|sentidos conj1|curar expulsar protecao|couro maca escudo pederneira tocha tocha racoes cravos oleo oleo
Calgor Lorwin|calgor|sacerdote|humano|n|15 14 10 10 15 8|3 15 4|soldado|gede|comum silvestre celestial|ambicioso corpo sab2|curar escudofe expulsar|couro escudo maca besta virotes tocha pederneira cravos racoes corda
Mirwina Torby|mirwina|sacerdote|humano|o|12 11 13 14 16 9|6 13 6|herbalista|madeera|comum elfico celestial|ambicioso for1 sab1 conj1|armasagrada curar expulsar|couro espadalonga escudo besta virotes tocha pederneira racoes corda frasco
Elbin Grizzlegut|elbin|sacerdote|anao|o|15 9 11 12 17 8|7 14 10|joalheiro|madeera|comum anao celestial|robusto conj1|curar escudofe expulsar|malha escudo maca besta virotes pederneira cravos arpeu corda racoes
Iraga Draguul|iraga|sacerdote|meioorc|o|16 9 13 10 15 12|5 14 10|rua|terragnis|comum orc celestial|poderoso conj1|armasagrada curar expulsar|malha escudo espadalonga besta virotes racoes cravos arpeu corda pederneira tocha`.trim().split("\n").map(l => l.split("|"));

const lista = s => s.split(" ").filter(Boolean);
const uid = (pack, mapa, k) => { if (!mapa[k]) throw new Error(`Falta "${k}" em ${pack}`); return `${P}${pack}.Item.${mapa[k]}`; };

async function criarProntos() {
  const FP = foundry.applications.apps.FilePicker.implementation;
  const imagens = await FP.browse("data", TOKENS).then(r => r.files, () => []);
  const cache = {};
  const doc = async (pack, mapa, k) => {
    const u = uid(pack, mapa, k);
    const d = cache[u] ??= await fromUuid(u);
    if (!d) throw new Error(`Não achei ${k} (${u})`);
    const o = d.toObject(); delete o._id; delete o.folder; o.sort = 0;
    foundry.utils.setProperty(o, "_stats.compendiumSource", u);
    return o;
  };
  const equip = k => doc("gear", EQU, k);
  // O sistema casa bônus e munição pelo nome do item. Aqui usamos o nome traduzido.
  const trocaChave = (t, de, para) => { for (const e of t.effects) for (const c of (e.system?.changes ?? e.changes)) c.key = c.key.replace(de, para); };

  const dados = [];
  for (const [nome, token, classe, anc, ali, atr, num, ant, deu, idi, tal, mag, eq] of FICHAS) {
    if (game.actors.some(a => a.type === "Player" && a.name === nome)) continue;
    const [str, dex, con, int, wis, cha] = atr.split(" ").map(Number), ab = { str, dex, con, int, wis, cha };
    const [pv, , po] = num.split(" ").map(Number);
    const itens = [];
    let pvMax = pv;
    for (const chave of [...lista(DACLASSE[classe]), ...lista(tal)]) {
      const [k, alvo] = chave.split(":"), t = await doc("talents", TAL, k);
      if (SOMA[k]) ab[SOMA[k][0]] -= SOMA[k][1];
      if (k === "robusto") pvMax -= 2;
      // calcula o Carregador no fim, para contar o +2 de CON do Grumby
      if (k === "carregador") for (const e of t.effects) for (const c of e.system.changes) c.phase = "final";
      if (k === "missil") trocaChave(t, "magic-missile", (await doc("spells", MAG, "missil")).name.slugify());
      if (alvo) {
        const n = (k === "maestria" ? await equip(alvo) : await doc("spells", MAG, alvo)).name;
        trocaChave(t, "REPLACEME", n.slugify()); t.name += ` (${n})`;
        if (k === "maestria") t.system.talentClass = "class";
      }
      itens.push(t);
    }
    for (const k of lista(mag)) itens.push(await doc("spells", MAG, k));
    for (const k of [...lista(eq), ...lista(LIVRE[classe])]) {
      const i = await equip(k);
      if (i.type === "Weapon" || i.type === "Armor") i.system.equipped = true;
      const m = { arcolongo: "flechas", arcocurto: "flechas", besta: "virotes" }[k];
      if (m) i.system.ammoClass = (await equip(m)).name.slugify();
      itens.push(i);
    }
    const img = imagens.find(f => f.endsWith(`/${classe}-${token}.webp`));
    dados.push({
      name: nome, type: "Player", ...(img && { img }), items: itens,
      prototypeToken: { name: nome, actorLink: true, disposition: 1, ...(img && { texture: { src: img } }), sight: { enabled: true } },
      system: {
        abilities: Object.fromEntries(Object.entries(ab).map(([k, v]) => [k, { value: v }])),
        attributes: { hp: { value: pv, max: pvMax } },
        alignment: ALI[ali], level: { value: 1, xp: 0 }, coins: { gp: po, sp: 0, cp: 0 },
        ancestry: uid("ancestries", ANC, anc), class: uid("classes", CLA, classe),
        background: uid("backgrounds", ANT, ant), deity: uid("patrons-and-deities", DEU, deu),
        languages: lista(idi).map(k => uid("languages", IDI, k))
      }
    });
  }
  if (dados.length) {
    const pasta = async (name, folder) => game.folders.find(f => f.type === "Actor" && f.name === name && (f.folder?.id ?? null) === folder) ?? await Folder.create({ name, type: "Actor", folder });
    const dentro = await pasta("Personagens prontos", (await pasta("Jogadores", null)).id);
    dados.forEach(d => d.folder = dentro.id);
    await Actor.createDocuments(dados);
  }
  return { criadas: dados.length, existiam: FICHAS.length - dados.length };
}

// O botão das configurações abre só uma confirmação.
class Prontos extends foundry.applications.api.ApplicationV2 {
  async render() {
    if (!game.user.isGM) return this;
    const sim = await foundry.applications.api.DialogV2.confirm({
      window: { title: "Personagens prontos" },
      content: `<p>Criar as ${FICHAS.length} fichas de nível 1 na pasta <strong>Jogadores &gt; Personagens prontos</strong>? Quem já existe com o mesmo nome não muda.</p>`
    });
    if (!sim) return this;
    try {
      const { criadas, existiam } = await criarProntos();
      ui.notifications.info(`${criadas} fichas criadas; ${existiam} já existiam.`);
    } catch (erro) {
      console.error(ID, erro);
      ui.notifications.error("Não consegui criar os personagens prontos: " + erro.message);
    }
    return this;
  }
}

Hooks.once("init", () => {
  if (game.system.id !== "shadowdark") return;
  game.settings.registerMenu(ID, "prontos", {
    name: "Personagens prontos", label: "Criar fichas", icon: "fa-solid fa-users",
    hint: "Cria 20 personagens de nível 1 (guerreiros, ladrões, magos e sacerdotes) para distribuir aos jogadores.",
    type: Prontos, restricted: true
  });
});
