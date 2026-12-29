// O Shadowdark guarda o alcance das tochas em pés e passa o número direto para o token.
// Em cena medida em metros, 30 pés viravam 30 metros. Aqui o token recebe o valor convertido,
// e a ficha continua em pés, para valer em qualquer cena.
const PE = 0.3; // 5 pés = 1,5 m, a conversão usada nos mapas.

// Nos mapas em preto e branco, a luminosidade padrão do sistema (0,5) estoura o centro da tocha.
const SUAVE = { luminosity: 0.35, attenuation: 0.3 };

const emMetros = cena => /^m(etros?)?\.?$/i.test(cena?.grid?.units?.trim() ?? "");
const converter = luz => ({
  ...luz,
  dim: Math.round((luz.dim ?? 0) * PE * 100) / 100,
  bright: Math.round((luz.bright ?? 0) * PE * 100) / 100
});

Hooks.once("setup", () => {
  if (game.system.id !== "shadowdark") return;

  // Acender e apagar.
  const classe = CONFIG.Actor.documentClass.prototype;
  const original = classe.changeLightSettings;
  if (!original) return;
  classe.changeLightSettings = async function(luz) {
    if (luz.dim || luz.bright) luz = { ...luz, ...SUAVE };
    const token = this.getCanvasToken?.()?.document;
    if (!token || !emMetros(token.parent)) return original.call(this, luz);
    await token.update({ light: converter(luz) });
    await Actor.updateDocuments([{ _id: this._id, "prototypeToken.light": luz }]);
  };

  // Token colocado na cena já com a tocha acesa. Cópia de token convertido não bate com a ficha e fica como está.
  Hooks.on("preCreateToken", token => {
    if (!emMetros(token.parent)) return;
    const ficha = game.actors.get(token.actorId)?.prototypeToken.light;
    const { dim, bright } = token.light;
    if (!ficha || !(dim || bright) || dim !== ficha.dim || bright !== ficha.bright) return;
    const novo = converter({ dim, bright });
    token.updateSource({ "light.dim": novo.dim, "light.bright": novo.bright });
  });
});
