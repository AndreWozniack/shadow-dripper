// Regras do mercado sem nada do Foundry, para poderem ser testadas sozinhas (pasta testes).

export const LIMITE = 99;

export const emCobre = moedas => (Number(moedas?.gp) || 0) * 100 + (Number(moedas?.sp) || 0) * 10 + (Number(moedas?.cp) || 0);

export function precoEmTexto(cobre) {
  const partes = [[Math.floor(cobre / 100), "PO"], [Math.floor(cobre / 10) % 10, "PP"], [cobre % 10, "PC"]];
  return partes.filter(([n]) => n).map(([n, moeda]) => `${n} ${moeda}`).join(" ") || "0 PC";
}

// Paga com as moedas que tem, das maiores para as menores, e só quebra uma maior se faltar miúdo.
// Devolve a bolsa depois da compra, ou null se o dinheiro não dá.
export function pagar(bolsa, preco) {
  let { gp, sp, cp } = { gp: Number(bolsa?.gp) || 0, sp: Number(bolsa?.sp) || 0, cp: Number(bolsa?.cp) || 0 };
  if (preco > emCobre({ gp, sp, cp })) return null;
  let falta = preco;
  const usar = (tem, vale) => {
    const n = Math.min(tem, Math.floor(falta / vale));
    falta -= n * vale;
    return tem - n;
  };
  gp = usar(gp, 100);
  sp = usar(sp, 10);
  cp = usar(cp, 1);
  if (falta && sp) {
    sp--;
    cp += 10 - falta;
  } else if (falta) {
    gp--;
    sp += Math.floor((100 - falta) / 10);
    cp += (100 - falta) % 10;
  }
  return { gp, sp, cp };
}

export const precoDaLinha = linha => (linha.gratis ? 0 : emCobre(linha.preco));

// Motivo para recusar a compra, ou null se pode. `visto` é o preço que estava na tela de quem pediu.
export function recusa({ aberta, linha, qtd, visto, bolsa }) {
  if (!aberta) return "A loja está fechada.";
  if (!linha) return "Esse item não está mais à venda.";
  if (!Number.isInteger(qtd) || qtd < 1 || qtd > LIMITE) return `A quantidade precisa ser de 1 a ${LIMITE}.`;
  const preco = precoDaLinha(linha);
  if (!linha.gratis && !preco) return "Esse item ainda está sem preço.";
  if (visto !== preco) return "O preço mudou. Confira e tente de novo.";
  if (linha.estoque !== null && linha.estoque < qtd) return linha.estoque > 0 ? `Só resta ${linha.estoque}.` : "Acabou: alguém levou antes.";
  if (preco * qtd > emCobre(bolsa)) return "Não há dinheiro suficiente.";
  return null;
}

const empilha = s => !!s.isAmmunition || s.slots?.per_slot > 1;
const mesmaPilha = (a, b) => a.name === b.name && a.type === b.type
  && ["magicItem", "isAmmunition", "broken"].every(c => !!a.system[c] === !!b.system[c])
  && (a.system.description ?? "") === (b.system.description ?? "")
  && a.system.slots?.per_slot === b.system.slots?.per_slot
  && (a.system.identification?.identified ?? true) === (b.system.identification?.identified ?? true)
  && (a.system.identification?.name ?? "") === (b.system.identification?.name ?? "");

// O que criar e o que somar na ficha. Item que cabe vários por espaço vira pilha; os outros, um por unidade.
export function entrega(item, qtd, daFicha) {
  const pacote = Math.max(1, Number(item.system.quantity) || 1);
  const limpo = () => {
    const { _id, folder, sort, ownership, ...dados } = structuredClone(item);
    Object.assign(dados.system, { equipped: false, stashed: false, quantity: pacote });
    if (dados.system.light) dados.system.light.active = false;
    return dados;
  };
  if (!empilha(item.system)) {
    return { criar: Array.from({ length: qtd }, limpo), atualizar: [] };
  }
  const pilha = daFicha.find(i => !i.system.stashed && !i.system.light?.isSource && mesmaPilha(i, item));
  if (pilha) return { criar: [], atualizar: [{ _id: pilha._id, "system.quantity": pilha.system.quantity + pacote * qtd }] };
  const nova = limpo();
  nova.system.quantity = pacote * qtd;
  return { criar: [nova], atualizar: [] };
}

// Atende um pedido por vez, na ordem de chegada.
export function emFila() {
  let ultimo = Promise.resolve();
  return tarefa => {
    const vez = ultimo.then(tarefa);
    ultimo = vez.catch(() => {});
    return vez;
  };
}
