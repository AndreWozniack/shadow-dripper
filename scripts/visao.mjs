// Borda suave da visão e da névoa de guerra. Só no Shadowdark.
const ID = "shadow-dripper";
// Sem valor, o Foundry calcula a força pelo tamanho do grid.
const forca = () => game.settings.get(ID, "bordaSuave") || undefined;

Hooks.once("init", () => {
  if (game.system.id !== "shadowdark") return;
  game.settings.register(ID, "bordaSuave", {
    name: "Borda suave da visão",
    hint: "Desfoque na borda da visão e da névoa de guerra, em todas as cenas. 0 usa o padrão do Foundry. Só aparece com o Modo de Desempenho em Alto ou Máximo.",
    scope: "world", config: true,
    type: new foundry.data.fields.NumberField({ required: true, nullable: false, min: 0, max: 60, step: 2, initial: 24 }),
    onChange: () => {
      if (canvas.ready) canvas.blur.strength = forca() ?? canvas.scene._source.grid.size / 25;
    }
  });
  Hooks.on("canvasInit", canvas => {
    const strength = forca();
    // Desfoque forte com a qualidade padrão deixa degraus na borda.
    const quality = strength ? { passes: 6, kernels: 9 } : { passes: undefined, kernels: undefined };
    canvas.blurOptions = { ...canvas.blurOptions, strength, ...quality };
  });
});
