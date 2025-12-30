// D&D 5e 基礎選項數據

export const abilities = [
  { key: 'str', name: 'Strength', abbr: 'STR' },
  { key: 'dex', name: 'Dexterity', abbr: 'DEX' },
  { key: 'con', name: 'Constitution', abbr: 'CON' },
  { key: 'int', name: 'Intelligence', abbr: 'INT' },
  { key: 'wis', name: 'Wisdom', abbr: 'WIS' },
  { key: 'cha', name: 'Charisma', abbr: 'CHA' },
] as const;

export const skills = [
  { key: 'acrobatics', name: 'Acrobatics', ability: 'dex' },
  { key: 'animalHandling', name: 'Animal Handling', ability: 'wis' },
  { key: 'arcana', name: 'Arcana', ability: 'int' },
  { key: 'athletics', name: 'Athletics', ability: 'str' },
  { key: 'deception', name: 'Deception', ability: 'cha' },
  { key: 'history', name: 'History', ability: 'int' },
  { key: 'insight', name: 'Insight', ability: 'wis' },
  { key: 'intimidation', name: 'Intimidation', ability: 'cha' },
  { key: 'investigation', name: 'Investigation', ability: 'int' },
  { key: 'medicine', name: 'Medicine', ability: 'wis' },
  { key: 'nature', name: 'Nature', ability: 'int' },
  { key: 'perception', name: 'Perception', ability: 'wis' },
  { key: 'performance', name: 'Performance', ability: 'cha' },
  { key: 'persuasion', name: 'Persuasion', ability: 'cha' },
  { key: 'religion', name: 'Religion', ability: 'int' },
  { key: 'sleightOfHand', name: 'Sleight of Hand', ability: 'dex' },
  { key: 'stealth', name: 'Stealth', ability: 'dex' },
  { key: 'survival', name: 'Survival', ability: 'wis' },
] as const;

export const classes = [
  { key: 'fighter', name: '戰士' },
  { key: 'rogue', name: '盜賊' },
  { key: 'wizard', name: '法師' },
  { key: 'cleric', name: '牧師' },
  { key: 'ranger', name: '遊俠' },
  { key: 'paladin', name: '聖騎士' },
  { key: 'barbarian', name: '野蠻人' },
  { key: 'bard', name: '吟遊詩人' },
  { key: 'druid', name: '德魯伊' },
  { key: 'monk', name: '武僧' },
  { key: 'sorcerer', name: '術士' },
  { key: 'warlock', name: '邪術師' },
] as const;

export const races = [
  { key: 'human', name: '人類' },
  { key: 'elf', name: '精靈' },
  { key: 'dwarf', name: '矮人' },
  { key: 'halfling', name: '半身人' },
  { key: 'dragonborn', name: '龍裔' },
  { key: 'gnome', name: '侏儒' },
  { key: 'halfElf', name: '半精靈' },
  { key: 'halfOrc', name: '半獸人' },
  { key: 'tiefling', name: '提夫林' },
] as const;

// 熟練加值對照表（根據等級）
export const proficiencyBonusByLevel: Record<number, number> = {
  1: 2, 2: 2, 3: 2, 4: 2,
  5: 3, 6: 3, 7: 3, 8: 3,
  9: 4, 10: 4, 11: 4, 12: 4,
  13: 5, 14: 5, 15: 5, 16: 5,
  17: 6, 18: 6, 19: 6, 20: 6,
};

export function getProficiencyBonus(level: number): number {
  return proficiencyBonusByLevel[level] || 2;
}

