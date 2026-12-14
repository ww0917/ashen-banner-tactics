// Ashen Banner — static data: the map, the terrain rules and both war-bands.
// Everything the rules and the renderer agree on lives here, so a balance
// tweak is a one-file edit and the screenshots always match the game.

export const COLS = 12;
export const ROWS = 9;
export const TILE = 64;
export const BOARD_X = 24;
export const BOARD_Y = 118;
export const PANEL_X = 816;
export const WIDTH = 1280;
export const HEIGHT = 800;

// The Vale of Cinders. A river cuts the vale in two; the only crossings are
// the two stone bridges, and the Ashen Warden holds the fort beyond them.
//   . plain   F forest   H hill   ~ river   B bridge   R road   + fort
export const MAP = [
  '.FF....~~.FF',
  '.F...F.~~.H.',
  '...HH..B....',
  '.RR.HH.~~.F.',
  '.R+..FF~~..+',
  '.RR....B.F..',
  '...FF..~~...',
  '.F...H.~~.F.',
  '..FF...~~.H.',
];

// move: movement points to enter. def: damage soaked. avoid: hit-chance cut.
// heal: hit points restored at the start of the owner's phase.
export const TERRAIN = {
  '.': { name: 'Plain',  move: 1,        def: 0, avoid: 0,  heal: 0 },
  R:   { name: 'Road',   move: 1,        def: 0, avoid: 0,  heal: 0 },
  B:   { name: 'Bridge', move: 1,        def: 0, avoid: 0,  heal: 0 },
  F:   { name: 'Forest', move: 2,        def: 2, avoid: 20, heal: 0 },
  H:   { name: 'Hill',   move: 2,        def: 1, avoid: 10, heal: 0 },
  '+': { name: 'Fort',   move: 1,        def: 3, avoid: 15, heal: 4 },
  '~': { name: 'River',  move: Infinity, def: 0, avoid: 0,  heal: 0 },
};

// range is [min, max] in Manhattan tiles. spd orders the turn-order ribbon.
export const CLASSES = {
  knight: { label: 'Knight', hp: 32, atk: 11, def: 5, move: 4, range: [1, 1], spd: 5,
            skill: 'Aegis: counters at full strength' },
  lancer: { label: 'Lancer', hp: 26, atk: 10, def: 4, move: 6, range: [1, 1], spd: 9,
            skill: 'Charge: +3 damage after moving 3+ tiles' },
  archer: { label: 'Archer', hp: 23, atk: 10, def: 2, move: 4, range: [2, 3], spd: 8,
            skill: 'High ground: +1 range from a hill' },
  mage:   { label: 'Mage',   hp: 21, atk: 12, def: 1, move: 4, range: [1, 2], spd: 6,
            skill: 'Emberburst: splash damage around the target' },
  cleric: { label: 'Cleric', hp: 22, atk: 7,  def: 3, move: 4, range: [1, 1], spd: 7,
            skill: 'Mend: heal an ally for 12 (range 1-2)' },
  brute:  { label: 'Brute',  hp: 30, atk: 11, def: 3, move: 4, range: [1, 1], spd: 4,
            skill: 'Crushing blows' },
  warden: { label: 'Warden', hp: 36, atk: 12, def: 5, move: 3, range: [1, 1], spd: 3,
            skill: 'Holds the fort: heals every round' },
};

// Mara's banner (the player) marches from the west fort; the Ashen host
// holds the east bank. Mara falling loses the battle at once.
export const ROSTER = [
  { id: 'mara',  name: 'Mara',  cls: 'knight', side: 'player', x: 2,  y: 4, leader: true },
  { id: 'fenn',  name: 'Fenn',  cls: 'lancer', side: 'player', x: 2,  y: 2 },
  { id: 'sylvi', name: 'Sylvi', cls: 'archer', side: 'player', x: 1,  y: 3 },
  { id: 'orin',  name: 'Orin',  cls: 'mage',   side: 'player', x: 1,  y: 5 },
  { id: 'bea',   name: 'Bea',   cls: 'cleric', side: 'player', x: 0,  y: 4 },
  { id: 'ghor',  name: 'Ghor',  cls: 'brute',  side: 'enemy',  x: 9,  y: 4 },
  { id: 'vex',   name: 'Vex',   cls: 'archer', side: 'enemy',  x: 10, y: 3 },
  { id: 'mire',  name: 'Mire',  cls: 'mage',   side: 'enemy',  x: 10, y: 5 },
  { id: 'karg',  name: 'Karg',  cls: 'knight', side: 'enemy',  x: 9,  y: 2 },
  { id: 'sable', name: 'Sable', cls: 'lancer', side: 'enemy',  x: 9,  y: 6 },
  { id: 'ruun',  name: 'Ruun',  cls: 'archer', side: 'enemy',  x: 11, y: 6 },
  { id: 'ashen', name: 'Ashen Warden', cls: 'warden', side: 'enemy', x: 11, y: 4, leader: true },
];

export const OBJECTIVE = 'Defeat the Ashen host — Mara must survive.';
export const HEAL_AMOUNT = 12;
