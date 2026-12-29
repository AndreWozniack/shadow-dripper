import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { EQUIPAMENTO, MODELOS } from "../scripts/mercado-modelos.mjs";

test("todo modelo tem retrato, nome e itens conhecidos, sem repetir", () => {
  for (const [chave, m] of Object.entries(MODELOS)) {
    assert.ok(m.nome && m.sobre && m.fala, chave);
    assert.ok(existsSync(new URL(`../assets/tokens/npcs/${m.retrato}.webp`, import.meta.url)), m.retrato);
    assert.equal(new Set(m.itens.map(i => i.item)).size, m.itens.length, chave);
    for (const { item, estoque, po } of m.itens) {
      assert.ok(EQUIPAMENTO[item], `${chave}: ${item}`);
      assert.ok(estoque === null || estoque > 0, item);
      assert.ok(po === null || po > 0, item);
    }
  }
});

test("cada identificador de equipamento aparece uma vez só", () => {
  const ids = Object.values(EQUIPAMENTO);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.match(id, /^[A-Za-z0-9]{16}$/);
});
