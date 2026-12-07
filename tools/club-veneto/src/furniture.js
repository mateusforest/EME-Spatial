import { PLAN, inside, roomsOf } from './site.js';

// Os pontos da prancha identificam ambientes. A peça deve caber entre as paredes.
function fit(room, poly, width, depth) {
  for (const offset of [0, 0.25, 0.50, 0.75]) {
    const shifts = offset ? [[offset, 0], [-offset, 0], [0, offset], [0, -offset]] : [[0, 0]];
    for (const [dx, dy] of shifts) {
      const x = room.x + dx, y = room.y + dy;
      for (const turned of [false, true]) {
        const a = (turned ? depth : width) / 2 + 0.06, b = (turned ? width : depth) / 2 + 0.06;
        if (![-a, a].every(i => [-b, b].every(j => inside(poly, x + i, y + j)))) continue;
        if (PLAN.walls.some(([x0, y0, x1, y1]) => x0 < x+a && x1 > x-a && y0 < y+b && y1 > y-b)) continue;
        return { x, y, turned };
      }
    }
  }
}

export function furnishUnit(unit, emit) {
  for (const room of roomsOf(unit)) {
    const bed = room.nome === 'Dormitório', bath = room.nome === 'Banheiro';
    if (!bed && !bath) continue;
    let w = bed ? (parseFloat(room.area.replace(',', '.')) >= 9 ? 1.36 : 0.91) : 0.68;
    const d = bed ? 1.90 : 0.48;
    let pos = fit(room, unit.poly, w, d);
    if (!pos && bed && w > 1) {
      w = 0.91;
      pos = fit(room, unit.poly, w, d);
    }
    if (!pos) continue;
    const piece = (left, right, near, far, base, top, color) => {
      const { x, y, turned } = pos;
      if (turned) emit(x-far, x-near, y+left, y+right, base, top, color);
      else emit(x+left, x+right, y+near, y+far, base, top, color);
    };
    if (bed) {
      piece(-w/2, w/2, -0.95, 0.95, 0.19, 0.42, '#806347');
      piece(-w/2, w/2, -0.93, 0.92, 0.42, 0.59, '#ede5d8');
      piece(-w/2, w/2, -0.35, 0.92, 0.59, 0.65, '#738d91');
      piece(-w*0.4, w*0.4, -0.83, -0.49, 0.59, 0.70, '#fbf2e7');
    } else {
      piece(-0.34, 0.34, -0.24, 0.24, 0.18, 0.76, '#937552');
      piece(-0.34, 0.34, -0.24, 0.24, 0.76, 0.84, '#e5e0d4');
      piece(-0.2, 0.2, -0.13, 0.13, 0.84, 0.86, '#a7bbb7');
    }
  }
}
