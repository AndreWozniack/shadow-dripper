import { doGrupo, esc } from "./paineis.mjs";
import { LIMITE, emCobre, emFila, entrega, pagar, precoDaLinha, precoEmTexto, recusa } from "./mercado-regras.mjs";
import { EQUIPAMENTO, MODELOS } from "./mercado-modelos.mjs";

// Mercado: lojas do Mestre, compra dos jogadores e entrega direta de itens. Só no Shadowdark.
const ID = "shadow-dripper";
const CONSULTA = `${ID}.mercado`;
const { ApplicationV2, DialogV2 } = foundry.applications.api;
const lojas = () => game.settings.get(ID, "lojas");
const abertas = () => lojas().filter(l => l.aberta);
const copia = dados => foundry.utils.deepClone(dados);
const avisar = erro => ui.notifications.warn(erro.message);

// Qualquer tipo que o sistema trate como item físico, inclusive os criados por outros módulos.
const fisico = tipo => !!CONFIG.Item.dataModels[tipo]?.prototype?.isPhysical;

/* Mudanças: todas passam pelo Foundry de um só Mestre, uma de cada vez. */

const naVez = emFila();
const salvar = lista => game.settings.set(ID, "lojas", lista);

async function mudarLoja(id, mudar) {
  const lista = copia(lojas());
  const loja = lista.find(l => l.id === id);
  if (!loja) throw new Error("Essa loja não existe mais.");
  mudar(loja);
  await salvar(lista);
}

function mudarLinha(id, linhaId, mudar) {
  return mudarLoja(id, loja => {
    const linha = loja.itens.find(i => i.id === linhaId);
    if (!linha) throw new Error("Esse item não está mais na loja.");
    mudar(linha);
  });
}

async function porNaFicha(ficha, item, qtd) {
  const { criar, atualizar } = entrega(item, qtd, ficha.items.contents);
  if (criar.length) await ficha.createEmbeddedDocuments("Item", criar);
  if (atualizar.length) await ficha.updateEmbeddedDocuments("Item", atualizar);
}

const cargaDe = ficha => ({ usada: ficha.system.getSlotUsage().total, max: ficha.system.slots });
const passouDaCarga = ficha => {
  const { usada, max } = cargaDe(ficha);
  return usada > max;
};

const contar = texto => ChatMessage.create({ content: `<p><i class="fa-solid fa-sack"></i> ${texto}</p>` });
const vezes = (qtd, item) => `${qtd > 1 ? `${qtd}× ` : ""}<strong>${esc(item.name)}</strong>`;

const soMestre = {
  async criar({ id, dados }) {
    await salvar([...copia(lojas()), { nome: "Nova loja", img: "icons/svg/item-bag.svg", fala: "", itens: [], ...dados, id, aberta: false }]);
  },
  async apagar({ loja }) {
    await salvar(copia(lojas()).filter(l => l.id !== loja));
  },
  async loja({ loja, campos }) {
    await mudarLoja(loja, l => Object.assign(l, campos));
  },
  async juntar({ loja, linhas }) {
    await mudarLoja(loja, l => l.itens.push(...linhas));
  },
  async linha({ loja, linha, campos }) {
    await mudarLinha(loja, linha, i => foundry.utils.mergeObject(i, campos));
  },
  async tirar({ loja, linha }) {
    await mudarLoja(loja, l => { l.itens = l.itens.filter(i => i.id !== linha); });
  },
  async dar({ item, qtd, fichas }) {
    if (!Number.isInteger(qtd) || qtd < 1 || qtd > LIMITE) throw new Error(`A quantidade precisa ser de 1 a ${LIMITE}.`);
    const alvos = fichas.map(id => game.actors.get(id)).filter(a => a?.type === "Player");
    if (!alvos.length) throw new Error("Escolha pelo menos um personagem.");
    for (const ficha of alvos) await porNaFicha(ficha, item, qtd);
    await contar(`${alvos.map(a => `<strong>${esc(a.name)}</strong>`).join(", ")} ${alvos.length > 1 ? "receberam" : "recebeu"} ${vezes(qtd, item)}.`);
    return { cheias: alvos.filter(passouDaCarga).map(a => a.name) };
  }
};

async function comprar({ loja: lojaId, linha: linhaId, ficha: fichaId, qtd, visto }, usuario) {
  const ficha = game.actors.get(fichaId);
  if (ficha?.type !== "Player" || !ficha.testUserPermission(usuario, "OWNER")) throw new Error("Esse personagem não é seu.");
  const loja = lojas().find(l => l.id === lojaId);
  const linha = loja?.itens.find(i => i.id === linhaId);
  const bolsa = { ...ficha.system.coins };
  const motivo = recusa({ aberta: loja?.aberta, linha, qtd, visto, bolsa });
  if (motivo) throw new Error(motivo);

  // Se uma etapa falhar, as anteriores voltam atrás: ninguém paga sem receber nem recebe sem pagar.
  const total = precoDaLinha(linha) * qtd;
  const item = copia(linha.item);
  const estoque = soma => mudarLinha(lojaId, linhaId, i => { if (i.estoque !== null) i.estoque += soma; });
  const desfazer = [];
  try {
    if (linha.estoque !== null) {
      await estoque(-qtd);
      desfazer.push(() => estoque(qtd));
    }
    if (total) {
      await ficha.update({ "system.coins": pagar(bolsa, total) });
      desfazer.push(() => ficha.update({ "system.coins": bolsa }));
    }
    await porNaFicha(ficha, item, qtd);
  } catch (erro) {
    console.error(`${ID} |`, erro);
    for (const volta of desfazer.reverse()) await volta();
    throw new Error("A compra falhou e foi desfeita. Avise o Mestre.");
  }
  await contar(`<strong>${esc(ficha.name)}</strong> ${total ? "comprou" : "pegou"} ${vezes(qtd, item)} em ${esc(loja.nome)}${total ? ` por ${precoEmTexto(total)}` : ""}.`);
  return { cheias: passouDaCarga(ficha) ? [ficha.name] : [] };
}

// O servidor informa quem fez o pedido; o que vem nos dados não vale como identidade.
function atender({ acao, ...dados }, { user }) {
  return naVez(() => {
    if (acao === "comprar") return comprar(dados, user);
    if (!user.isGM || !Object.hasOwn(soMestre, acao)) throw new Error("Só o Mestre pode fazer isso.");
    return soMestre[acao](dados);
  });
}

async function pedir(acao, dados) {
  const mestre = game.users.activeGM;
  if (!mestre) throw new Error("Não há Mestre conectado. Tente quando ele entrar.");
  const pedido = { acao, ...dados };
  const feito = mestre.isSelf ? await atender(pedido, { user: game.user }) : await mestre.query(CONSULTA, pedido, { timeout: 20000 });
  for (const nome of feito?.cheias ?? []) ui.notifications.warn(`${nome} passou do limite de carga.`);
  return feito ?? {};
}

/* Achar itens: mundo e compêndios, pelo nome. */

const semAcento = texto => String(texto ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

function procurar(texto) {
  const partes = semAcento(texto).split(/\s+/).filter(Boolean);
  if (partes.join("").length < 2) return [];
  const serve = i => fisico(i.type) && partes.every(p => semAcento(i.name).includes(p));
  const achados = game.items.filter(serve).map(i => ({ uuid: i.uuid, nome: i.name, img: i.img, de: "Mundo" }));
  for (const pack of game.packs) {
    if (pack.documentName !== "Item") continue;
    for (const i of pack.index) if (serve(i)) achados.push({ uuid: i.uuid, nome: i.name, img: i.img, de: pack.title });
  }
  return achados.sort((a, b) => a.nome.localeCompare(b.nome)).slice(0, 60);
}

async function copiarItem(uuid) {
  const item = await fromUuid(uuid);
  if (item?.documentName !== "Item") throw new Error("Isso não é um item.");
  if (!fisico(item.type)) throw new Error(`${item.name} não é um item físico.`);
  // Efeito com escolha em aberto (qual arma, qual atributo): o sistema pergunta ao Mestre agora.
  const pergunta = JSON.stringify(item.toObject().effects).includes("REPLACEME");
  const dados = pergunta ? await shadowdark.effects.createItemWithEffect(item) : item.toObject();
  if (!dados?.system) throw new Error("O item ficou de fora porque faltou escolher o efeito.");
  if (item.pack) foundry.utils.setProperty(dados, "_stats.compendiumSource", item.uuid);
  for (const campo of ["_id", "folder", "sort", "ownership"]) delete dados[campo];
  return dados;
}

const novaLinha = item => ({
  id: foundry.utils.randomID(),
  item,
  preco: { gp: item.system.cost?.gp ?? 0, sp: item.system.cost?.sp ?? 0, cp: item.system.cost?.cp ?? 0 },
  gratis: false,
  estoque: null
});

// Pergunta de qual modelo partir. Devolve a chave ou "" para loja vazia; outra coisa se o Mestre desistir.
function escolherModelo() {
  const opcao = (valor, nome, sobre) => `<label class="dc-modelo"><input type="radio" name="modelo" value="${valor}" ${valor ? "" : "checked"}> <span><strong>${nome}</strong><br><small>${sobre}</small></span></label>`;
  return DialogV2.wait({
    window: { title: "Nova loja", icon: "fa-solid fa-store" },
    position: { width: 420 },
    content: opcao("", "Loja vazia", "você escolhe os itens") + Object.entries(MODELOS).map(([chave, m]) => opcao(chave, m.nome, m.sobre)).join(""),
    buttons: [
      { action: "criar", label: "Criar", icon: "fa-solid fa-check", default: true, callback: (evento, botao) => botao.form.elements.modelo.value },
      { action: "cancelar", label: "Cancelar", icon: "fa-solid fa-xmark", callback: () => false }
    ],
    rejectClose: false
  });
}

async function lojaDoModelo(chave) {
  const { nome, fala, retrato, itens } = MODELOS[chave];
  const faltam = [];
  const linhas = await Promise.all(itens.map(async ({ item, estoque, po }) => {
    const dados = await copiarItem(`Compendium.shadowdark.gear.Item.${EQUIPAMENTO[item]}`).catch(() => null);
    if (!dados) return void faltam.push(item);
    const linha = novaLinha(dados);
    return { ...linha, estoque, preco: po ? { gp: po, sp: 0, cp: 0 } : linha.preco };
  }));
  if (faltam.length) ui.notifications.warn(`Itens do modelo que não achei no compêndio: ${faltam.join(", ")}.`);
  return { nome, fala, img: `modules/${ID}/assets/tokens/npcs/${retrato}.webp`, itens: linhas.filter(Boolean) };
}

async function itensSoltos(evento) {
  const dados = foundry.applications.ux.TextEditor.implementation.getDragEventData(evento);
  if (dados.type === "Item") return [dados.uuid];
  if (dados.type !== "Folder") return [];
  const pasta = await fromUuid(dados.uuid);
  if (pasta?.type !== "Item") return [];
  const todas = [pasta, ...pasta.getSubfolders(true)];
  return todas.flatMap(p => p.contents).filter(i => fisico(i.type)).map(i => i.uuid);
}

/* Janela */

const pacote = item => (item.system.quantity > 1 ? ` <small>(${item.system.quantity} un.)</small>` : "");
const faixa = texto => `<div class="SD-banner">${texto}</div>`;
const quadro = (titulo, texto) => `<div class="SD-box"><div class="header"><label>${titulo}</label><span></span></div><div class="content">${texto}</div></div>`;
const cabeca = (retrato, frase, titulo) => `<header class="SD-header dc-loja">${retrato}<div class="dc-fala">${frase}</div><div class="SD-title">${titulo}</div></header>`;
const imagem = src => `<img src="${esc(src)}" alt="">`;
const meusPersonagens = () => game.actors.filter(a => a.type === "Player" && a.isOwner);

class Mercado extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "dc-mercado",
    classes: ["themed", "theme-light"],
    window: { title: "Mercado", icon: "fa-solid fa-store", resizable: true },
    position: { width: 760, height: 660 }
  };

  loja = null;
  ficha = null;
  busca = "";
  aberto = null; // Item com a descrição à mostra.
  presente = null;
  recebem = null;
  qtd = 1;
  ocupado = false;
  atrasado = false;

  async _renderHTML() {
    return game.user.isGM ? this.#mestre() : this.#jogador();
  }

  _replaceHTML(html, conteudo) {
    const foco = conteudo.contains(document.activeElement) ? document.activeElement : null;
    // Campo do Mestre ainda sendo digitado: redesenhar agora perderia o que ele escreveu.
    this.atrasado = !!foco?.dataset.muda && ["number", "text"].includes(foco.type) && foco.value !== foco.defaultValue;
    if (this.atrasado) return;
    const chave = foco?.dataset.foco;
    const rolagem = conteudo.querySelector(".dc-rolagem")?.scrollTop ?? 0;
    const quantidades = [...conteudo.querySelectorAll('[data-foco^="qtd-"]')].map(c => [c.dataset.foco, c.value]);
    // As classes da ficha do sistema dão ao mercado o mesmo papel, letras e faixas.
    // Ficam só no conteúdo: na janela inteira, a letra dos botões da ficha apaga os ícones do topo.
    conteudo.innerHTML = `<div class="shadowdark sheet dc-papel">${html}</div>`;
    const campo = nome => conteudo.querySelector(`[data-foco="${nome}"]`);
    for (const [nome, valor] of quantidades) if (campo(nome)) campo(nome).value = valor;
    if (chave) campo(chave)?.focus();
    const lista = conteudo.querySelector(".dc-rolagem");
    if (lista) lista.scrollTop = rolagem;
  }

  /* Jogador */

  async #jogador() {
    const lista = abertas();
    const loja = lista.find(l => l.id === this.loja) ?? lista[0];
    if (!loja) return '<p class="dc-vazio">Nenhuma loja aberta agora.</p>';
    this.loja = loja.id;
    const fichas = meusPersonagens();
    const ficha = fichas.find(a => a.id === this.ficha) ?? fichas.find(a => a === game.user.character) ?? fichas[0];
    this.ficha = ficha?.id ?? null;
    const moedas = ficha?.system.coins;
    const carga = ficha && cargaDe(ficha);
    const semMestre = !game.users.activeGM;
    const linhas = [];
    for (const linha of loja.itens) {
      const preco = precoDaLinha(linha);
      const semPreco = !linha.gratis && !preco;
      const acabou = linha.estoque !== null && linha.estoque < 1;
      const caro = preco > emCobre(moedas);
      const trava = semPreco || acabou || caro || !ficha || semMestre;
      const estado = acabou ? "Acabou" : semPreco ? "A combinar" : caro ? "Falta dinheiro" : linha.gratis ? "Pegar" : "Comprar";
      const descricao = this.aberto === linha.id
        ? `<div class="dc-descricao">${await foundry.applications.ux.TextEditor.implementation.enrichHTML(linha.item.system.description ?? "", { secrets: false }) || "Sem descrição."}</div>` : "";
      linhas.push(`<li data-linha="${linha.id}" class="${acabou ? "acabou" : ""}">
        ${imagem(linha.item.img)}
        <button type="button" class="dc-nome" data-faz="descrever" aria-expanded="${!!descricao}"><span>${esc(linha.item.name)}${pacote(linha.item)}</span></button>
        <span class="dc-preco">${linha.gratis ? "Grátis" : semPreco ? "" : precoEmTexto(preco)}</span>
        <span class="dc-estoque">${linha.estoque ?? ""}</span>
        <input type="number" min="1" max="${Math.min(LIMITE, linha.estoque ?? LIMITE)}" value="1" data-foco="qtd-${linha.id}" aria-label="Quantidade de ${esc(linha.item.name)}" ${trava ? "disabled" : ""}>
        <button type="button" class="dc-levar" data-faz="comprar" data-visto="${preco}" ${trava || this.ocupado ? "disabled" : ""}>${estado}</button>
        ${descricao}</li>`);
    }
    const quem = fichas.length > 1
      ? `<select data-muda="ficha" data-foco="ficha" aria-label="Personagem que compra">${fichas.map(a => `<option value="${a.id}" ${a === ficha ? "selected" : ""}>${esc(a.name)}</option>`).join("")}</select>`
      : esc(ficha?.name ?? "Você não tem personagem");
    return `
      ${cabeca(`<img class="portrait" src="${esc(loja.img)}" alt="">`, esc(loja.fala), `<h1>${esc(loja.nome)}</h1>`)}
      ${lista.length > 1 ? `<nav class="SD-nav dc-lojas" aria-label="Lojas">${lista.map(l => `<button type="button" data-faz="ver" data-loja="${l.id}" class="${l === loja ? "active" : ""}">${esc(l.nome)}</button>`).join("")}</nav>` : ""}
      <div class="dc-folha dc-duas">
        <section class="dc-rolagem">
          ${faixa("À venda")}
          ${semMestre ? '<p class="dc-aviso">Sem Mestre conectado. As compras voltam quando ele entrar.</p>' : ""}
          <ul class="SD-list dc-itens"><li class="header"><span>Item</span><span>Preço</span><span>Estoque</span><span>Qtd</span></li>
          ${linhas.join("") || '<li class="dc-vazio">A loja está vazia.</li>'}</ul>
        </section>
        <aside>
          ${quadro("Ficha", quem)}
          ${ficha ? quadro("Moedas", `<dl>${[["gp", "PO"], ["sp", "PP"], ["cp", "PC"]].map(([m, nome]) => `<dt>${moedas[m]}</dt><dd>${nome}</dd>`).join("")}</dl>`) : ""}
          ${ficha ? quadro("Carga", `<p class="dc-carga"><span class="${carga.usada > carga.max ? "cheia" : ""}">${carga.usada}</span> / ${carga.max}</p>`) : ""}
        </aside>
      </div>`;
  }

  /* Mestre */

  #mestre() {
    const lista = lojas();
    if (this.loja !== "dar" && !lista.some(l => l.id === this.loja)) this.loja = lista[0]?.id ?? "dar";
    const loja = lista.find(l => l.id === this.loja);
    const topo = loja ? cabeca(
      `<button type="button" class="dc-retrato-loja" data-faz="imagem" aria-label="Trocar a imagem" data-tooltip="Trocar a imagem"><img class="portrait" src="${esc(loja.img)}" alt=""></button>`,
      `<input type="text" data-muda="fala" data-foco="fala" value="${esc(loja.fala)}" placeholder="Fala do vendedor (opcional)" aria-label="Fala do vendedor">`,
      `<input type="text" data-muda="nome" data-foco="nome" value="${esc(loja.nome)}" aria-label="Nome da loja ou do vendedor">`
    ) : cabeca('<img class="portrait" src="icons/svg/chest.svg" alt="">', "Direto para a ficha, sem passar por loja", "<h1>Dar itens</h1>");
    return `${topo}
      <nav class="SD-nav dc-lojas" aria-label="Lojas">
        <button type="button" data-faz="ver" data-loja="dar" class="${loja ? "" : "active"}">Dar itens</button>
        ${lista.map(l => `<button type="button" data-faz="ver" data-loja="${l.id}" class="${l === loja ? "active" : ""}" data-tooltip="${l.aberta ? "Aberta aos jogadores" : "Fechada"}"><i class="fa-solid ${l.aberta ? "fa-door-open" : "fa-door-closed"}"></i> ${esc(l.nome)}</button>`).join("")}
        <button type="button" data-faz="criar"><i class="fa-solid fa-square-plus"></i> Nova loja</button>
      </nav>
      <section class="dc-folha">${loja ? this.#editor(loja) : this.#presente()}</section>`;
  }

  #busca(rotulo) {
    return `<input type="search" data-foco="busca" data-busca value="${esc(this.busca)}" placeholder="${rotulo}" aria-label="${rotulo}">
      <div class="dc-achados">${this.#achados()}</div>`;
  }

  #achados() {
    const achados = procurar(this.busca);
    if (!achados.length) return this.busca.trim().length > 1 ? "<p>Nenhum item físico com esse nome.</p>" : "";
    return achados.map(a => `<button type="button" data-faz="escolher" data-uuid="${esc(a.uuid)}">${imagem(a.img)} <span>${esc(a.nome)}</span> <small>${esc(a.de)}</small></button>`).join("");
  }

  #editor(loja) {
    const campo = (linha, nome, valor, rotulo, extra = "") => `<input type="number" min="0" step="1" data-muda="${nome}" data-foco="${nome}-${linha.id}" value="${valor ?? ""}" aria-label="${rotulo} de ${esc(linha.item.name)}" ${extra}>`;
    const linhas = loja.itens.map(linha => `<tr data-linha="${linha.id}" class="${!linha.gratis && !precoDaLinha(linha) ? "sem-preco" : ""}">
      <td>${imagem(linha.item.img)}</td>
      <td class="dc-nome">${esc(linha.item.name)}${pacote(linha.item)}</td>
      ${[["gp", "PO"], ["sp", "PP"], ["cp", "PC"]].map(([m, nome]) => `<td>${campo(linha, m, linha.preco[m], `Preço em ${nome}`, linha.gratis ? "disabled" : "")}</td>`).join("")}
      <td><input type="checkbox" data-muda="gratis" data-foco="gratis-${linha.id}" aria-label="${esc(linha.item.name)} grátis" ${linha.gratis ? "checked" : ""}></td>
      <td>${campo(linha, "estoque", linha.estoque, "Estoque", 'placeholder="∞"')}</td>
      <td><button type="button" data-faz="tirar" aria-label="Tirar ${esc(linha.item.name)} da loja" data-tooltip="Tirar da loja"><i class="fa-solid fa-xmark"></i></button></td></tr>`).join("");
    const faltam = loja.itens.filter(i => !i.gratis && !precoDaLinha(i)).length;
    return `
      <div class="dc-linha">
        <strong>${loja.aberta ? "Aberta: os jogadores podem comprar." : "Fechada: os jogadores não veem."}</strong>
        <button type="button" class="dc-abrir" data-faz="abrir">${loja.aberta ? "Fechar loja" : "Abrir aos jogadores"}</button>
        <button type="button" data-faz="apagar" aria-label="Apagar a loja" data-tooltip="Apagar a loja"><i class="fa-solid fa-trash"></i></button>
      </div>
      ${this.#busca("Buscar item para vender, ou arraste itens e pastas para cá")}
      ${faltam ? `<p class="dc-aviso">${faltam === 1 ? "1 item está sem preço e não pode ser vendido." : `${faltam} itens estão sem preço e não podem ser vendidos.`}</p>` : ""}
      <div class="dc-rolagem">${faixa("Estoque")}${linhas ? `<table><thead><tr><th></th><th>Item</th><th>PO</th><th>PP</th><th>PC</th><th>Grátis</th><th data-tooltip="Em branco: não acaba">Estoque</th><th></th></tr></thead><tbody>${linhas}</tbody></table>` : '<p class="dc-vazio">Loja vazia. Busque um item acima ou arraste para cá.</p>'}</div>`;
  }

  #presente() {
    const fichas = game.actors.filter(a => a.type === "Player" && (a.hasPlayerOwner || doGrupo(a))).sort((a, b) => a.name.localeCompare(b.name));
    this.recebem ??= new Set();
    const pronto = this.presente && fichas.some(a => this.recebem.has(a.id)) && !this.ocupado;
    return `
      ${this.#busca("Buscar item para dar, ou arraste um para cá")}
      <div class="dc-rolagem">
        ${faixa("Item")}
        <p class="dc-presente">${this.presente ? `${imagem(this.presente.img)} <strong>${esc(this.presente.name)}</strong>${pacote(this.presente)}` : "Nenhum item escolhido."}</p>
        <label class="dc-quantos">Quantidade para cada um <input type="number" min="1" max="${LIMITE}" value="${this.qtd}" data-muda="qtd" data-foco="qtd"></label>
        ${faixa("Quem recebe")}
        <div class="dc-recebem">${fichas.map(a => `<label><input type="checkbox" data-muda="recebe" data-foco="recebe-${a.id}" value="${a.id}" ${this.recebem.has(a.id) ? "checked" : ""}> ${imagem(a.img)} ${esc(a.name)}</label>`).join("") || "Nenhum personagem de jogador neste mundo."}</div>
        <button type="button" class="dc-abrir" data-faz="dar" ${pronto ? "" : "disabled"}><i class="fa-solid fa-gift"></i> Dar</button>
      </div>`;
  }

  /* Ações */

  async #escolher(uuids) {
    if (this.loja === "dar") {
      if (uuids.length) this.presente = await copiarItem(uuids[0]);
      return this.render();
    }
    const loja = this.loja;
    const linhas = [];
    for (const uuid of uuids) {
      try {
        linhas.push(novaLinha(await copiarItem(uuid)));
      } catch (erro) {
        avisar(erro);
      }
    }
    if (linhas.length) await pedir("juntar", { loja, linhas });
  }

  async #fazer(botao) {
    const { faz } = botao.dataset;
    const linha = botao.closest("[data-linha]")?.dataset.linha;
    const loja = lojas().find(l => l.id === this.loja);
    switch (faz) {
      case "ver":
        this.loja = botao.dataset.loja;
        this.busca = "";
        this.aberto = null;
        return this.render();
      case "descrever":
        this.aberto = this.aberto === linha ? null : linha;
        return this.render();
      case "escolher":
        return this.#escolher([botao.dataset.uuid]);
      case "criar": {
        const modelo = await escolherModelo();
        if (typeof modelo !== "string") return null;
        const id = foundry.utils.randomID();
        await pedir("criar", { id, dados: MODELOS[modelo] ? await lojaDoModelo(modelo) : {} });
        this.loja = id;
        this.busca = "";
        return this.render();
      }
      case "abrir":
        return pedir("loja", { loja: loja.id, campos: { aberta: !loja.aberta } });
      case "apagar": {
        const certeza = await DialogV2.confirm({ window: { title: "Apagar loja" }, content: `<p>Apagar <strong>${esc(loja.nome)}</strong> e o estoque dela? Não dá para desfazer.</p>` });
        return certeza ? pedir("apagar", { loja: loja.id }) : null;
      }
      case "imagem":
        return new foundry.applications.apps.FilePicker.implementation({ type: "image", current: loja.img, callback: img => pedir("loja", { loja: loja.id, campos: { img } }).catch(avisar) }).browse();
      case "tirar":
        return pedir("tirar", { loja: loja.id, linha });
      case "comprar": {
        const qtd = Number(botao.closest("li").querySelector("input").value);
        return this.#ocupar(() => pedir("comprar", { loja: loja.id, linha, ficha: this.ficha, qtd, visto: Number(botao.dataset.visto) }));
      }
      case "dar":
        return this.#ocupar(() => pedir("dar", { item: this.presente, qtd: this.qtd, fichas: [...this.recebem] }));
    }
  }

  // Clique repetido enquanto o Mestre processa não compra nem dá duas vezes.
  async #ocupar(tarefa) {
    if (this.ocupado) return;
    this.ocupado = true;
    this.element.querySelectorAll('[data-faz="comprar"], [data-faz="dar"]').forEach(b => { b.disabled = true; });
    try {
      await tarefa();
    } finally {
      this.ocupado = false;
      if (this.rendered) this.render();
    }
  }

  async #mudar(campo) {
    const { muda } = campo.dataset;
    const linha = campo.closest("[data-linha]")?.dataset.linha;
    const inteiro = Math.max(0, Math.trunc(Number(campo.value)) || 0);
    if (muda === "ficha") this.ficha = campo.value;
    else if (muda === "qtd") this.qtd = Math.clamp(inteiro, 1, LIMITE);
    else if (muda === "recebe") this.recebem[campo.checked ? "add" : "delete"](campo.value);
    else if (muda === "nome" || muda === "fala") return pedir("loja", { loja: this.loja, campos: { [muda]: campo.value.trim() || (muda === "nome" ? "Loja sem nome" : "") } });
    else {
      const campos = muda === "gratis" ? { gratis: campo.checked }
        : muda === "estoque" ? { estoque: campo.value.trim() === "" ? null : inteiro }
          : { preco: { [muda]: inteiro } };
      return pedir("linha", { loja: this.loja, linha, campos });
    }
    return this.render();
  }

  async _onFirstRender() {
    const conteudo = this.element.querySelector(".window-content");
    const tentar = tarefa => Promise.resolve(tarefa).catch(erro => {
      avisar(erro);
      if (this.rendered) this.render();
    });
    conteudo.addEventListener("click", e => {
      const botao = e.target.closest("[data-faz]");
      if (botao) tentar(this.#fazer(botao));
    });
    conteudo.addEventListener("change", e => {
      if (e.target.dataset.muda) tentar(this.#mudar(e.target));
    });
    conteudo.addEventListener("focusout", () => { if (this.atrasado) setTimeout(() => this.rendered && this.render()); });
    conteudo.addEventListener("input", e => {
      if (!("busca" in e.target.dataset)) return;
      this.busca = e.target.value;
      conteudo.querySelector(".dc-achados").innerHTML = this.#achados();
    });
    if (game.user.isGM) {
      conteudo.addEventListener("dragover", e => e.preventDefault());
      conteudo.addEventListener("drop", e => {
        e.preventDefault();
        tentar(itensSoltos(e).then(uuids => this.#escolher(uuids)));
      });
    }
    const redesenhar = foundry.utils.debounce(() => { if (this.rendered) this.render(); }, 50);
    this.ganchos = ["userConnected", "createActor", "deleteActor", "updateActor", "createItem", "updateItem", "deleteItem"].map(nome => [nome, Hooks.on(nome, redesenhar)]);
  }

  _onClose() {
    this.ganchos?.forEach(([nome, id]) => Hooks.off(nome, id));
  }
}

const janela = () => foundry.applications.instances.get("dc-mercado");

export function abrirMercado(loja) {
  const app = janela() ?? new Mercado();
  if (loja) app.loja = loja;
  app.render({ force: true });
}

const alternar = () => (janela() ? janela().close() : abrirMercado());

// Botão para o cabeçalho do painel do grupo. O jogador só vê quando há loja aberta.
export const botaoDoMercado = () => (game.user.isGM || abertas().length
  ? '<button type="button" data-mercado data-tooltip="Lojas e entrega de itens"><i class="fa-solid fa-store"></i> Mercado</button>' : "");

/* Ligação com o Foundry */

let conhecidas = new Set();

Hooks.once("init", () => {
  if (game.system.id !== "shadowdark") return;
  CONFIG.queries[CONSULTA] = atender;
  game.settings.register(ID, "lojas", {
    scope: "world",
    config: false,
    type: Array,
    default: [],
    onChange: () => {
      const agora = new Set(abertas().map(l => l.id));
      const nova = [...agora].find(id => !conhecidas.has(id));
      conhecidas = agora;
      Hooks.callAll(`${ID}.mercado`);
      if (nova && !game.user.isGM) abrirMercado(nova);
      else janela()?.render();
    }
  });
});

Hooks.once("ready", () => {
  if (game.system.id === "shadowdark") conhecidas = new Set(abertas().map(l => l.id));
});

Hooks.on("getSceneControlButtons", controls => {
  const ferramentas = controls.tokens?.tools;
  if (!ferramentas || game.system.id !== "shadowdark") return;
  ferramentas.mercado = {
    name: "mercado",
    title: "Mercado",
    icon: "fa-solid fa-store",
    order: Object.keys(ferramentas).length,
    button: true,
    onChange: () => alternar()
  };
});
