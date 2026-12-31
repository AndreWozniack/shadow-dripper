import { focarFaixa } from "./paineis.mjs";
import "./luz.mjs";
import "./visao.mjs";
import "./iluminacao.mjs";
import "./prontos.mjs";

const ID = "shadow-dripper";
const { ApplicationV2 } = foundry.applications.api;
const NAVIO = "senhor-dos-afogados.embarcacao";

// Embarcação tem Casco no lugar de PV. Ficha sem nenhum dos dois fica de fora.
export function vida(ficha) {
  if (!ficha) return null;
  if (ficha.type === NAVIO) return { navio: true, atual: ficha.system.hull, max: ficha.system.hullMax };
  const pv = foundry.utils.getProperty(ficha.system, game.system.primaryTokenAttribute);
  return pv ? { atual: pv.value, max: pv.max } : null;
}

export async function mudarVida(fichas, valor) {
  for (const ficha of fichas) {
    const atual = vida(ficha);
    if (atual.navio) await ficha.update({ "system.hull": Math.clamp(atual.atual + valor, 0, atual.max) });
    else await ficha.modifyTokenAttribute(game.system.primaryTokenAttribute, valor, true, true);
  }
}

class DanoCura extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: ID,
    window: { title: "Dano / Cura", icon: "fa-solid fa-heart-pulse" },
    position: { width: 260, left: 120, top: 80 },
    actions: {
      dano() { this.aplicar(-1); },
      cura() { this.aplicar(1); },
      soma(event, target) {
        const campo = this.element.querySelector("input");
        campo.value = Number(campo.value) + Number(target.dataset.v);
      },
      limpa() { this.element.querySelector("input").value = ""; }
    }
  };

  async _renderHTML() {
    return `
      <p class="alvos" style="white-space:pre-line;margin:0 0 8px"></p>
      <input type="number" min="0" placeholder="Enter = dano, Shift+Enter = cura" style="width:100%;text-align:center">
      <div style="display:flex;gap:4px;margin:6px 0">
        <button type="button" data-action="soma" data-v="1">+1</button>
        <button type="button" data-action="soma" data-v="5">+5</button>
        <button type="button" data-action="soma" data-v="10">+10</button>
        <button type="button" data-action="limpa">C</button>
      </div>
      <div style="display:flex;gap:4px">
        <button type="button" data-action="dano">Dano</button>
        <button type="button" data-action="cura">Cura</button>
      </div>`;
  }

  _replaceHTML(result, content) {
    content.innerHTML = result;
  }

  atualizar() {
    const caixa = this.element?.querySelector(".alvos");
    if (!caixa) return;
    const linhas = canvas.tokens.controlled.map(token => {
      const atual = vida(token.actor);
      if (!atual) return `${token.name}: sem PV`;
      return `${token.name}: ${atual.navio ? "Casco " : ""}${atual.atual}/${atual.max}`;
    });
    caixa.textContent = linhas.join("\n") || "Nenhum token selecionado";
  }

  async aplicar(sinal) {
    const campo = this.element.querySelector("input");
    const valor = Math.abs(Number(campo.value));
    // Dois tokens ligados à mesma ficha contam uma vez só.
    const fichas = new Set(canvas.tokens.controlled.map(token => token.actor).filter(vida));
    if (!valor || !fichas.size) return ui.notifications.warn("Selecione um token e digite um valor.");
    campo.value = "";
    await mudarVida(fichas, sinal * valor);
    this.atualizar();
  }

  _onFirstRender() {
    this.element.querySelector("input").focus();
    this.ganchos = ["controlToken", "updateActor"].map(nome => [nome, Hooks.on(nome, () => this.atualizar())]);
  }

  _onRender() {
    this.element.querySelector("input").addEventListener("keydown", event => {
      if (event.key !== "Enter") return;
      event.preventDefault();
      this.aplicar(event.shiftKey ? 1 : -1);
    });
    this.atualizar();
  }

  _onClose() {
    this.ganchos?.forEach(([nome, id]) => Hooks.off(nome, id));
  }
}

// Com a faixa ligada e um token selecionado, vai direto para o campo dela.
function alternar() {
  if (focarFaixa()) return;
  const aberta = foundry.applications.instances.get(ID);
  if (aberta) aberta.close();
  else new DanoCura().render({ force: true });
}

Hooks.once("init", () => {
  game.keybindings.register(ID, "abrir", {
    name: "Abrir/fechar janela de Dano e Cura",
    editable: [{ key: "KeyH" }],
    onDown: () => {
      alternar();
      return true;
    }
  });
});

// Até a versão 2, o módulo se chamava dano-cura. Com os dois ligados, tudo aparece em dobro.
Hooks.once("ready", () => {
  if (!game.user.isGM || !game.modules.get("dano-cura")?.active) return;
  ui.notifications.warn("Desative o módulo Dano e Cura Rápido: o Shadow Dripper já faz tudo o que ele fazia.", { permanent: true });
});

Hooks.on("getSceneControlButtons", controls => {
  const ferramentas = controls.tokens?.tools;
  if (!ferramentas) return;
  ferramentas.danoCura = {
    name: "danoCura",
    title: "Dano / Cura (H)",
    icon: "fa-solid fa-heart-pulse",
    order: Object.keys(ferramentas).length,
    button: true,
    onChange: () => alternar()
  };
});
