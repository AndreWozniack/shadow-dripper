import test from "node:test";
import assert from "node:assert/strict";
import { emCobre, pagar, precoEmTexto, recusa, entrega, emFila } from "../scripts/mercado-regras.mjs";

const bolsa = (gp, sp, cp) => ({ gp, sp, cp });
const linha = extra => ({ preco: bolsa(0, 5, 0), gratis: false, estoque: null, ...extra });
const pedido = extra => ({ aberta: true, linha: linha(), qtd: 1, visto: 50, bolsa: bolsa(3, 0, 0), ...extra });

test("troco: 3 PO pagando 5 PP viram 2 PO e 5 PP", () => {
  assert.deepEqual(pagar(bolsa(3, 0, 0), 50), bolsa(2, 5, 0));
});

test("usa as moedas miúdas que já tem antes de quebrar uma maior", () => {
  assert.deepEqual(pagar(bolsa(3, 7, 4), 50), bolsa(3, 2, 4));
  assert.deepEqual(pagar(bolsa(0, 2, 0), 5), bolsa(0, 1, 5));
  assert.deepEqual(pagar(bolsa(1, 0, 0), 1), bolsa(0, 9, 9));
});

test("sem dinheiro não paga", () => {
  assert.equal(pagar(bolsa(0, 4, 9), 50), null);
});

test("em qualquer compra o valor total bate e nenhuma moeda fica negativa", () => {
  for (let gp = 0; gp < 4; gp++) for (let sp = 0; sp < 13; sp++) for (let cp = 0; cp < 13; cp++) {
    const antes = bolsa(gp, sp, cp);
    for (let preco = 0; preco <= emCobre(antes) + 1; preco++) {
      const depois = pagar(antes, preco);
      if (preco > emCobre(antes)) { assert.equal(depois, null); continue; }
      assert.equal(emCobre(depois), emCobre(antes) - preco);
      assert.ok(Object.values(depois).every(n => Number.isInteger(n) && n >= 0));
    }
  }
});

test("preço em texto", () => {
  assert.equal(precoEmTexto(735), "7 PO 3 PP 5 PC");
  assert.equal(precoEmTexto(50), "5 PP");
  assert.equal(precoEmTexto(0), "0 PC");
});

test("recusas da compra", () => {
  assert.equal(recusa(pedido()), null);
  assert.match(recusa(pedido({ aberta: false })), /fechada/);
  assert.match(recusa(pedido({ linha: undefined })), /não está mais/);
  assert.match(recusa(pedido({ bolsa: bolsa(0, 4, 9) })), /dinheiro/);
  assert.match(recusa(pedido({ qtd: 7 })), /dinheiro/);
  assert.match(recusa(pedido({ linha: linha({ estoque: 0 }) })), /acabou/i);
  assert.match(recusa(pedido({ linha: linha({ estoque: 1 }), qtd: 2 })), /resta 1/i);
  assert.match(recusa(pedido({ linha: linha({ preco: bolsa(0, 0, 0) }), visto: 0 })), /sem preço/);
  assert.match(recusa(pedido({ visto: 40 })), /mudou/);
  for (const qtd of [0, -1, 1.5, "2", NaN, 100, undefined]) assert.match(recusa(pedido({ qtd })), /quantidade/i);
});

test("item grátis não pede dinheiro, mas respeita o estoque", () => {
  const gratis = linha({ gratis: true, estoque: 1 });
  assert.equal(recusa(pedido({ linha: gratis, visto: 0, bolsa: bolsa(0, 0, 0) })), null);
  assert.match(recusa(pedido({ linha: { ...gratis, estoque: 0 }, visto: 0 })), /acabou/i);
});

const item = (name, quantity, per_slot, extra = {}) => ({ _id: "x", folder: "y", name, type: "Basic", system: { quantity, slots: { per_slot }, equipped: true, stashed: true, ...extra } });

test("pacote se junta à pilha que o personagem já tem", () => {
  const pilha = { ...item("Flechas", 7, 20), _id: "pilha" };
  pilha.system.stashed = false;
  assert.deepEqual(entrega(item("Flechas", 20, 20), 2, [pilha]), { criar: [], atualizar: [{ _id: "pilha", "system.quantity": 47 }] });
  const nova = entrega(item("Flechas", 20, 20), 2, []);
  assert.equal(nova.criar.length, 1);
  assert.equal(nova.criar[0].system.quantity, 40);
});

test("não junta com pilha guardada nem com item diferente", () => {
  const guardada = { ...item("Flechas", 7, 20), _id: "g" };
  assert.equal(entrega(item("Flechas", 20, 20), 1, [guardada]).criar.length, 1);
  const magica = { ...item("Flechas", 7, 20, { magicItem: true, stashed: false }), _id: "m" };
  assert.equal(entrega(item("Flechas", 20, 20), 1, [magica]).criar.length, 1);
  const outroTexto = { ...item("Flechas", 7, 20, { description: "De prata", stashed: false }), _id: "p" };
  assert.equal(entrega(item("Flechas", 20, 20), 1, [outroTexto]).criar.length, 1);
});

test("item comum vira um por unidade, limpo e desequipado, sem mexer no original", () => {
  const tocha = item("Tocha", 1, 1, { light: { active: true, remainingSecs: 3600 } });
  const { criar } = entrega(tocha, 3, [tocha]);
  assert.equal(criar.length, 3);
  assert.ok(criar.every(i => !("_id" in i) && !("folder" in i) && !i.system.equipped && !i.system.stashed && !i.system.light.active));
  assert.equal(tocha.system.light.active, true);
  assert.notEqual(criar[0], criar[1]);
});

test("a fila atende um por vez e continua depois de um erro", async () => {
  const fila = emFila();
  let estoque = 1;
  const comprar = () => fila(async () => {
    if (!estoque) throw new Error("acabou");
    await new Promise(r => setTimeout(r, 5));
    estoque--;
    return "ok";
  });
  const r = await Promise.allSettled([comprar(), comprar(), comprar()]);
  assert.deepEqual(r.map(x => x.status), ["fulfilled", "rejected", "rejected"]);
  assert.equal(estoque, 0);
});
