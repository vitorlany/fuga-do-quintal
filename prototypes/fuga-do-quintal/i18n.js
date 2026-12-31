// PROTOTYPE - NOT FOR PRODUCTION
// Question: Jogar um perigo no rival é divertido? A tela dividida é legível? 3 voltas têm a duração certa?
// Date: 2026-12-31
// Languages. The game writes its text in Portuguese, and I18n.tr() turns it into the player's language at the moment it is
// drawn. So what travels between two devices stays in Portuguese, and each player reads their own language.
// New text: add it to EN, or to RULES when part of it changes. Anything missing shows in Portuguese.
'use strict';
const I18n = (() => {
  const EN = {
    // Title
    'Fuga do quintal': 'Backyard Escape', 'Fuga do quintal: corrida de cachorros em 3D': 'Backyard Escape: 3D dog racing', // the second is the browser tab's
    '3 voltas. O perigo da rua é a sua arma.': '3 laps. Street hazards are your weapon.',
    'Jogar sozinho': 'Play alone', '2 na mesma tela': '2 on one screen', 'Convidar pelo link': 'Invite by link',
    'Você entrou pelo link': 'You joined by link', 'Deixe esta página aberta.': 'Keep this page open.',
    'O cão corre sozinho. Polegar esquerdo vira, o direito derrapa e usa a habilidade.': 'The dog runs by itself. Left thumb steers, right thumb drifts and uses the ability.',
    'Para convidar pelo link, abra o jogo pelo arquivo jogar.bat.': 'To invite by link, open the game with the jogar.bat file.',
    'Correr e virar': 'Run and steer', 'Derrapar': 'Drift', 'Habilidade': 'Ability', 'Voltar à pista': 'Back to track',
    'Teclado esquerdo': 'Left keyboard', 'Teclado direito': 'Right keyboard', 'Controle': 'Gamepad',
    'Espaço': 'Space', 'Setas': 'Arrows', 'Shift direito ou ponto': 'Right Shift or period', 'Gatilhos e analógico': 'Triggers and stick',
    'Shift dir. ou ponto': 'right Shift or period',
    'Vire o telefone': 'Turn your phone', 'A corrida usa a tela deitada.': 'The race is played sideways.',
    'Abrir em tela cheia': 'Go full screen', 'Sair da tela cheia': 'Exit full screen',

    // Maps
    'Bairro': 'Neighborhood', 'Casas, cercas e curvas médias': 'Houses, fences and medium corners',
    'Praia': 'Beach', 'Rápida, com retas longas e poças': 'Fast, with long straights and puddles',
    'Montanha nevada': 'Snowy mountain', 'Escorregadia: freie antes da curva': 'Slippery: brake before the corner',
    'Centro à noite': 'Downtown at night', 'Quarteirões, curvas fechadas e neon': 'City blocks, tight corners and neon',
    'Fazenda': 'Farm', 'Estrada de terra, lama e curvas largas': 'Dirt road, mud and wide corners',
    'Parque de diversões': 'Amusement park', 'Cheia de setas de impulso e zigue-zagues': 'Full of speed arrows and zigzags',

    // Breeds
    'Husky Siberiano': 'Siberian Husky', 'Buldogue Francês': 'French Bulldog', 'Dálmata': 'Dalmatian',
    'Pastorear': 'Herd', 'Uivar': 'Howl', 'Cavar': 'Dig', 'Congelar': 'Freeze', 'Trombar': 'Ram', 'Encantar': 'Charm', 'Buscar': 'Fetch', 'Enlamear': 'Splash',
    'Você late para os perigos': 'You bark at the hazards', 'Eles correm para a frente do rival': "They run into the rival's path", 'O rival bate e cai': 'The rival crashes and falls',
    'Você uiva': 'You howl', 'Os perigos perseguem o rival': 'Hazards chase the rival', 'Quem é alcançado cai': 'Whoever gets caught falls',
    'Você cava': 'You dig', 'Um buraco abre na frente do rival': 'A hole opens in front of the rival', 'O rival cai dentro': 'The rival falls in',
    'Gelo cobre a pista do rival': "Ice covers the rival's road", 'O rival escorrega e fica lento': 'The rival slips and slows down',
    'Você dispara e nada derruba você': 'You charge and nothing can stop you', 'O perigo que você toca sai voando': 'Any hazard you touch goes flying', 'Ele acerta o rival': 'It hits the rival',
    'Os perigos dançam em volta de você': 'Hazards dance around you', 'Cada um protege você de uma batida': 'Each one shields you from a crash', 'No fim, um deles voa no rival': 'At the end, one flies at the rival',
    'Você joga a bola': 'You throw the ball', 'Um perigo rouba a carga do rival': "A hazard steals the rival's charge", 'A carga vem para você': 'The charge comes to you',
    'Você abre uma poça de lama': 'You open a mud puddle', 'Um perigo pula nela e espirra': 'A hazard jumps in and splashes', 'A lama suja a tela do rival': "Mud covers the rival's screen",
    'Corre mais no fim da reta': 'Highest top speed', 'Retoma a corrida mais rápido': 'Gets back up to speed fastest', 'Faz as curvas mais fechadas': 'Tightest cornering',
    'Perde menos velocidade na grama': 'Loses less speed on grass', 'Levanta mais rápido do tombo': 'Recovers fastest from a fall', 'Derrapa sem perder a linha': 'Holds its line in a drift',
    'Recarrega a habilidade mais rápido': 'Recharges its ability faster', 'O impulso da derrapagem rende mais': 'Faster drift bursts',

    // Choosing a breed
    'Trocar': 'Change', 'Sair': 'Leave', 'Mudar mapa': 'Change map', 'Mapa': 'Map', 'Mostrar o link ao rival': 'Show the rival the link',
    'Esperando o rival': 'Waiting for the rival', 'Contra o computador': 'Against the computer', 'Pronto!': 'Ready!', 'Ainda escolhendo': 'Still choosing',
    'Toque em Trocar para mudar de raça': 'Tap Change to pick another breed', 'Toque em uma raça para ver a habilidade': 'Tap a breed to see its ability',
    'Clique em uma raça, ou use as setas': 'Click a breed, or use the arrow keys', 'toque na pata': 'tap the paw', 'toque na pata quando encher': 'tap the paw when full',
    'Pronto! Esperando o rival': 'Ready! Waiting for the rival', 'Largada!': 'Starting!', 'Correr com esta raça': 'Race with this breed',
    'Você': 'You', 'O computador corre aqui': 'The computer runs here', 'Quem corre aqui?': 'Who runs here?',
    'Enter ou A no controle para entrar': 'Enter, or A on a gamepad, to join', 'E, Espaço ou A no controle para entrar': 'E, Space, or A on a gamepad, to join',
    'Exemplo de raça e habilidade': 'Example of a breed and its ability',

    // Race
    'Preparar': 'Get ready', 'Já!': 'Go!', 'Última volta!': 'Last lap!', 'Venceu!': 'You win!', 'Chegou!': 'Finished!', 'computador': 'computer',
    'Virar': 'Steer', 'Solte!': 'Let go!', 'Freio': 'Brake', 'Pista': 'Track', 'Esperando o rival chegar': 'Waiting for the rival to finish',
    'O cão corre sozinho. Vire com o polegar esquerdo': 'The dog runs by itself. Steer with your left thumb', 'Preso? Toque em Pista para voltar': 'Stuck? Tap Track to go back',
    'Deslize o polegar esquerdo para virar': 'Slide your left thumb to steer', 'Segure... e solte para dar impulso': 'Hold... and let go for a burst',
    'Na curva, vire e segure Derrapar': 'In a corner, steer and hold Drift', 'Passe raspando no perigo para carregar': 'Brush past a hazard to recharge',
    'Corra: gatilho direito': 'Run: right trigger', 'Corra: setas': 'Run: arrow keys',
    'Passou raspando!': 'Near miss!', 'O gato te derrubou!': 'The cat tripped you!', 'Trombou no carteiro!': 'You hit the mailman!', 'O aspirador te pegou!': 'The vacuum got you!', 'Caiu no buraco!': 'You fell in the hole!',
    'Rasteira! buraco no rival': 'Takedown! Rival in the hole', 'O par te salvou!': 'Your partner saved you!', 'Despistou!': 'Dodged it!', 'Pegou! Está trazendo': 'Got it! Coming back',
    'Buraco na pista!': 'Hole ahead!', 'Gelo! Passe à esquerda': 'Ice! Keep left', 'Gelo! Passe à direita': 'Ice! Keep right', 'Gelo na pista!': 'Ice ahead!',
    'Lama! Passe à esquerda': 'Mud! Keep left', 'Lama! Passe à direita': 'Mud! Keep right', 'Buldogue vindo! Desvie': 'Bulldog coming! Dodge', 'Vem perigo voando!': 'Flying hazard!',
    'Não encoste no Poodle!': "Don't touch the Poodle!", 'O Poodle armou a dança!': "The Poodle's dance is on!", 'Atrás! Mude de lado': 'Behind! Switch sides', 'Vem voando! Desvie': 'Incoming! Dodge',
    'Nenhum perigo livre': 'No hazard free', 'Bom garoto! Carga e impulso': 'Good boy! Charge and burst', 'Escorregou no gelo!': 'You slipped on ice!', 'O rival escorregou!': 'The rival slipped!',
    'Lama na cara!': 'Mud in your face!', 'O rival está enlameado!': 'The rival is covered in mud!', 'Escapou da lama!': 'You dodged the mud!',
    'O buldogue te atropelou!': 'The bulldog ran you over!', 'Trombada no rival!': 'You rammed the rival!',
    'Gato': 'Cat', 'Carteiro': 'Mailman', 'Aspirador': 'Vacuum', 'Buraco': 'Hole',

    // Pause and results
    'Pausa': 'Paused', 'Continuar': 'Continue', 'Trocar de raça': 'Change breed', 'A corrida para nos dois aparelhos.': 'The race stops on both devices.', 'Controle desconectado': 'Gamepad disconnected',
    'P ou Start: continuar': 'P or Start: continue', 'Q ou B: trocar de raça': 'Q or B: change breed', 'M: som      L: idioma': 'M: sound      L: language', 'Enter ou A: revanche      Q ou B: trocar de raça': 'Enter or A: rematch      Q or B: change breed',
    'Revanche': 'Rematch', 'não chegou': 'no finish', 'Tempo': 'Time', 'Melhor volta': 'Best lap', 'Rasteiras no rival': 'Takedowns', 'Habilidade usada': 'Ability used',
    'Trombadas': 'Crashes', 'Passou raspando': 'Near misses', 'Impulsos': 'Bursts', 'Computador': 'Computer', 'Laranja': 'Orange', 'Azul': 'Blue',
    'Você venceu!': 'You won!', 'O rival venceu!': 'The rival won!', 'O computador venceu!': 'The computer won!',

    // Playing by link
    'Procurando o computador do anfitrião...': "Looking for the host's computer...", 'Seu colega caiu. O computador corre por ele.': 'Your friend dropped out. The computer is running for them.',
    'Para jogar em rede, abra o jogo pelo jogar.bat.': 'To play over the network, open the game with jogar.bat.',
    'Só o computador que abriu o jogo cria a sala. Peça o link a ele.': 'Only the computer that opened the game can create the room. Ask there for the link.',
    'A sala já está cheia. Peça outro link ao seu colega.': 'The room is full. Ask your friend for another link.', 'O jogo foi aberto em outra aba. Continue por lá.': 'The game was opened in another tab. Continue there.',
    'Só o computador que abriu o jogo cria a sala.': 'Only the computer that opened the game can create the room.', 'O jogo foi atualizado. Recarregue a página.': 'The game was updated. Reload the page.',
    'Há salas demais abertas. Feche outras abas do jogo.': 'Too many rooms are open. Close other tabs of the game.', 'A conexão parou. Recarregue a página.': 'The connection stopped. Reload the page.',
    'As redes não deixaram ligar direto. Tente outra rede, como o mesmo Wi-Fi.': 'The networks blocked a direct connection. Try another one, such as the same Wi-Fi.',
    'O serviço de salas não respondeu. Tentando de novo...': 'The room service did not answer. Trying again...', 'Conectando...': 'Connecting...',
    'Sem conexão. Tentando de novo... Confira a internet.': 'No connection. Trying again... Check your internet.', 'Sem conexão. Tentando de novo... Confira o Wi-Fi.': 'No connection. Trying again... Check your Wi-Fi.',
    'A sala ainda não abriu. Esperando seu colega...': 'The room is not open yet. Waiting for your friend...', 'O servidor parou. Abra o jogar.bat de novo.': 'The server stopped. Open jogar.bat again.',
    'Seu colega tentou entrar, mas as redes não deixaram. Tentem outra rede.': 'Your friend tried to join, but the networks blocked it. Try another network.',
    'O computador do seu colega caiu. Esperando voltar...': "Your friend's computer dropped out. Waiting for it to return...", 'Esperando seu colega abrir o link.': 'Waiting for your friend to open the link.',
    'O jogo parou no computador do seu colega.': "The game stopped on your friend's computer.", 'A rede está lenta.': 'The network is slow.',
    'Jogar em rede': 'Play over the network', 'Chame um colega para correr': 'Invite a friend to race', 'Fechar': 'Close', 'QR code do link': 'QR code of the link',
    'Mande o link ou aponte a câmera do telefone:': 'Send the link or point a phone camera at the code:', 'Na mesma rede Wi-Fi, aponte a câmera do telefone ou abra:': 'On the same Wi-Fi, point a phone camera at the code or open:',
    'Copiar link': 'Copy link', 'Outro endereço': 'Another address', 'Link copiado': 'Link copied', 'Selecione o link e copie': 'Select the link and copy it', 'Criando a sala...': 'Creating the room...',
    'Não abriu no telefone? Libere o Node.js no firewall do Windows, em redes privadas e públicas.': 'Not opening on the phone? Allow Node.js through the Windows firewall, on private and public networks.',
    'Deixe esta página aberta. Mande o link só a quem você conhece: os dois aparelhos se ligam direto, e cada um pode ver o endereço de internet do outro.': "Keep this page open. Only send the link to people you know: the two devices connect directly, and each can see the other's internet address.",
    'O firewall do Windows está bloqueando o Node.js: o telefone não vai abrir o link. Veja na janela do jogar.bat como liberar.': 'The Windows firewall is blocking Node.js, so the phone will not open the link. The jogar.bat window shows how to allow it.',
  };
  const NAMES = { pt: 'Português', en: 'English' }; // in the order of the menu; Solo draws a flag for each
  const cap = s => s[0].toUpperCase() + s.slice(1), has = s => Object.hasOwn(EN, s);
  const low = s => (has(cap(s)) ? EN[cap(s)].toLowerCase() : s); // a text the game wrote in small letters
  const MAP = 'Bairro|Praia|Montanha nevada|Centro à noite|Fazenda|Parque de diversões', HAZ = 'Gato|Carteiro|Aspirador';
  const ACT = 'Pastorear|Uivar|Cavar|Congelar|Trombar|Encantar|Buscar|Enlamear';
  // Text with a part that changes: the pattern, then the English made from its groups. The first match wins.
  const RULES = [
    [/^Volta (\d+(?:\/\d+)?)$/, n => `Lap ${n}`],
    [/^(Rival )?(\d+) m (atrás|à frente)$/, (r, n, w) => `${r || ''}${n} m ${w === 'atrás' ? 'behind' : 'ahead'}`],
    [/^(.+) \((P|Q|Enter)\)$/, (s, k) => `${tr(s)} (${k})`],
    [new RegExp(`^(${MAP})\\. (.+)$`), (m, l) => `${tr(m)}. ${tr(l)}`],
    [new RegExp(`^(${ACT})!$`), a => `${tr(a)}!`],
    [new RegExp(`^(${HAZ}) (roubou sua carga|quer sua carga|vindo|arremessado|no buraco)!$`), (h, w) => `${tr(h)} ${{ 'roubou sua carga': 'stole your charge', 'quer sua carga': 'wants your charge', vindo: 'coming', arremessado: 'launched', 'no buraco': 'in the hole' }[w]}!`],
    [new RegExp(`^Rasteira! (${HAZ}) no rival$`, 'i'), h => `Takedown! ${tr(cap(h))} hit the rival`],
    [/^(\d+) perigos vindo!$/, n => `${n} hazards coming!`],
    [/^Fuja! (\d+) atrás de você$/, n => `Run! ${n} behind you`],
    [new RegExp(`^Fuja! (${HAZ}) atrás$`), h => `Run! ${tr(h)} behind`],
    [/^Contramão! Toque em Pista$/, () => 'Wrong way! Tap Track'],
    [/^Contramão! (.+) volta$/, k => `Wrong way! Press ${k}`],
    [/^Contramão! $/, () => 'Wrong way!'],
    [/^Toque em (.+)!$/, a => `Tap ${tr(a)}!`],
    [/^Corra: (.+)$/, k => `Run: ${low(k)}`],
    [/^Na curva, segure (.+)$/, k => `In a corner, hold ${tr(k)}`],
    [/^Rede lenta: (\d+) ms$/, n => `Slow network: ${n} ms`],
    [/^Mapa: (.+)$/, m => `Map: ${tr(m)}`],
    [/^Rival: (.+)$/, b => `Rival: ${tr(b)}`],
    [/^Ponto forte: (.+)$/, t => `Strength: ${low(t)}`],
    [/^(.+), com a barra cheia$/, k => `${tr(k)}, when the bar is full`],
    [/^Esperando quem convidou(\.+)$/, d => `Waiting for the host${d}`],
    [/^Esquerda e direita trocam de raça\. (.+) confirma\.$/, k => `Left and right change breed. ${k} confirms.`],
    [/^Pronto! Largada em (\d+)\. (.+) larga já\.$/, (n, k) => `Ready! Starting in ${n}. ${k} starts now.`],
    [/^com o (.+)$/, b => `with the ${tr(b)}`],
    [/^(Laranja|Azul) venceu com o (.+)!$/, (p, b) => `${tr(p)} won with the ${tr(b)}!`],
    [/^(.*)(\d+) quadros por segundo$/, (a, n) => `${a}${n} frames per second`],
    [/^Colega conectado(.*)$/, p => `Friend connected${p}`],
    [new RegExp(`^(.+): (${ACT})!$`, 'i'), (k, a) => `${k}: ${low(a)}!`],
  ];

  // The player's choice, or else the browser's language
  let lang = '';
  try { lang = localStorage.getItem('idioma') || ''; } catch (e) { /* private window */ }
  if (!Object.hasOwn(NAMES, lang)) lang = /^pt/i.test(navigator.language || '') ? 'pt' : 'en';

  const seen = new Map(); let heard = null;
  function find(s) {
    if (has(s)) return EN[s];
    for (const [re, f] of RULES) { const m = re.exec(s); if (m) return f(...m.slice(1)); }
    return s;
  }
  /** A text of the game in the player's language. Numbers and unknown texts come back as they are. */
  function tr(s) {
    if (lang === 'pt' || typeof s !== 'string' || !s) return s;
    let t = seen.get(s); if (t === undefined) { if (seen.size > 800) seen.clear(); seen.set(s, t = find(s)); } // race times keep changing, so this never grows without end
    return t;
  }
  function page() { document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en'; document.title = tr('Fuga do quintal: corrida de cachorros em 3D'); }
  function set(l) {
    if (l === lang || !Object.hasOwn(NAMES, l)) return; lang = l; seen.clear(); page(); if (heard) heard();
    try { localStorage.setItem('idioma', lang); } catch (e) { /* private window */ }
  }
  page();
  return { tr, set, NAMES, next() { const l = Object.keys(NAMES); set(l[(l.indexOf(lang) + 1) % l.length]); }, get lang() { return lang; }, set onChange(f) { heard = f; } };
})();
