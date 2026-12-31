// PROTOTYPE - NOT FOR PRODUCTION
// Question: Jogar um perigo no rival é divertido? A tela dividida é legível? 3 voltas têm a duração certa?
// Date: 2026-12-30
// Every tuning value lives here, each with value, min, max and step. The game reads them live
// through tune.<name> (index.html); the tweak panel, an add-on, writes them back here.
window.CONFIG = {
  seed: 1, // every gameplay random call reads rng(), seeded from this (or ?seed= in the address)
  laps: { value: 3, min: 1, max: 6, step: 1 }, // voltas
  top_speed: { value: 18, min: 10, max: 30, step: 0.5 }, // m/s; a volta tem cerca de 700 m
  accel: { value: 15, min: 5, max: 40, step: 1 }, // m/s2
  brake: { value: 30, min: 10, max: 60, step: 1 }, // m/s2
  turn_rate: { value: 1.75, min: 0.8, max: 3.5, step: 0.05 }, // rad/s correndo
  grip: { value: 9, min: 2, max: 20, step: 0.5 }, // rapidez com que o corpo segue o focinho
  grass_speed: { value: 0.62, min: 0.3, max: 1, step: 0.02 }, // fração da velocidade na grama

  // Derrapagem
  drift_turn: { value: 2.05, min: 1, max: 4.5, step: 0.05 }, // rad/s derrapando
  drift_grip: { value: 3.6, min: 1, max: 12, step: 0.2 },
  drift_small: { value: 0.55, min: 0.2, max: 2, step: 0.05 }, // s até o impulso curto
  drift_big: { value: 1.3, min: 0.5, max: 4, step: 0.05 }, // s até o impulso longo
  boost_speed: { value: 1.32, min: 1, max: 2, step: 0.02 }, // x a velocidade
  boost_short: { value: 0.7, min: 0.2, max: 3, step: 0.1 }, // s
  boost_long: { value: 1.4, min: 0.4, max: 4, step: 0.1 }, // s

  // Habilidade
  charge_time: { value: 16, min: 4, max: 60, step: 1 }, // s para encher sozinha
  near_miss: { value: 0.34, min: 0, max: 1, step: 0.02 }, // carga por passar raspando
  near_radius: { value: 3.4, min: 1.8, max: 7, step: 0.1 }, // m
  start_charge: { value: 0.45, min: 0, max: 1, step: 0.05 },
  ability_reach: { value: 60, min: 15, max: 200, step: 5 }, // m em volta do cão
  ability_count: { value: 3, min: 1, max: 6, step: 1 }, // perigos por uso, no máximo
  send_speed: { value: 48, min: 25, max: 90, step: 1 }, // m/s dos perigos a caminho
  trap_lead: { value: 0.95, min: 0.4, max: 2.5, step: 0.05 }, // s de aviso na frente do rival
  trap_time: { value: 5, min: 1, max: 15, step: 0.5 }, // s que o bloqueio fica (Collie)
  herd_gap: { value: 2.9, min: 1.5, max: 6, step: 0.1 }, // m entre um perigo e outro (Collie e Beagle)
  herd_follow: { value: 2, min: 0, max: 10, step: 0.5 }, // m/s de lado com que o bloqueio acompanha o rival até 9 m dele (Collie)
  chase_speed: { value: 1.1, min: 0.9, max: 1.6, step: 0.02 }, // x a velocidade do cão (Beagle)
  chase_time: { value: 3, min: 1, max: 15, step: 0.1 }, // s
  hole_radius: { value: 2.1, min: 1, max: 5, step: 0.1 }, // m (Dachshund)
  hole_time: { value: 18, min: 3, max: 60, step: 1 }, // s
  chase_side: { value: 3, min: 1, max: 12, step: 0.5 }, // m/s de lado de quem persegue (Beagle)
  dodge_side: { value: 2.2, min: 0.5, max: 6, step: 0.1 }, // m de lado em cerca de meio segundo para despistar
  // Husky
  ice_length: { value: 13, min: 4, max: 30, step: 1 }, // m ao longo da pista
  ice_width: { value: 6.8, min: 3, max: 14, step: 0.1 }, // m; a pista tem 15
  ice_time: { value: 7, min: 2, max: 20, step: 0.5 }, // s que o gelo fica
  ice_blocks: { value: 2, min: 0, max: 4, step: 1 }, // perigos congelados sobre o gelo
  slip_time: { value: 1.8, min: 0.3, max: 5, step: 0.1 }, // s escorregando depois de pisar
  slip_grip: { value: 0.14, min: 0.02, max: 1, step: 0.02 }, // x a aderência
  slip_turn: { value: 0.75, min: 0.2, max: 1, step: 0.05 }, // x a curva
  slip_speed: { value: 0.5, min: 0.4, max: 1, step: 0.02 }, // x a velocidade
  // Buldogue
  ram_time: { value: 2.5, min: 1, max: 8, step: 0.1 }, // s de investida
  ram_speed: { value: 1.1, min: 1, max: 2, step: 0.02 }, // x a velocidade
  ram_turn: { value: 0.8, min: 0.3, max: 1, step: 0.05 }, // x a curva
  ram_reach: { value: 2.4, min: 1.5, max: 5, step: 0.1 }, // m
  fling_speed: { value: 15, min: 5, max: 40, step: 1 }, // m/s a mais que o rival, já perto dele
  fling_aim: { value: 26, min: 8, max: 60, step: 1 }, // m: daqui em diante não muda mais de lado
  // Poodle
  escort_time: { value: 3.6, min: 2, max: 15, step: 0.5 }, // s de escolta
  escort_radius: { value: 2.9, min: 1.8, max: 6, step: 0.1 }, // m
  escort_spin: { value: 3.2, min: 0.5, max: 8, step: 0.1 }, // rad/s
  escort_throw: { value: 1, min: 0, max: 3, step: 1 }, // quantos voam no rival no fim
  // Golden
  ball_time: { value: 0.8, min: 0.3, max: 2, step: 0.1 }, // s de voo da bola
  fetch_side: { value: 4.5, min: 1, max: 12, step: 0.5 }, // m/s de lado de quem pegou a bola
  fetch_rob: { value: 0.5, min: 0, max: 1, step: 0.05 }, // parte da carga do rival
  fetch_bonus: { value: 0.1, min: 0, max: 1, step: 0.05 }, // carga a mais na entrega
  fetch_boost: { value: 1.6, min: 0, max: 3, step: 0.1 }, // s de impulso na entrega
  fetch_slow: { value: 0.35, min: 0.2, max: 1, step: 0.05 }, // x a velocidade do rival no roubo
  // Dálmata
  mud_time: { value: 3.5, min: 1, max: 8, step: 0.1 }, // s de lama na tela
  mud_wait: { value: 6, min: 2, max: 15, step: 0.5 }, // s que o perigo espera na poça
  mud_reach: { value: 4.2, min: 2, max: 8, step: 0.1 }, // m de lado que a lama alcança
  mud_speed: { value: 0.64, min: 0.5, max: 1, step: 0.02 }, // x a velocidade, enlameado
  mud_grip: { value: 0.4, min: 0.1, max: 1, step: 0.05 }, // x a aderência, enlameado
  mud_shake: { value: 2.2, min: 1, max: 6, step: 0.1 }, // x mais rápido que a lama sai durante um impulso

  // Mapas: x sobre os valores gerais (o Bairro usa os gerais)
  praia_speed: { value: 1.04, min: 0.8, max: 1.2, step: 0.01 },
  praia_grip: { value: 1, min: 0.3, max: 1.5, step: 0.05 },
  praia_grass: { value: 0.85, min: 0.6, max: 1.4, step: 0.05 }, // fora da pista: areia
  neve_speed: { value: 1, min: 0.8, max: 1.2, step: 0.01 },
  neve_grip: { value: 0.6, min: 0.3, max: 1.5, step: 0.05 },
  neve_grass: { value: 0.95, min: 0.6, max: 1.4, step: 0.05 },
  noite_speed: { value: 1, min: 0.8, max: 1.2, step: 0.01 },
  noite_grip: { value: 1.1, min: 0.3, max: 1.5, step: 0.05 },
  noite_grass: { value: 1.2, min: 0.6, max: 1.4, step: 0.05 }, // fora da pista: calçada
  fazenda_speed: { value: 1, min: 0.8, max: 1.2, step: 0.01 },
  fazenda_grip: { value: 0.85, min: 0.3, max: 1.5, step: 0.05 },
  fazenda_grass: { value: 1.1, min: 0.6, max: 1.4, step: 0.05 },
  parque_speed: { value: 1.02, min: 0.8, max: 1.2, step: 0.01 },
  parque_grip: { value: 1, min: 0.3, max: 1.5, step: 0.05 },
  parque_grass: { value: 1, min: 0.6, max: 1.4, step: 0.05 },
  // Marcas no chão dos mapas
  zone_boost: { value: 0.9, min: 0.2, max: 3, step: 0.1 }, // s de impulso nas setas
  zone_slow: { value: 0.7, min: 0.3, max: 1, step: 0.02 }, // x a velocidade nas manchas escuras
  zone_slick: { value: 0.25, min: 0.05, max: 1, step: 0.05 }, // x a aderência nas manchas claras

  // Batidas
  tumble_time: { value: 1.05, min: 0.3, max: 3, step: 0.05 }, // s no chão; com a retomada, uns 2 s
  hole_stun: { value: 1.35, min: 0.3, max: 3, step: 0.05 }, // s preso no buraco
  safe_time: { value: 1.8, min: 0, max: 5, step: 0.1 }, // s sem bater de novo

  // Ajuda a quem está atrás
  help_speed: { value: 0.08, min: 0, max: 0.4, step: 0.01 }, // fração a mais, no máximo
  help_gap: { value: 50, min: 10, max: 200, step: 5 }, // m de distância para a ajuda toda
  help_charge: { value: 1.5, min: 1, max: 4, step: 0.1 }, // x a recarga

  // Perigos soltos: quantos em cada volta de quem lidera
  cats_1: { value: 4, min: 0, max: 14, step: 1 },
  cats_2: { value: 5, min: 0, max: 14, step: 1 },
  cats_3: { value: 7, min: 0, max: 14, step: 1 },
  mail_1: { value: 3, min: 0, max: 10, step: 1 },
  mail_2: { value: 4, min: 0, max: 10, step: 1 },
  mail_3: { value: 6, min: 0, max: 10, step: 1 },
  vac_1: { value: 0, min: 0, max: 8, step: 1 },
  vac_2: { value: 4, min: 0, max: 8, step: 1 },
  vac_3: { value: 6, min: 0, max: 8, step: 1 },
  cat_speed: { value: 8.5, min: 3, max: 20, step: 0.5 }, // m/s atravessando
  mail_speed: { value: 3, min: 0, max: 10, step: 0.5 }, // m/s contra a corrida
  vac_pull: { value: 5, min: 0, max: 15, step: 0.5 }, // m/s que o aspirador puxa
  vac_reach: { value: 7.5, min: 2, max: 15, step: 0.5 }, // m

  // Raças: x sobre os valores acima
  collie_speed: { value: 1.03, min: 0.8, max: 1.2, step: 0.01 },
  collie_turn: { value: 1.0, min: 0.7, max: 1.4, step: 0.01 },
  collie_accel: { value: 1, min: 0.6, max: 1.6, step: 0.01 },
  beagle_speed: { value: 1.0, min: 0.8, max: 1.2, step: 0.01 },
  beagle_turn: { value: 0.98, min: 0.7, max: 1.4, step: 0.01 },
  beagle_accel: { value: 1.3, min: 0.6, max: 1.6, step: 0.01 },
  dachs_speed: { value: 0.99, min: 0.8, max: 1.2, step: 0.01 },
  dachs_turn: { value: 1.16, min: 0.7, max: 1.4, step: 0.01 },
  dachs_accel: { value: 1.05, min: 0.6, max: 1.6, step: 0.01 },
  husky_speed: { value: 1.0, min: 0.8, max: 1.2, step: 0.01 },
  husky_turn: { value: 0.98, min: 0.7, max: 1.4, step: 0.01 },
  husky_accel: { value: 1.0, min: 0.6, max: 1.6, step: 0.01 },
  bulldog_speed: { value: 0.97, min: 0.8, max: 1.2, step: 0.01 },
  bulldog_turn: { value: 0.97, min: 0.7, max: 1.4, step: 0.01 },
  bulldog_accel: { value: 1.08, min: 0.6, max: 1.6, step: 0.01 },
  poodle_speed: { value: 0.98, min: 0.8, max: 1.2, step: 0.01 },
  poodle_turn: { value: 1.03, min: 0.7, max: 1.4, step: 0.01 },
  poodle_accel: { value: 1.0, min: 0.6, max: 1.6, step: 0.01 },
  golden_speed: { value: 1.01, min: 0.8, max: 1.2, step: 0.01 },
  golden_turn: { value: 1.0, min: 0.7, max: 1.4, step: 0.01 },
  golden_accel: { value: 0.98, min: 0.6, max: 1.6, step: 0.01 },
  dalmata_speed: { value: 1.02, min: 0.8, max: 1.2, step: 0.01 },
  dalmata_turn: { value: 0.98, min: 0.7, max: 1.4, step: 0.01 },
  dalmata_accel: { value: 0.98, min: 0.6, max: 1.6, step: 0.01 },
  // O forte de cada raça nova
  husky_grass: { value: 1.3, min: 1, max: 1.6, step: 0.02 }, // x a velocidade na grama
  bulldog_rise: { value: 0.25, min: 0, max: 2, step: 0.05 }, // quanto a mais o tombo passa rápido
  poodle_drift: { value: 1.5, min: 1, max: 3, step: 0.1 }, // x a aderência derrapando
  golden_charge: { value: 0.15, min: 0, max: 1, step: 0.01 }, // recarga a mais
  dalmata_boost: { value: 1.1, min: 1, max: 1.3, step: 0.01 }, // x a velocidade do impulso

  ai_speed: { value: 0.95, min: 0.6, max: 1.2, step: 0.01 }, // cão do computador
  ai_sight: { value: 16, min: 2, max: 30, step: 1 }, // m a que ele vê gelo e lama
  ai_wait: { value: 2.5, min: 0, max: 10, step: 0.5 }, // s, no máximo, até usar a habilidade
  cam_dist: { value: 7.2, min: 4, max: 14, step: 0.2 }, // m
  cam_height: { value: 3.9, min: 1.5, max: 10, step: 0.1 }, // m
  volume: { value: 0.5, min: 0, max: 1, step: 0.05 },
};
