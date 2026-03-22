export type CostumeId =
  | 'default'
  | 'c_00' | 'c_01' | 'c_02' | 'c_03' | 'c_04' | 'c_05' | 'c_06'
  | 'c_10' | 'c_11' | 'c_12' | 'c_13' | 'c_14' | 'c_15'
  | 'c_20' | 'c_21' | 'c_22' | 'c_23' | 'c_24' | 'c_25'
  | 'c_30' | 'c_31' | 'c_32' | 'c_33' | 'c_34';

export interface CostumeDef {
  id: CostumeId;
  name: string;
  col: number;
  row: number;
}

export const SPRITE_COLS = 15;
export const SPRITE_ROWS = 4;
export const SPRITE_W = Math.floor(633 / SPRITE_COLS);
export const SPRITE_H = Math.floor(313 / SPRITE_ROWS);
export const SHEET_W = 633;
export const SHEET_H = 313;

export const COSTUMES: CostumeDef[] = [
  { id: 'default',  name: 'Knight',       col: -1, row: -1 },
  { id: 'c_00',     name: 'Dark Warrior',  col: 0,  row: 0  },
  { id: 'c_01',     name: 'Shadow Mage',   col: 1,  row: 0  },
  { id: 'c_02',     name: 'Blue Knight',   col: 2,  row: 0  },
  { id: 'c_03',     name: 'Scout',         col: 3,  row: 0  },
  { id: 'c_04',     name: 'Wanderer',      col: 4,  row: 0  },
  { id: 'c_05',     name: 'Teal Guard',    col: 5,  row: 0  },
  { id: 'c_06',     name: 'Gold Paladin',  col: 6,  row: 0  },
  { id: 'c_10',     name: 'Arcane Rogue',  col: 0,  row: 1  },
  { id: 'c_11',     name: 'Red Assassin',  col: 1,  row: 1  },
  { id: 'c_12',     name: 'Penguin',       col: 2,  row: 1  },
  { id: 'c_13',     name: 'Iron Guard',    col: 3,  row: 1  },
  { id: 'c_14',     name: 'Void Walker',   col: 4,  row: 1  },
  { id: 'c_15',     name: 'Crimson',       col: 5,  row: 1  },
  { id: 'c_20',     name: 'Violet Mage',   col: 0,  row: 2  },
  { id: 'c_21',     name: 'White Mage',    col: 1,  row: 2  },
  { id: 'c_22',     name: 'Penguin II',    col: 2,  row: 2  },
  { id: 'c_23',     name: 'Dark Knight',   col: 3,  row: 2  },
  { id: 'c_24',     name: 'Silver Guard',  col: 4,  row: 2  },
  { id: 'c_25',     name: 'Rose Mage',     col: 5,  row: 2  },
  { id: 'c_30',     name: 'Bronze Tank',   col: 0,  row: 3  },
  { id: 'c_31',     name: 'Forest Knight', col: 1,  row: 3  },
  { id: 'c_32',     name: 'Night Blade',   col: 2,  row: 3  },
  { id: 'c_33',     name: 'Jade Warrior',  col: 3,  row: 3  },
  { id: 'c_34',     name: 'Sun Paladin',   col: 4,  row: 3  },
];

export const DEFAULT_COSTUME_ID: CostumeId = 'default';
