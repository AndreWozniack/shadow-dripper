// Botão de iluminação do Mestre: interiores, ar livre, alcance das luzes e borda das sombras.
const ID = "shadow-dripper";

const opcoes = lista => lista.map(([v, t]) => `<option value="${v}">${t}</option>`).join("");
const campo = (nome, rotulo, lista) =>
  `<div class="form-group"><label>${rotulo}</label><select name="${nome}">${opcoes(lista)}</select></div>`;

async function aplicar(cena, { dentro, fora, raio }) {
  if (dentro !== "") {
    for (const regiao of cena.regions) {
      const escuras = regiao.behaviors.filter(b => b.type === "adjustDarknessLevel");
      if (!escuras.length) continue;
      await regiao.updateEmbeddedDocuments("RegionBehavior",
        escuras.map(b => ({ _id: b.id, disabled: false, "system.mode": 0, "system.modifier": Number(dentro) })));
    }
  }
  if (fora !== "") await cena.update({ "environment.darknessLevel": Number(fora) });
  if (raio !== "") {
    // Guarda o alcance original na própria luz, para não multiplicar duas vezes.
    await cena.updateEmbeddedDocuments("AmbientLight", cena.lights.map(l => {
      const original = l.flags[ID]?.alcance ?? l.flags.world?.alcance ?? { dim: l.config.dim, bright: l.config.bright };
      return { _id: l.id, [`flags.${ID}.alcance`]: original,
               "config.dim": original.dim * Number(raio), "config.bright": original.bright * Number(raio) };
    }));
  }
}

async function abrir() {
  const nomeAberta = canvas.scene ? foundry.utils.escapeHTML(canvas.scene.name) : null;
  const temBorda = game.settings.settings.has(`${ID}.bordaSuave`);
  const escolha = await foundry.applications.api.DialogV2.prompt({
    window: { title: "Iluminação", icon: "fa-solid fa-lightbulb" },
    content:
      campo("onde", "Aplicar em", [["todas", "Todas as cenas"], ...(nomeAberta ? [["aberta", `Só ${nomeAberta}`]] : [])]) +
      campo("dentro", "Ambientes internos", [["", "Não mexer"], ["0", "Claros (dia)"], ["0.5", "Penumbra"], ["0.8", "Escuros"], ["1", "Breu (só tochas)"]]) +
      campo("fora", "Ar livre", [["", "Não mexer"], ["0", "Dia"], ["0.25", "Nublado"], ["0.5", "Entardecer"], ["0.75", "Noite"], ["1", "Breu"]]) +
      campo("raio", "Alcance das luzes", [["", "Não mexer"], ["1", "Original"], ["1.5", "Maior (×1,5)"], ["2", "Bem maior (×2)"]]) +
      (temBorda ? campo("borda", "Borda das sombras", [["", "Não mexer"], ["0", "Padrão do Foundry"], ["8", "Pouco suave"], ["24", "Muito suave"]]) : ""),
    ok: { label: "Aplicar", callback: (ev, botao) => Object.fromEntries(new FormData(botao.form)) },
    rejectClose: false
  });
  if (!escolha) return;

  const cenas = escolha.onde === "todas" ? game.scenes.contents : [canvas.scene];
  for (const cena of cenas) await aplicar(cena, escolha);
  if (temBorda && escolha.borda !== "") await game.settings.set(ID, "bordaSuave", Number(escolha.borda));
  ui.notifications.info(`Iluminação aplicada em ${cenas.length} cena(s).`);
}

Hooks.on("getSceneControlButtons", controls => {
  const ferramentas = controls.tokens?.tools;
  if (!ferramentas || !game.user.isGM) return;
  ferramentas.iluminacao = {
    name: "iluminacao",
    title: "Iluminação das cenas",
    icon: "fa-solid fa-lightbulb",
    order: Object.keys(ferramentas).length,
    button: true,
    onChange: () => abrir()
  };
});
