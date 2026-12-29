import { criar, posicionar, esc, ligado } from "./paineis.mjs";
import { vida } from "./dano-cura.mjs";

// Chamada de combate, espera da iniciativa e aviso de turno. Só no Shadowdark.
// Tudo é lido do próprio combate (marca "chamada"), então quem recarrega a página volta ao mesmo ponto.
const ID = "shadow-dripper";
const doJogador = c => c.actor?.type === "Player";
const falta = c => c.initiative === null;
const chamado = () => game.combats.find(c => !c.started && c.getFlag(ID, "chamada"));

let quadro, letreiro;
let vistos; // O que já foi anunciado nesta tela, para não repetir a cada redesenho.
let recolhido = null;

/* Ações do Mestre */

function novosCombatentes(combate, tokens) {
  const dentro = new Set(combate.combatants.map(c => c.tokenId));
  return [...new Set(tokens)].filter(t => t.actor && !dentro.has(t.id))
    .map(t => ({ tokenId: t.id, sceneId: t.parent.id, actorId: t.actorId, hidden: t.hidden }));
}

const tokensSelecionados = () => (canvas.tokens?.controlled ?? []).map(t => t.document);

// Regra do livro: uma rolagem só para o lado do Mestre, com a maior Destreza entre os monstros.
async function rolarMonstros(combate) {
  const lado = combate.combatants.filter(c => !doJogador(c));
  const sem = lado.filter(falta);
  if (!sem.length) return;
  let valor = lado.find(c => !falta(c))?.initiative;
  if (valor === undefined) {
    const des = Math.max(...lado.map(c => Number(c.actor?.system.abilities?.dex?.mod) || 0));
    const rolagem = await new Roll(`1d20 ${des < 0 ? "-" : "+"} ${Math.abs(des)}`).evaluate();
    await rolagem.toMessage({
      speaker: { alias: "Mestre" },
      flavor: "Iniciativa dos monstros",
      flags: { "core.initiativeRoll": true }
    }, lado.some(c => c.hidden) ? { messageMode: "gm" } : {}); // Emboscada: só o Mestre vê a rolagem.
    valor = rolagem.total;
  }
  await combate.updateEmbeddedDocuments("Combatant", sem.map(c => ({ _id: c.id, initiative: valor })));
}

// Uma rolagem por vez: vários monstros entrando juntos não geram várias rolagens.
let fila = Promise.resolve();
const rolarMestre = combate => (fila = fila.catch(() => {}).then(() => rolarMonstros(combate)));

const rolarJogadores = combate => {
  const sem = combate.combatants.filter(c => doJogador(c) && falta(c)).map(c => c.id);
  return sem.length ? combate.rollInitiative(sem) : null;
};

const esperar = ms => new Promise(pronto => setTimeout(pronto, ms));

// No empate, os jogadores vão primeiro e os monstros continuam juntos.
let comecando = false;
async function comecar(combate) {
  if (comecando || combate.started) return;
  comecando = true;
  try {
    if (combate.combatants.some(falta)) {
      await rolarMestre(combate);
      await rolarJogadores(combate);
      await esperar(2500); // Deixa o dado 3D parar e o sentido horário reordenar.
    }
    const monstros = combate.combatants.filter(c => !doJogador(c) && !falta(c));
    const empate = combate.combatants.some(c => doJogador(c) && monstros.some(m => m.initiative === c.initiative));
    if (empate) await combate.updateEmbeddedDocuments("Combatant", monstros.map(c => ({ _id: c.id, initiative: c.initiative - 0.5 })));
    if (!combate.started) await combate.startCombat();
  } finally {
    comecando = false;
  }
}

export async function chamarCombate() {
  if (!game.user.isGM) return;
  if (!canvas.scene) return ui.notifications.warn("Abra uma cena antes de chamar o combate.");
  if (game.combat?.started) return ui.notifications.warn("Já há um combate em andamento. Encerre-o antes de chamar outro.");
  if (chamado()) return ui.notifications.warn("O combate já foi chamado. Veja o quadro na tela.");
  const tokens = [...canvas.scene.tokens.filter(t => t.actor?.type === "Player"), ...tokensSelecionados()];
  if (!tokens.length) return ui.notifications.warn("Não há personagens na cena nem tokens selecionados.");
  let combate = game.combat;
  if (combate) await combate.resetAll();
  else combate = await getDocumentClass("Combat").create({ scene: canvas.scene.id });
  if (!combate.active) await combate.activate();
  const postos = await combate.createEmbeddedDocuments("Combatant", novosCombatentes(combate, tokens));
  await rolarMestre(combate);
  await combate.setFlag(ID, "chamada", { hora: Date.now(), postos: postos.map(c => c.id) });
}

const acoesDoMestre = {
  async juntar(combate) {
    const novos = novosCombatentes(combate, tokensSelecionados());
    if (!novos.length) return ui.notifications.warn("Selecione na cena os tokens que vão entrar na luta.");
    const postos = await combate.createEmbeddedDocuments("Combatant", novos);
    await combate.setFlag(ID, "chamada.postos", [...combate.getFlag(ID, "chamada").postos, ...postos.map(c => c.id)]);
  },
  comecar,
  // Cancelar tira da luta só quem o botão colocou.
  async fechar(combate) {
    const postos = combate.getFlag(ID, "chamada").postos.filter(id => combate.combatants.has(id));
    await combate.unsetFlag(ID, "chamada");
    await combate.deleteEmbeddedDocuments("Combatant", postos);
  }
};

// Só um Mestre conectado começa a luta. A espera deixa o dado 3D parar e o sentido horário reordenar.
const talvezComecar = foundry.utils.debounce(() => {
  if (!game.users.activeGM?.isSelf) return;
  const combate = chamado();
  if (!combate || combate.combatants.some(falta)) return;
  if (combate.combatants.some(doJogador) && combate.combatants.some(c => !doJogador(c))) comecar(combate);
}, 2500);

/* Telas */

function anunciar(titulo, texto = "", classe = "") {
  letreiro.className = `dc-letreiro ${classe}`;
  letreiro.innerHTML = `<strong>${esc(titulo)}</strong>${texto ? `<span>${esc(texto)}</span>` : ""}`;
  letreiro.hidden = false;
  letreiro.getAnimations().forEach(a => a.cancel());
  const parado = matchMedia("(prefers-reduced-motion: reduce)").matches;
  letreiro.animate([
    { opacity: 0, transform: parado ? "none" : "scale(1.25)" },
    { opacity: 1, transform: "none", offset: 0.12 },
    { opacity: 1, transform: "none", offset: 0.82 },
    { opacity: 0, transform: "none" }
  ], { duration: 2800, easing: "ease-out" }).onfinish = () => { letreiro.hidden = true; };
}

const cabeca = texto => `<header class="dc-alca" data-tooltip="Arraste para mover. Duplo clique volta ao lugar."><i class="fa-solid fa-grip-vertical"></i> ${texto}</header>`;
const nomes = lista => esc(lista.map(c => c.name).join(", "));

function quadroDoMestre(combate) {
  const jogadores = combate.combatants.filter(doJogador);
  const monstros = combate.combatants.filter(c => !doJogador(c));
  const faltam = jogadores.filter(falta);
  const prontos = monstros.length && !monstros.some(falta);
  return `${cabeca("Combate: iniciativa")}
    <ul>${jogadores.map(c => `<li class="${falta(c) ? "" : "pronto"}"><i class="fa-solid ${falta(c) ? "fa-hourglass-half" : "fa-check"}"></i> ${esc(c.name)} <em>${falta(c) ? "falta rolar" : "rolou"}</em></li>`).join("")}
      <li class="${prontos ? "pronto" : ""}"><i class="fa-solid ${prontos ? "fa-check" : monstros.length ? "fa-hourglass-half" : "fa-triangle-exclamation"}"></i> Monstros <em>${monstros.length ? `${monstros.length} na luta` : "nenhum na luta"}</em></li></ul>
    <p>${!monstros.length ? "Selecione os monstros na cena e clique em Juntar selecionados."
      : faltam.length ? "A luta começa sozinha quando todos rolarem." : "Todos rolaram. Começando..."}</p>
    <div class="dc-linha">
      <button type="button" data-mestre="juntar">Juntar selecionados</button>
      <button type="button" data-mestre="comecar">${faltam.length ? "Rolar por quem falta e começar" : "Começar agora"}</button>
      <button type="button" data-mestre="fechar">Cancelar</button>
    </div>`;
}

function quadroDoJogador(combate) {
  const meus = combate.combatants.filter(c => c.isOwner && falta(c));
  const faltam = combate.combatants.filter(c => doJogador(c) && falta(c));
  if (meus.length) {
    return `${cabeca("Iniciativa")}<h2>Combate!</h2><p>Rolem a iniciativa</p>
      ${meus.map(c => `<button type="button" class="dc-rolar" data-rolar="${c.id}"><i class="fa-solid fa-dice-d20"></i> Rolar${meus.length > 1 ? `: ${esc(c.name)}` : " iniciativa"}</button>`).join("")}`;
  }
  return `${cabeca("Combate: iniciativa")}<p>${faltam.length ? `Esperando: ${nomes(faltam)}` : "Todos rolaram. A luta vai começar."}</p>`;
}

function quadroDaVez(combate, c) {
  const pv = vida(c.actor);
  const caido = doJogador(c) && pv && pv.atual <= 0;
  const chave = `${combate.id}.${combate.round}.${c.id}`;
  const fechado = recolhido === chave;
  const texto = caido ? `
      <p><b>Você está inconsciente e morrendo.</b></p>
      <ul><li>No primeiro turno caído, role 1d4 + CON (mínimo 1): é em quantas rodadas você morre.</li>
      <li>Nos turnos seguintes, role 1d20. Com 20 natural, você se levanta com 1 PV.</li>
      <li>Um aliado Adjacente pode estabilizar você com INT CD 15.</li></ul>` : `
      <ul><li><b>Primeiro:</b> baixe seus temporizadores de magias e efeitos.</li>
      <li><b>Mova-se até Perto e faça 1 ação</b>, na ordem que quiser. Dá para dividir o movimento.</li>
      <li><b>Ações:</b> atacar, conjurar uma magia ou improvisar.</li>
      <li><b>Sem ação?</b> Mova-se Perto de novo.</li>
      <li><b>Não gasta a ação:</b> levantar-se, falar, beber poção, ativar item mágico.</li></ul>`;
  return `${cabeca(`Sua vez: ${esc(c.name)}`)}
    ${fechado ? "" : texto}
    <div class="dc-linha"><button type="button" data-recolher="${chave}">${fechado ? "O que posso fazer?" : "Esconder dicas"}</button>
      <button type="button" class="dc-passar" data-passar="${c.id}"><i class="fa-solid fa-forward-step"></i> Passar a vez</button></div>`;
}

export function desenharCombate() {
  if (!quadro) return;
  const mostra = ligado("mostrarCombate");
  const pedido = chamado();
  const luta = game.combat?.started ? game.combat : null;
  const c = luta?.combatant;
  const minha = c && !game.user.isGM && c.isOwner;

  // Anúncios: só quando algo mudou desde o último desenho.
  const agora = {
    chamada: pedido ? `${pedido.id}.${pedido.getFlag(ID, "chamada").hora}` : null,
    vez: c ? `${luta.id}.${luta.round}.${doJogador(c) || minha ? c.id : "mestre"}` : null
  };
  if (vistos && mostra) {
    if (agora.chamada && agora.chamada !== vistos.chamada) {
      // Quem tem de rolar já vê o quadro grande com o botão. O letreiro é para os demais.
      if (game.user.isGM || !pedido.combatants.some(c => c.isOwner && falta(c))) anunciar("Combate!", "Rolem a iniciativa", "combate");
    } else if (agora.vez && agora.vez !== vistos.vez) {
      if (minha) anunciar("É a sua vez!", c.name, "sua");
      else anunciar(doJogador(c) ? `Vez de ${c.name}` : "Vez do Mestre", "", "outro");
    }
  }
  vistos = agora;

  const html = !mostra ? "" : pedido ? (game.user.isGM ? quadroDoMestre(pedido) : quadroDoJogador(pedido))
    : minha ? quadroDaVez(luta, c) : "";
  quadro.hidden = !html;
  if (!html) return;
  quadro.classList.toggle("grande", html.includes("data-rolar"));
  quadro.innerHTML = html;
  // O pedido de iniciativa fica no meio. Os outros quadros ficam à direita, longe do mapa e da barra de ações.
  posicionar(quadro, "combate", () => {
    if (quadro.classList.contains("grande")) return { left: "50%", top: "30%", transform: "translateX(-50%)" };
    const lateral = document.querySelector("#sidebar")?.getBoundingClientRect().left || innerWidth;
    return { left: `${Math.max(12, lateral - quadro.offsetWidth - 12)}px`, top: "165px" };
  });
}

export function montarCombate() {
  letreiro = document.createElement("div");
  letreiro.id = "dc-letreiro";
  letreiro.hidden = true;
  letreiro.setAttribute("role", "status");
  document.body.append(letreiro);
  quadro = criar("dc-combate", "combate");
  quadro.addEventListener("click", async e => {
    const botao = e.target.closest("button");
    if (!botao) return;
    const { rolar, mestre, recolher, passar } = botao.dataset;
    if (recolher) {
      recolhido = recolhido === recolher ? null : recolher;
      return desenharCombate();
    }
    botao.disabled = true; // Clique duplo não rola nem passa a vez duas vezes.
    try {
      if (rolar) await chamado()?.rollInitiative([rolar]);
      else if (passar && game.combat?.combatant?.id === passar) await game.combat.nextTurn();
      else if (mestre && chamado()) await acoesDoMestre[mestre](chamado());
    } finally {
      botao.disabled = false;
    }
  });
  for (const g of ["createCombatant", "updateCombatant", "deleteCombatant", "updateCombat"]) Hooks.on(g, () => talvezComecar());
  // Monstro que entra pelo rastreador ou pelo token também rola, não só o do botão.
  Hooks.on("createCombatant", c => {
    if (game.users.activeGM?.isSelf && c.parent === chamado() && !doJogador(c)) rolarMestre(c.parent);
  });
  // Luta iniciada pelo rastreador antes da hora: rola por quem falta e volta ao primeiro da ordem.
  Hooks.on("updateCombat", async (combate, mudou) => {
    if (mudou.round !== 1 || !game.users.activeGM?.isSelf) return;
    if (!combate.getFlag(ID, "chamada") || !combate.combatants.some(falta)) return;
    ui.notifications.info("A luta começou sem todas as iniciativas. Rolei por quem faltava.");
    await rolarMestre(combate);
    await rolarJogadores(combate);
    await esperar(1000);
    if (combate.round === 1 && combate.turn !== 0) await combate.update({ turn: 0 });
  });
}

Hooks.on("getSceneControlButtons", controls => {
  const ferramentas = controls.tokens?.tools;
  if (!ferramentas || game.system.id !== "shadowdark" || !game.user.isGM) return;
  ferramentas.chamarCombate = {
    name: "chamarCombate",
    title: "Combate! Chamar a iniciativa",
    icon: "fa-solid fa-swords",
    order: Object.keys(ferramentas).length,
    button: true,
    onChange: () => chamarCombate()
  };
});
