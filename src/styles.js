// styles.js: what each building is made of. src: 'photo' = a real photo was looked at; 'assumed' = not seen yet, plausible from
// its era and neighbours. Heights and setbacks always come from LiDAR. win: 0 sash windows, 1 ribbon, 2 vertical strips,
// 3 curtain wall, 4 round-arched, 5 none, 6 pointed Gothic.
import { houseStyle, roofOf } from './houses.js';
import { PAL } from './look.js';
import { hash } from './geom.js';
const B = PAL.brick, D = PAL.brickDark, S = PAL.stone, CU = PAL.copper, SL = PAL.slate, CO = PAL.concrete;
const hall = (n, o = {}) => ({ name: n, wall: '#95604e', trim: '#dcd6ca', roof: '#8f8a84', glass: '#4c5960', win: 0, ww: 2.7, gap: 2, flat: 1, src: 'video', x: { cols: 2, rows: 1, wh: 40, sill: 32, plain: 1, bare: 1 }, ...o }), hall4 = n => hall(n, { wall: '#80503f', ww: 1, gap: 2.4, x: { cols: 1, rows: 2, wh: 42, sill: 32, plain: 1, bare: 1 } });
const old = (o = {}) => ({ wall: B, trim: S, roof: CU, glass: '#66757e', win: 0, ww: 1.5, gap: 1.5, src: 'assumed', ...o });
const mod = (o = {}) => ({ wall: CO, trim: '#d6cab4', roof: '#a8a196', glass: '#5b6972', win: 1, ww: 3, gap: .5, src: 'assumed', ...o });
const dorm = (o = {}) => ({ wall: '#8d4a40', trim: '#ece4d4', roof: '#8b8580', glass: '#6d7a84', win: 0, ww: 1.9, gap: 2.2, src: 'assumed', ...o });
export const STYLES = {
  w104737254: hall('Hall Hall'), w104737176: hall('Cary Hall'), w104737307: hall('Bray Hall'), w104737183: hall('Crockett Hall'), w269410452: hall('Warren Hall'), w104737361: hall4('Nason Hall'), w104737353: hall4('Nugent Hall'), w104737351: hall4('Davison Hall'), w104737284: hall4('Sharp Hall'),
  w104737304: old({ name: 'Ricketts Building', src: 'photo', lm: 'ricketts' }),
  w104737175: old({ name: "'87 Gymnasium", src: 'photo', ww: 2.2, gap: 1.8 }),
  w104737204: old({ name: 'Troy Building', src: 'photo' }),
  w104737189: old({ name: 'Amos Eaton Hall', src: 'photo', roof: '#4c545e', ww: 2.2, gap: 2.2 }),
  w104737202: old({ name: 'Greene Building', src: 'photo', ww: 3.0, gap: 1.5, roof: '#8f8b84', flat: 1 }),
  w104737191: old({ name: 'Pittsburgh Building', src: 'photo', roof: '#5a5550', hip: 4.2, lm: 'pittsburgh' }),
  w104737407: old({ name: 'Carnegie Building', src: 'photo', roof: '#555d68', win: 4, hip: 3.9 }),
  w104737164: old({ name: 'Walker Laboratory' }), w104737177: old({ name: 'Russell Sage Laboratory' }),
  w104737314: old({ name: 'Lally Hall' }), w81798265: old({ name: 'Winslow Building', roof: SL, win: 4 }),
  w104737247: { fixed: 1, name: 'West Hall', src: 'photo', wall: '#e2d2b4', trim: '#8a4a42', roof: '#83444a', glass: '#4b5560', win: 4, ww: 1.3, gap: 1.6, mansard: 4.2, lm: 'westhall' },
  w104737317: { name: 'Voorhees Computing Center', src: 'photo', wall: PAL.granite, trim: '#d8ccb4', roof: '#6f8480', glass: '#4a5560', win: 6, ww: 1.5, gap: 2.6, lm: 'vcc' },
  w262004862: { name: 'EMPAC', src: 'photo', wall: '#a9cfcb', trim: '#8fb4b4', roof: '#b9c0c4', glass: '#8fb9bb', win: 3, ww: 2.4, gap: .1, lm: 'empac' },
  w104737293: mod({ name: 'Folsom Library', src: 'photo', wall: '#bfa987', trim: '#cbb797', ww: 3.4, gap: 1.2 }),
  w104737331: { name: 'Jonsson-Rowland Science Center', src: 'photo', wall: '#ac684e', trim: '#e2dac8', roof: '#b5aea2', glass: '#6c777e', win: 2, ww: 1.5, gap: 2.0, lm: 'jrowl' },
  w104737320: { name: 'Center for Biotechnology and Interdisciplinary Studies', src: 'photo', wall: '#9d5c4a', trim: '#e2dac8', roof: '#9aa3a8', glass: '#5d7684', win: 0, ww: 2.2, gap: 2.0, topGlass: 1, lm: 'cbis' },
  w104737275: mod({ name: 'Jonsson Engineering Center', wall: '#b9aa94' }),
  w104737315: { name: 'Low Center for Industrial Innovation', src: 'assumed', wall: '#875a4c', trim: '#b8a48c', roof: '#9b948a', glass: '#54636e', win: 1, ww: 3, gap: .6 },
  w104737313: mod({ name: 'Darrin Communications Center' }), w104737195: mod({ name: 'Materials Research Center', wall: '#a8654c' }),
  w104737399: { name: 'Cogswell Laboratory', src: 'assumed', wall: '#ad6348', trim: '#d8cdb8', roof: '#a8a196', glass: '#66757e', win: 1, ww: 2.4, gap: 1 },
  w104737294: mod({ name: 'Empire State Hall', wall: '#a8654c' }),
  w104737234: { name: 'Rensselaer Union', src: 'photo', wall: '#a05e48', trim: '#cbbda2', roof: '#a8a196', glass: '#86aaa6', win: 1, ww: 3.2, gap: .4 },
  w105212624: { name: 'Houston Field House', src: 'photo', wall: '#cdbb9c', trim: '#6d6f70', roof: '#a5a9ab', glass: '#7ba3b4', win: 5, ww: 2, gap: 1 },
  w105212634: { name: 'East Campus Athletic Village', src: 'photo', wall: '#b7ad9c', trim: '#7c7f82', roof: '#b0b2b2', glass: '#5b6972', win: 1, ww: 3, gap: .5 },
  w105212643: mod({ name: 'Chapel + Cultural Center', wall: '#a8654c', roof: '#6a6058', win: 5 }),
  w104737348: { name: 'Alumni Sports and Recreation Center', src: 'assumed', wall: '#a8654c', trim: S, roof: '#a8a196', glass: '#66757e', win: 5, ww: 2, gap: 2 },
  w104737326: { name: 'Robison Swimming Pool', src: 'assumed', wall: '#a8654c', trim: S, roof: '#a8a196', glass: '#66757e', win: 1, ww: 2, gap: 2 },
  w104737222: old({ name: 'Mueller Center', roof: '#8b8f92', win: 3, ww: 2.4, gap: .8 }), w104737391: old({ name: 'Academy Hall', roof: '#8b8580' }),
  w104737228: dorm({ name: 'Commons Dining Hall', win: 1 }), r6249058: old({ name: 'Russell Sage Dining Hall', roof: SL, win: 4, ww: 2 }),
  w104737208: old({ name: 'RPI Playhouse', roof: '#7b756e' }), w174639409: old({ name: 'Public Safety', roof: '#7b756e' }), w104737720: old({ name: 'Admissions', roof: SL }),
  w73141173: old({ name: 'Heffner Alumni House', roof: SL }), w104737190: old({ name: 'The Quad', roof: SL }), w104737264: dorm({ name: 'Barton Hall', src: 'photo', roof: '#85807b' }),
  w104737278: old({ name: 'Church VI', roof: SL }), w104737179: old({ name: 'North Hall' }), w104737295: old({ name: 'E Complex', roof: SL }),
  w79635183: dorm({ name: 'Blitman Residence Commons', wall: '#c8a987' }), w105212646: dorm({ name: 'Burdett Avenue Residence Hall', wall: '#b27355' }),
  w104737244: { name: 'J Building', src: 'assumed', wall: '#9a5a48', trim: S, roof: '#a09a90', glass: '#66757e', win: 0, ww: 2.2, gap: 1.4 },
};
const CLAP = ['#c9b48f', '#a9b7a6', '#d8cdb6', '#93a4ae', '#b98a6d', '#cfc3a4', '#a86f58', '#d9d4c6', '#8f9f86', '#c0987a'], RF = ['#6d655f', '#7a6a5e', '#5f656c', '#84705f', '#6b5d57'];
export function styleOf(b, a) {
  const s = STYLES[b.i]; if (s) return s; const h = hash(b.i), k = hash(b.i + 'k');
  if (b.k === 'dormitory') return dorm({ name: b.n, roof: '#857f79' });
  const real = houseStyle(b, a); if (real) return real;
  if (a < 420) return { name: b.n, wall: h < .3 ? ['#9c5a48', '#8d4f42', '#a8664f'][k * 3 | 0] : CLAP[k * CLAP.length | 0], trim: '#ece6d8', roof: RF[h * 97 % 1 * RF.length | 0], glass: '#6d7a84', win: 0, ww: 1, gap: 1.7, src: 'assumed', small: 1 };
  return { name: b.n, wall: ['#a5624c', '#b59a7c', '#c0b196', '#96574a', '#ab8468'][k * 5 | 0], trim: '#ddd2bd', roof: b.rc ? roofOf(b.rc) : '#a39c91', glass: '#66757e', win: h < .35 ? 1 : 0, ww: 1.6, gap: 1.7, src: 'assumed' };
}
// exteriors modelled from the walking tour (src/campus.js, src/campus-west.js)
for (const id of ['r6249058', 'w104737164', 'w104737175', 'w104737177', 'w104737189', 'w104737190', 'w104737191', 'w104737195', 'w104737202', 'w104737204', 'w104737208', 'w104737222', 'w104737228', 'w104737234', 'w104737264', 'w104737275', 'w104737293', 'w104737294', 'w104737304', 'w104737313', 'w104737314', 'w104737315', 'w104737320', 'w104737326', 'w104737331', 'w104737348', 'w104737391', 'w104737399', 'w104737407', 'w104737720', 'w174639409']) if (STYLES[id]) STYLES[id].src = 'video';
