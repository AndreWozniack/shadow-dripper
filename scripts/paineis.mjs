import { vida, mudarVida } from "./dano-cura.mjs";
import { chamarCombate, desenharCombate, montarCombate } from "./combate.mjs";
import { abrirMercado, botaoDoMercado } from "./mercado.mjs";

// Painel do grupo, faixa de dano e cura e barra de ações. Só no Shadowdark.
const ID = "shadow-dripper";
export const esc = texto => foundry.utils.escapeHTML(String(texto ?? ""));
export const ligado = chave => game.settings.get(ID, chave);
const sinal = n => (Number(n) < 0 ? `${n}` : `+${Number(n) || 0}`);
const selecionadas = () => [...new Set((canvas.tokens?.controlled ?? []).map(t => t.actor).filter(a => a?.isOwner && vida(a)))];

// O endereço público guarda arquivos .css por horas, e painel novo com estilo velho fica ilegível.
// O endereço diferente a cada carga da página garante o estilo desta versão.
const estilo = document.createElement("style");
estilo.textContent = `@import url("${new URL("../styles/paineis.css", import.meta.url).pathname}?v=${Date.now()}") layer(modules);`;
document.head.append(estilo);

let grupo, faixa, barra;
let aba = null;
let acoes = [];
let desenho = 0;

/* Posição: cada pessoa arrasta o seu; duplo clique na alça volta ao lugar. */

export function posicionar(el, chave, padrao) {
  const salva = ligado("posicoes")[chave];
  Object.assign(el.style, { left: "", top: "", bottom: "", transform: "" });
  if (salva) {
    el.style.left = `${Math.clamp(salva.left, 0, Math.max(0, innerWidth - 60))}px`;
    el.style.top = `${Math.clamp(salva.top, 0, Math.max(0, innerHeight - 40))}px`;
  } else Object.assign(el.style, padrao());
}

function arrastavel(el, chave) {
  el.addEventListener("pointerdown", inicio => {
    if (inicio.button !== 0 || !inicio.target.closest(".dc-alca")) return;
    inicio.preventDefault();
    const caixa = el.getBoundingClientRect();
    let fim = null;
    const mover = e => {
      if (!fim && Math.hypot(e.clientX - inicio.clientX, e.clientY - inicio.clientY) < 4) return;
      fim = { left: caixa.left + e.clientX - inicio.clientX, top: caixa.top + e.clientY - inicio.clientY };
      Object.assign(el.style, { left: `${fim.left}px`, top: `${fim.top}px`, bottom: "auto", transform: "none" });
    };
    const soltar = () => {
      removeEventListener("pointermove", mover);
      if (fim) game.settings.set(ID, "posicoes", { ...ligado("posicoes"), [chave]: { ...fim, base: innerHeight - fim.top - caixa.height } });
    };
    addEventListener("pointermove", mover);
    addEventListener("pointerup", soltar, { once: true });
  });
  el.addEventListener("dblclick", e => {
    if (!e.target.closest(".dc-alca")) return;
    const { [chave]: _, ...resto } = ligado("posicoes");
    game.settings.set(ID, "posicoes", resto);
  });
}

export function criar(id, chave) {
  const el = document.createElement("section");
  el.id = id;
  el.className = "dc-painel";
  el.hidden = true;
  document.body.append(el);
  arrastavel(el, chave);
  return el;
}

/* Painel do grupo */

export function doGrupo(ficha) {
  const escolha = ficha.getFlag(ID, "grupo");
  if (typeof escolha === "boolean") return escolha;
  return game.users.some(u => !u.isGM && u.character === ficha);
}

function luzAcesa(ficha) {
  const luz = ficha.items.find(i => i.system.light?.active)?.system.light;
  if (!luz) return null;
  // Respeita a opção do sistema que esconde dos jogadores quanto resta de luz.
  const mostra = game.user.isGM ? 2 : game.settings.get("shadowdark", "playerShowLightRemaining");
  const parte = Math.clamp(luz.remainingSecs / (luz.longevityMins * 60), 0, 1);
  return { parte: mostra > 0 ? parte : 1, texto: mostra > 1 ? `${Math.ceil(luz.remainingSecs / 60)} min` : "acesa" };
}

const medidor = (classe, icone, rotulo, parte, texto) => `
  <div class="dc-medidor ${classe}"><b><i class="fa-solid ${icone}"></i> ${rotulo}</b>
    <span class="dc-trilho"><span style="width:${Math.round(parte * 100)}%"></span></span><em>${esc(texto)}</em></div>`;

function cartao(ficha) {
  const pv = vida(ficha);
  const parte = pv.max ? Math.clamp(pv.atual / pv.max, 0, 1) : 0;
  const jogador = ficha.type === "Player";
  const luz = jogador ? luzAcesa(ficha) : null;
  const ca = ficha.system.attributes?.ac?.value ?? ficha.system.ac;
  const efeitos = ficha.appliedEffects
    .filter(e => e.img && (e.statuses.size || e.isTemporary || e.parent.type === "Effect")).slice(0, 7);
  const classes = [
    "dc-cartao",
    pv.atual <= 0 && "caido",
    parte <= 0.33 && "ferido",
    game.combat?.started && game.combat.combatant?.actor === ficha && "vez"
  ].filter(Boolean).join(" ");
  return `
    <article class="${classes}" data-uuid="${ficha.uuid}" data-tooltip="Clique: ir ao token. Duplo clique: ficha.">
      <img class="dc-retrato" src="${esc(ficha.img)}" alt="">
      <div class="dc-corpo">
        <h4>${esc(ficha.name)}</h4>
        ${medidor("pv", pv.navio ? "fa-ship" : "fa-heart", pv.navio ? "Casco" : "PV", parte, `${pv.atual}/${pv.max}`)}
        ${jogador ? medidor("luz", "fa-fire", "Luz", luz?.parte ?? 0, luz?.texto ?? "apagada") : ""}
      </div>
      <div class="dc-lado">
        ${ca == null ? "" : `<span class="dc-ca"><i class="fa-solid fa-shield-halved"></i> CA <b>${esc(ca)}</b></span>`}
        <span class="dc-efeitos">
          ${jogador && ficha.system.hasLuckToken ? '<i class="fa-solid fa-clover" data-tooltip="Tem ficha de sorte"></i>' : ""}
          ${efeitos.map(e => `<img src="${esc(e.img)}" alt="" data-tooltip="${esc(e.name)}">`).join("")}
        </span>
      </div>
    </article>`;
}

function desenharGrupo() {
  const fichas = ligado("mostrarGrupo") ? game.actors.filter(a => vida(a) && doGrupo(a)) : [];
  grupo.hidden = !fichas.length;
  if (grupo.hidden) return;
  fichas.sort((a, b) => a.name.localeCompare(b.name));
  const fechado = ligado("grupoFechado");
  grupo.classList.toggle("fechado", fechado);
  grupo.innerHTML = `
    <header class="dc-alca" data-tooltip="Arraste para mover. Duplo clique volta ao lugar.">
      <i class="fa-solid fa-grip-vertical"></i> Grupo
      ${game.user.isGM ? '<button type="button" data-combate aria-label="Chamar o combate" data-tooltip="Combate! Chama a iniciativa dos personagens da cena e dos tokens selecionados."><i class="fa-solid fa-swords"></i> Combate!</button>' : ""}
      ${botaoDoMercado()}
      <button type="button" data-fechar aria-label="Abrir ou fechar o painel do grupo"><i class="fa-solid fa-chevron-${fechado ? "up" : "down"}"></i></button>
    </header>
    ${fechado ? "" : `<div class="dc-cartoes">${fichas.map(cartao).join("")}</div>`}`;
  posicionar(grupo, "grupo", () => {
    // Acima da lista de jogadores e, se estiver na tela, do quadro de luzes do sistema.
    const topos = ["#players", "#lightTracker"].map(q => document.querySelector(q)?.getBoundingClientRect()).filter(r => r?.height).map(r => r.top);
    const base = Math.min(innerHeight - 90, ...topos);
    return { left: "16px", bottom: `${innerHeight - base + 8}px` };
  });
}

function irAoToken(ficha) {
  const token = ficha.getActiveTokens()[0];
  if (!token) return;
  if (token.isOwner) token.control({ releaseOthers: true });
  if (token.isOwner || token.visible) canvas.animatePan(token.center);
}

function ligarGrupo() {
  const ficha = e => fromUuidSync(e.target.closest("[data-uuid]")?.dataset.uuid ?? "");
  grupo.addEventListener("click", e => {
    if (e.target.closest("[data-fechar]")) return game.settings.set(ID, "grupoFechado", !ligado("grupoFechado"));
    if (e.target.closest("[data-combate]")) return chamarCombate();
    if (e.target.closest("[data-mercado]")) return abrirMercado();
    const alvo = ficha(e);
    if (alvo) irAoToken(alvo);
  });
  grupo.addEventListener("dblclick", e => {
    const alvo = ficha(e);
    if (alvo?.testUserPermission(game.user, "LIMITED")) alvo.sheet.render(true);
  });
}

/* Faixa de dano e cura */

function montarFaixa() {
  faixa.innerHTML = `
    <header class="dc-alca" data-tooltip="Arraste para mover. Duplo clique volta ao lugar."><span class="dc-nome"></span><b class="dc-valor"></b></header>
    <div class="dc-trilho"><span></span></div>
    <div class="dc-botoes">
      <button type="button" data-vida="zerar" data-tooltip="Zerar PV" aria-label="Zerar PV"><i class="fa-solid fa-skull"></i></button>
      <button type="button" data-vida="dano" data-tooltip="Dano (Enter)"><i class="fa-solid fa-angles-down"></i> Dano</button>
      <input type="number" min="0" aria-label="Valor de dano ou cura">
      <button type="button" data-vida="cura" data-tooltip="Cura (Shift+Enter)"><i class="fa-solid fa-angles-up"></i> Cura</button>
      <button type="button" data-vida="encher" data-tooltip="PV no máximo" aria-label="PV no máximo"><i class="fa-solid fa-heart"></i></button>
    </div>`;
  const campo = faixa.querySelector("input");
  faixa.addEventListener("click", e => {
    const acao = e.target.closest("[data-vida]")?.dataset.vida;
    if (acao) aplicar(acao);
  });
  campo.addEventListener("keydown", e => {
    if (e.key === "Escape") campo.blur();
    if (e.key !== "Enter") return;
    e.preventDefault();
    aplicar(e.shiftKey ? "cura" : "dano");
  });
}

async function aplicar(acao) {
  const campo = faixa.querySelector("input");
  const fichas = selecionadas();
  if (acao === "zerar" || acao === "encher") {
    for (const f of fichas) {
      const pv = vida(f);
      await mudarVida([f], acao === "zerar" ? -pv.atual : pv.max - pv.atual);
    }
    return;
  }
  const valor = Math.abs(Math.trunc(Number(campo.value)));
  if (!valor) return campo.focus();
  campo.value = "";
  await mudarVida(fichas, acao === "dano" ? -valor : valor);
}

// Centro da barra de macros, logo acima dela.
function acimaDosAtalhos(folga = 0) {
  const base = document.querySelector("#hotbar")?.getBoundingClientRect();
  return {
    left: base?.width ? `${base.left + base.width / 2}px` : "50%",
    bottom: `${(base?.width ? innerHeight - base.top + 8 : 90) + folga}px`,
    transform: "translateX(-50%)"
  };
}

function desenharFaixa() {
  const fichas = ligado("mostrarFaixa") ? selecionadas() : [];
  faixa.hidden = !fichas.length;
  if (faixa.hidden) return;
  const pvs = fichas.map(vida);
  const soma = campo => pvs.reduce((total, pv) => total + (pv[campo] ?? 0), 0);
  const [nome, valor, cheio] = [".dc-nome", ".dc-valor", ".dc-trilho > span"].map(s => faixa.querySelector(s));
  nome.textContent = fichas.length === 1 ? fichas[0].name : `${fichas.length} selecionados`;
  valor.textContent = fichas.length === 1 ? `${pvs[0].atual}/${pvs[0].max}` : "cada um recebe o valor";
  cheio.style.width = `${soma("max") ? Math.clamp(soma("atual") / soma("max"), 0, 1) * 100 : 0}%`;
  posicionar(faixa, "faixa", () => acimaDosAtalhos());
}

export function focarFaixa() {
  if (!faixa || !ligado("mostrarFaixa") || !selecionadas().length) return false;
  desenharFaixa();
  faixa.querySelector("input").focus();
  return true;
}

/* Barra de ações: chama as mesmas funções da ficha do sistema. */

const cartaoNoChat = item => () => shadowdark.chat.showItemCard(item.uuid);
const doItem = (item, extra) => ({ nome: item.name, img: item.img, item, usar: cartaoNoChat(item), ...extra });

function testes(ficha) {
  return ["str", "dex", "con", "int", "wis", "cha"].map(k => ({
    nome: game.i18n.localize(CONFIG.SHADOWDARK.ABILITIES_LONG[k]),
    info: sinal(ficha.system.abilities[k].mod),
    icone: "fa-dice-d20",
    usar: e => ficha.system.rollStatCheck(k, { skipPrompt: e.shiftKey })
  }));
}

function condicoes(ficha) {
  return Object.values(CONFIG.statusEffects).filter(c => c.id && c.hud !== false).map(c => ({
    nome: game.i18n.localize(c.name),
    img: c.img,
    ativo: ficha.statuses.has(c.id),
    usar: () => ficha.toggleStatusEffect(c.id)
  })).sort((a, b) => a.nome.localeCompare(b.nome));
}

function utilitarios(ficha) {
  const lista = [
    { nome: "Abrir ficha", icone: "fa-id-card", usar: () => ficha.sheet.render(true) },
    { nome: "Iniciativa", icone: "fa-swords", usar: () => ficha.rollInitiative({ createCombatants: true }) }
  ];
  if (ficha.type === "Player" && ficha.system.hasLuckToken) {
    lista.push({ nome: "Gastar sorte", icone: "fa-clover", usar: () => ficha.system.useLuckToken(true) });
  }
  if (game.combat?.started && game.combat.combatant?.actor === ficha) {
    lista.push({ nome: "Passar a vez", icone: "fa-forward-step", usar: () => game.combat.nextTurn() });
  }
  return lista;
}

const magia = (ficha, spell, item, perdida) => doItem(spell, {
  info: item === spell ? "" : item.name,
  apagado: perdida,
  item,
  usar: e => ficha.system.castSpell(spell.uuid, { itemUuid: item.uuid, skipPrompt: e.shiftKey })
});

async function abasDoPersonagem(ficha) {
  const s = ficha.system;
  const ataques = await s.getAttacks();
  // O sistema não casa munição de nome traduzido com a arma: aí a janela precisa abrir para escolher.
  const semMunicaoPadrao = arma => arma.usesAmmunition && !ficha.ammunitionItems(arma.system.ammoClass).length;
  const golpes = tipo => (ataques[tipo] ?? []).map(a => doItem(a.item, {
    info: [a.mainRoll?.bonus || "+0", a.damageRoll?.formula].filter(Boolean).map(t => String(t).replaceAll(" ", "")).join(" · "),
    usar: e => s.rollAttack(a.itemUuid, { attack: { type: tipo }, skipPrompt: e.shiftKey && !semMunicaoPadrao(a.item) })
  }));

  const fisicos = s.getPhysicalItems().filter(i => !i.system.isGem);
  const daFicha = (metodo, item) => ficha.sheet[metodo]({ preventDefault() {}, currentTarget: { dataset: { itemId: item.id } } });
  const inventario = i => {
    const quantos = i.system.quantity > 1 ? `×${i.system.quantity}` : "";
    if (i.type === "Potion") return doItem(i, { info: quantos, usar: () => s.usePotion(i.id) });
    if (i.system.light?.isSource) {
      return doItem(i, {
        info: i.system.light.active ? "acesa" : quantos,
        ativo: i.system.light.active,
        usar: () => ficha.sheet._toggleLightSource(i)
      });
    }
    if (i.system.canBeEquipped) {
      return doItem(i, { info: quantos, ativo: i.system.equipped, usar: () => daFicha("_onToggleEquipped", i) });
    }
    return doItem(i, { info: quantos });
  };
  const luz = i => i.system.light?.isSource;
  const equipa = i => !luz(i) && i.system.canBeEquipped;

  const circulos = {};
  for (const i of ficha.items.filter(i => i.type === "Spell").sort((a, b) => a.name.localeCompare(b.name))) {
    (circulos[i.system.tier] ??= []).push(magia(ficha, i, i, i.system.lost));
  }
  const deItens = [];
  for (const i of fisicos.filter(i => i.system.isIdentified && !i.system.broken)) {
    const usos = i.system.isWand ? (i.system.spells ?? []).map(m => [m.uuid, m.lost])
      : i.system.isScroll ? [[i.system.spellUuid, false]] : [];
    for (const [uuid, perdida] of usos) {
      const spell = uuid && await fromUuid(uuid);
      if (spell) deItens.push(magia(ficha, spell, i, perdida));
    }
  }

  const talentos = Object.values(s.getTalents());
  return {
    Ataques: { "Corpo a corpo": golpes("melee"), "À distância": golpes("ranged") },
    Magias: {
      ...Object.fromEntries(Object.entries(circulos).map(([c, m]) => [`Nível ${c}`, m])),
      "Varinhas e pergaminhos": deItens
    },
    Inventário: {
      "Armas e armaduras (clique equipa)": fisicos.filter(equipa).map(inventario),
      "Luz (clique acende ou apaga)": fisicos.filter(luz).map(inventario),
      "Outros itens": fisicos.filter(i => !luz(i) && !equipa(i)).map(inventario)
    },
    Talentos: {
      ...Object.fromEntries(s.getClassAbilities().map(g => [g.name, g.abilities.map(i => doItem(i, {
        info: i.system.limitedUses ? `${i.system.uses.available}/${i.system.uses.max}` : "",
        apagado: i.system.lost,
        usar: e => s.useAbility(i.uuid, { skipPrompt: e.shiftKey })
      }))])),
      ...Object.fromEntries(talentos.map(t => [t.label, t.items.map(i => doItem(i))])),
      Dádivas: ficha.items.filter(i => i.type === "Boon").map(i => doItem(i))
    },
    Testes: { "": testes(ficha) },
    Efeitos: { "Em vigor": ficha.items.filter(i => i.type === "Effect").map(i => doItem(i)), Condições: condicoes(ficha) },
    Utilitário: { "": utilitarios(ficha) }
  };
}

function abasDaCriatura(ficha) {
  const s = ficha.system;
  const tipo = t => ficha.items.filter(i => i.type === t);
  const golpe = i => doItem(i, {
    info: [i.system.attack?.num && `${i.system.attack.num}×`, sinal(i.system.bonuses?.attackBonus), i.system.damage?.value].filter(Boolean).join(" · "),
    usar: e => s.rollAttack(i.id, { skipPrompt: e.shiftKey })
  });
  return {
    Ataques: { Ataques: tipo("NPC Attack").map(golpe), Especiais: tipo("NPC Special Attack").map(golpe) },
    Magias: { "": tipo("Spell").map(i => magia(ficha, i, i, i.system.lost)) },
    Habilidades: { "": tipo("NPC Feature").map(i => doItem(i)) },
    Testes: { "": testes(ficha) },
    Efeitos: { "Em vigor": tipo("Effect").map(i => doItem(i)), Condições: condicoes(ficha) },
    Utilitário: { "": utilitarios(ficha) }
  };
}

function fichaDaBarra() {
  const tokens = canvas.tokens?.controlled ?? [];
  if (tokens.length > 1) return null;
  const ficha = tokens[0]?.actor ?? (game.user.isGM ? null : game.user.character);
  return ficha?.isOwner && ["Player", "NPC"].includes(ficha.type) ? ficha : null;
}

async function desenharBarra() {
  const vez = ++desenho;
  const ficha = ligado("mostrarBarra") ? fichaDaBarra() : null;
  if (!ficha) {
    barra.hidden = true;
    return;
  }
  const abas = await (ficha.type === "Player" ? abasDoPersonagem(ficha) : abasDaCriatura(ficha));
  if (vez !== desenho) return; // Outro token foi escolhido enquanto este carregava.

  for (const [nome, grupos] of Object.entries(abas)) {
    for (const [titulo, lista] of Object.entries(grupos)) if (!lista.length) delete grupos[titulo];
    if (!Object.keys(grupos).length) delete abas[nome];
  }
  acoes = [];
  const botao = a => {
    const n = acoes.push(a) - 1;
    return `<button type="button" class="dc-acao${a.ativo ? " ativo" : ""}${a.apagado ? " apagado" : ""}" data-acao="${n}">
      ${a.img ? `<img src="${esc(a.img)}" alt="">` : `<i class="fa-solid ${a.icone}"></i>`}<span>${esc(a.nome)}</span>${a.info ? `<em>${esc(a.info)}</em>` : ""}</button>`;
  };
  const aberta = abas[aba];
  barra.hidden = false;
  barra.innerHTML = `
    <header class="dc-alca" data-tooltip="Arraste para mover. Duplo clique volta ao lugar."><i class="fa-solid fa-grip-vertical"></i> ${esc(ficha.name)}</header>
    <nav>${Object.keys(abas).map(n => `<button type="button" data-aba="${n}" class="${n === aba ? "ativo" : ""}" aria-expanded="${n === aba}">${n}</button>`).join("")}</nav>
    ${aberta ? `<div class="dc-menu">${Object.entries(aberta).map(([t, l]) => `${t ? `<h5>${esc(t)}</h5>` : ""}<div>${l.map(botao).join("")}</div>`).join("")}</div>` : ""}`;
  // Embaixo, por cima da faixa de dano e cura. O lugar da faixa fica sempre reservado, para a barra não pular.
  posicionar(barra, "barra", () => acimaDosAtalhos(ligado("mostrarFaixa") ? 86 : 0));
  // Na metade de baixo da tela, o menu abre para cima.
  const salva = ligado("posicoes").barra;
  const sobe = !salva || salva.base < innerHeight / 2;
  barra.classList.toggle("sobe", sobe);
  if (salva && sobe) Object.assign(barra.style, { top: "auto", bottom: `${Math.clamp(salva.base, 0, innerHeight - 80)}px` });
}

function ligarBarra() {
  barra.addEventListener("click", async e => {
    const nome = e.target.closest("[data-aba]")?.dataset.aba;
    if (nome) {
      aba = aba === nome ? null : nome;
      return desenharBarra();
    }
    const n = e.target.closest("[data-acao]")?.dataset.acao;
    if (n !== undefined) await acoes[n].usar(e);
  });
  barra.addEventListener("contextmenu", e => {
    const n = e.target.closest("[data-acao]")?.dataset.acao;
    if (n === undefined) return;
    e.preventDefault();
    acoes[n].item?.sheet.render(true);
  });
}

/* Ligação com o Foundry */

Hooks.once("init", () => {
  if (game.system.id !== "shadowdark") return;
  const refazer = () => redesenhar?.();
  const opcoes = {
    mostrarGrupo: ["Mostrar o painel do grupo", "Retrato, PV, luz e CA dos personagens."],
    mostrarFaixa: ["Mostrar a faixa de dano e cura", "Aparece acima da barra de macros ao selecionar um token."],
    mostrarBarra: ["Mostrar a barra de ações", "Ataques, magias, inventário e testes do token selecionado."],
    mostrarCombate: ["Mostrar os avisos de combate", "Letreiro de combate, pedido de iniciativa e aviso da sua vez."]
  };
  for (const [chave, [name, hint]] of Object.entries(opcoes)) {
    game.settings.register(ID, chave, { name, hint, scope: "client", config: true, type: Boolean, default: true, onChange: refazer });
  }
  game.settings.register(ID, "grupoFechado", { scope: "client", config: false, type: Boolean, default: false, onChange: refazer });
  game.settings.register(ID, "posicoes", { scope: "client", config: false, type: Object, default: {}, onChange: refazer });
});

let redesenhar;

Hooks.once("ready", () => {
  if (game.system.id !== "shadowdark") return;
  grupo = criar("dc-grupo", "grupo");
  faixa = criar("dc-faixa", "faixa");
  barra = criar("dc-barra", "barra");
  ligarGrupo();
  montarFaixa();
  ligarBarra();
  montarCombate();
  redesenhar = foundry.utils.debounce(() => {
    desenharGrupo();
    desenharFaixa();
    desenharBarra();
    desenharCombate();
  }, 60);
  const ganchos = [
    "controlToken", "canvasReady", "updateUser", "createCombat", "updateCombat", "deleteCombat", "createCombatant", "updateCombatant", "deleteCombatant", "collapseSidebar", "renderPlayers", "renderLightSourceTrackerSDv2", "renderHotbar", "renderSceneNavigation", "renderCombatDock", "closeCombatDock", `${ID}.mercado`,
    ...["Actor", "Item", "ActiveEffect"].flatMap(d => [`create${d}`, `update${d}`, `delete${d}`])
  ];
  for (const g of ganchos) Hooks.on(g, () => redesenhar());
  addEventListener("resize", () => redesenhar());
  redesenhar();
});

// O Monk's TokenBar nasce no meio da tela. Se ainda está lá, vai para o lado da lista de jogadores.
// Ele só ganha posição depois deste aviso, por isso a espera.
Hooks.once("renderTokenBar", app => setTimeout(() => {
  if (game.system.id !== "shadowdark" || !app.element?.isConnected) return;
  const caixa = app.element.getBoundingClientRect();
  const noMeio = Math.abs(caixa.left + caixa.width / 2 - innerWidth / 2) < 80 && Math.abs(caixa.top + caixa.height / 2 - innerHeight / 2) < 80;
  if (noMeio) app.setPosition({ left: 226, top: innerHeight - caixa.height - 16 });
}, 500));

Hooks.on("getActorContextOptions", (app, opcoes) => {
  if (game.system.id !== "shadowdark") return;
  const ficha = li => game.actors.get(li.dataset.entryId);
  const opcao = (label, icone, valor) => ({
    label,
    icon: `<i class="fa-solid ${icone}"></i>`,
    visible: li => game.user.isGM && !!vida(ficha(li)) && doGrupo(ficha(li)) !== valor,
    callback: li => ficha(li).setFlag(ID, "grupo", valor)
  });
  opcoes.push(opcao("Mostrar no painel do grupo", "fa-users", true), opcao("Tirar do painel do grupo", "fa-users-slash", false));
});
