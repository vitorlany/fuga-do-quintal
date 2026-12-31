# Game Brief: Fuga do quintal

## In your words
"um jogo unity para pc de corrida de cachorros em 3d multijogador local tela partilhada e com suporte a controle externo. 3 voltas para finalizar a corrida. o jogador pode escolher entre varias racas de cachorro e cada uma possui uma habilidade especial."

- Conceito escolhido no brainstorm: "Fuga do quintal"
- Respostas 1 a 8 (quem joga, raças, recarga, como é correr, visual, dificuldade, duração, tamanho): "Você escolhe"

After play: "Foque no design do 3D dos cachorros e dê mais opções de cachorros com habilidades diferentes. Eu quero que você use subagentes para fazer esse trabalho. Também mantenha o jogo rodando na web, não precisa ser Unity. Cria um sistema que eu consiga compartilhar um link para um colega na mesma rede de internet e jogar no telefone dele e não precisar de uma tela compartilhada. Quando eu digo jogar no telefone dele, também adiciona esse suporte, que hoje é apenas no computador."
After play: "O usuário que entra pelo link e joga pelo celular está tendo bastante lag. Acredito eu que por estar usando TCP e não UDP. Faça a verificação, caso for isso ou não, corrija. Também na tela de mostrar as habilidades não ficou muito claro quando você está escolhendo o personagem. Melhore a interação com o usuário."
After play: "Eu quero que você use subagentes para montar vários mapas diferentes e, no final, crie um seletor de mapas no menu principal."

After play: "i want to deploy to share with my driends and play toguether"

**Pitch:** Cachorros fugidos do quintal disputam 3 voltas pela vizinhança, e cada raça transforma carteiros, gatos e aspiradores em armadilhas para o rival.

**Genre:** corrida + jogo de festa

**Controls:** Jogador 1: WASD corre e vira, Espaço derrapa, E habilidade, R volta à pista. Jogador 2: setas, Shift direito derrapa, Enter habilidade, Backspace volta à pista. Controle: gatilhos e analógico, A derrapa, X habilidade, Y volta à pista. Telefone: polegar esquerdo vira; botões de derrapar e de habilidade à direita; o cão corre sozinho. *(guessed)*

**Question:** Jogar um perigo no rival é divertido? A tela dividida é legível? 3 voltas têm a duração certa?

**Hooks:** O perigo que atrapalha você vira a sua arma, de um jeito diferente em cada raça.

**Intent:** needs N players: 2 (you said: multijogador local)

## Look and references
- Look: bairro de brinquedo em low poly, no sol de fim de tarde *(provisional)*. Formas arredondadas nos cães e angulosas nos perigos. Gramado verde, asfalto lilás-acinzentado e cercas creme; laranja para o jogador 1, azul para o 2 e vermelho só para perigo. Detalhe próprio: orelhas, língua e rabo reagem à velocidade. Toda figura é desenhada: sem emoji e sem círculos simples. *(guessed)*
- References: nenhuma citada.
- View: 3D · Camera: atrás de cada cão, tela dividida esquerda/direita na mesma tela *(provisional)*; tela inteira para cada pessoa no telefone, sozinho ou pelo link

## First minute
Cada pessoa aperta um botão para entrar e escolhe a raça, vendo a habilidade em ação. Na largada, a primeira curva ensina a derrapar. Um gato cruza a pista, e passar raspando enche a habilidade. O jogador a usa, e o gato vai parar na frente do rival, que tropeça. *(guessed)*

## Challenge
A volta 1 tem poucos perigos, a 2 acrescenta aspiradores e a 3 enche a rua. Uma batida custa cerca de 2 segundos, nunca a corrida. Quem está atrás corre um pouco mais e recarrega antes. *(provisional)*

## Core loop
- Correr e derrapar pelas curvas para ganhar terreno.
- Passar raspando nos perigos para recarregar mais rápido.
- Usar a habilidade para jogar o perigo no rival e tomar a ponta.
- Cruzar a linha, ver o pódio e pedir revanche.

**Leads:** corrida lidera direção, câmera e voltas; jogo de festa lidera entrada dos jogadores, cão do computador, ajuda a quem está atrás e pódio.

## Goal & fail state
- Vence quem completar 3 voltas primeiro; perde quem chegar depois. Cada volta leva uns 45 segundos *(duração provisional)*.

## Features
- [x] Tela dividida para 2, no teclado ou em controles, com o computador na vaga vazia *(provisional)*
- [x] Um circuito fechado pela vizinhança, com 3 voltas, posição, tempos e pódio
- [x] Corrida estilo kart: derrapagem fácil, trombadas leves e volta rápida à pista *(provisional)*
- [x] Três perigos com comportamentos próprios: carteiro, gato e aspirador
- [x] Três raças: Border Collie (pastoreia), Beagle (uiva) e Dachshund (cava buraco) *(provisional)*
- [x] Mais cinco raças: Husky (congela), Buldogue Francês (tromba), Poodle (encanta), Golden Retriever (rouba carga) e Dálmata (enlameia a tela) *(raças escolhidas por Claude: guessed)*
- [x] Cães 3D redesenhados, cada raça com corpo, pelagem e corrida próprios
- [x] Jogar pelo link na mesma rede, cada pessoa no seu aparelho
- [x] Jogar pela internet com um link: duas pessoas, ligação direta entre os aparelhos (PeerJS)
- [x] Jogar no telefone com toque
- [x] Rede local por canal direto UDP, com o TCP de reserva
- [x] Escolha de raça com retratos para tocar e a habilidade mostrada em três passos
- [x] Seis mapas (Bairro, Praia, Montanha nevada, Centro à noite, Fazenda, Parque de diversões), cada um com traçado e aderência próprios
- [x] Marcas no chão: setas dão impulso, manchas escuras seguram, manchas claras escorregam
- [x] Seletor de mapas no menu principal; quem convida também troca na escolha de raça
- [x] Habilidade que recarrega com o tempo e mais rápido ao passar raspando *(provisional)*
- [x] Perigos que aumentam a cada volta e ajuda para quem está atrás *(provisional)*

## Your systems
- corrida de 3 voltas · in the slice
- multijogador local em tela dividida · in the slice
- controle externo · in the slice *(guessed)*
- raças com habilidade especial · in the slice
- link na mesma rede, sem tela compartilhada · in the slice
- telefone com toque · in the slice

## Keep

## Avoid

## Out of scope
- copa com vários circuitos: grow it
- melhorias e personalização dos cães: add it as a feature
- corrida pela internet em redes que bloqueiam a ligação direta: needs a relay server: not built yet
- versão em Unity: o jogo fica na web *(you said)*

## Build order
1. A fatia: circuito, tela dividida, 3 raças, 3 perigos, 3 voltas e pódio.
2. Ajustes depois de jogar: duração, força das habilidades e legibilidade.
3. Continuar na web.

---
**Kill condition:** se jogar o perigo no rival não divertir após duas rodadas de ajuste. *(guessed)*

**Who it's for / what they feel:** amigos no mesmo sofá, rindo da rasteira que deram no outro. *(guessed)*

**Games you love / don't:** nenhum citado.
