// PROTOTYPE - NOT FOR PRODUCTION
// Question: Jogar um perigo no rival é divertido? A tela dividida é legível? 3 voltas têm a duração certa?
// Date: 2026-12-30
// The neighbourhood: the first map, and the example the others follow.
'use strict';
addMap({
  id: 'bairro', name: 'Bairro', line: 'Casas, cercas e curvas médias', // the menu shows both
  points: [[-60, 80], [0, 82], [60, 80], [106, 66], [118, 28], [92, 4], [52, 6], [28, -18], [44, -48], [30, -80],
    [-14, -88], [-44, -66], [-40, -34], [-62, -12], [-98, -20], [-126, 4], [-122, 50], [-98, 76]], // [x, z] round the loop; the race starts at the first and goes to the second
  // env, paint: only what differs from DAY and PAINT in world.js. zones: [{ kind: 'boost' | 'slow' | 'slick', s, l, len, w }], metres; s along the track, l from the centre, right positive
  build(c) {
    const { up, r, at, T } = c;
    const houses = c.along(15, 9, 7.4, 13, (x, z, h) => Kit.house(up, r, x, z, h + Math.PI)); // doors to the street
    c.scatter(420, 3, 0, (x, z) => { if (!houses.some(b => Math.hypot(b[0] - x, b[1] - z) < 8)) Kit.tree(up, r, x, z, 0.8 + r() * 0.7); });
    for (let s = 20; s < T.L; s += 46) { // yellow hydrants along the verge
      const p = at(s, (r() < 0.5 ? -1 : 1) * (HW + 2.6));
      up.add('cyl', '#f2c230', [p.x, 0.5, p.z], [0.55, 1, 0.55]); up.add('ico', '#f2c230', [p.x, 1.05, p.z], [0.6, 0.5, 0.6]); up.add('box', '#d39c18', [p.x, 0.65, p.z], [0.95, 0.24, 0.24], [0, p.h, 0]);
    }
  },
});
