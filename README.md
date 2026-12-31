# Shadow Dripper

Módulo para o [Foundry VTT](https://foundryvtt.com) 14 que agiliza a mesa de Shadowdark RPG: vida, ações e combate sem abrir a ficha.

## O que faz

**Em qualquer sistema compatível** (testado com Shadowdark e Tormenta20)

- Janela para aplicar dano e cura nos tokens selecionados. Abre com a tecla **H** ou pelo botão nas ferramentas de token.

**Só no Shadowdark**

- **Painel do grupo:** retrato, PV, luz, CA e efeitos dos personagens dos jogadores.
- **Faixa de dano e cura:** aparece ao selecionar um token. Enter causa dano, Shift+Enter cura.
- **Barra de ações:** ataques, magias, inventário, talentos, testes e condições do token selecionado.
- **Combate!:** chama a iniciativa na tela dos jogadores, rola pelos monstros e começa a luta quando todos rolarem.
- **Aviso de turno:** mostra de quem é a vez e lembra o jogador do que ele pode fazer.
- **NPCs genéricos:** compêndio com 61 fichas prontas, com token: guardas, mercadores, taverneiros e outros, de seis ancestralidades. As imagens são de domínio público; as origens estão em `assets/tokens/npcs/creditos.txt`.
- **Personagens prontos:** 20 fichas de nível 1, criadas por um botão em Configurações do Jogo > Configurar Configurações > Shadow Dripper. São montadas com os compêndios do sistema; a arte não vem no módulo.
- **Borda suave da visão:** desfoque ajustável no limite da visão e da névoa de guerra.
- **Iluminação das cenas:** botão de lâmpada (só o Mestre) que ajusta interiores, ar livre, alcance das luzes e borda das sombras, na cena aberta ou em todas.
- **Mercado:** o Mestre monta lojas e vendedores com qualquer item físico do mundo ou dos compêndios, com preço, estoque ou de graça, e abre para os jogadores. A compra desconta as moedas, dá o troco e põe o item na ficha. Há seis modelos de loja prontos: armazém, forja, armaduras, arcos, boticário e mercado negro. O Mestre também pode dar itens direto. Precisa de um Mestre conectado.
- **Tochas em metros:** em cenas medidas em metros, converte o alcance das luzes, que o sistema guarda em pés.

Cada pessoa arrasta os painéis para onde quiser. Um duplo clique na alça devolve o painel ao lugar. Nas configurações do módulo, dá para desligar cada um.

Funciona junto com o Carousel Combat Tracker e o Monk's TokenBar, mas não precisa deles.

## Como instalar

1. No Foundry, volte ao Setup e abra **Add-on Modules > Install Module**.
2. Em **Manifest URL**, cole o endereço abaixo e clique em **Install**:

```
https://github.com/AndreWozniack/shadow-dripper/releases/latest/download/module.json
```

3. Entre no mundo e ative **Shadow Dripper** em Gerenciar Módulos.

As versões novas chegam pelo botão **Update**, na mesma tela.

Quem usava o módulo antigo, **Dano e Cura Rápido**, deve desativá-lo.

## Testes

As regras de moeda e estoque e os modelos de loja têm testes: `node --test testes/*.test.mjs`.

## Aviso

Projeto de fã, sem vínculo com a The Arcane Library, a Jambô Editora ou a Foundry Gaming. Shadowdark RPG e Tormenta20 pertencem aos seus donos.

## Licença do Shadowdark

Shadow Dripper is an independent product published under the Shadowdark RPG Third-Party License and is not affiliated with The Arcane Library, LLC. Shadowdark RPG © 2023 The Arcane Library, LLC.
