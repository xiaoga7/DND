// Dice rolling logic

export interface DiceResult {
  individualRolls: number[];
  total: number;
}

export interface ParsedNotation {
  count: number;
  sides: number;
  modifier: number;
  advantage: 'none' | 'adv' | 'dis';
}

/**
 * Parse dice notation like "1d20+5", "2d6", "1d20+3 adv", "1d20-2 dis"
 */
export function parseDiceNotation(notation: string): ParsedNotation {
  const trimmed = notation.trim().toLowerCase();
  
  // Extract advantage/disadvantage
  let advantage: 'none' | 'adv' | 'dis' = 'none';
  let notationWithoutAdv = trimmed;
  
  if (trimmed.includes(' adv')) {
    advantage = 'adv';
    notationWithoutAdv = trimmed.replace(/\s+adv\s*$/, '');
  } else if (trimmed.includes(' dis')) {
    advantage = 'dis';
    notationWithoutAdv = trimmed.replace(/\s+dis\s*$/, '');
  }
  
  // Parse XdY+Z or XdY-Z
  const match = notationWithoutAdv.match(/^(\d+)d(\d+)([+-]\d+)?$/);
  if (!match) {
    throw new Error(`Invalid dice notation: ${notation}`);
  }
  
  const count = parseInt(match[1], 10);
  const sides = parseInt(match[2], 10);
  const modifier = match[3] ? parseInt(match[3], 10) : 0;
  
  if (count < 1 || count > 100) {
    throw new Error('Dice count must be between 1 and 100');
  }
  
  if (sides < 2 || sides > 1000) {
    throw new Error('Dice sides must be between 2 and 1000');
  }
  
  return { count, sides, modifier, advantage };
}

/**
 * Roll a single die
 */
function rollDie(sides: number): number {
  return Math.floor(Math.random() * sides) + 1;
}

/**
 * Roll dice based on parsed notation
 */
export function rollDice(parsed: ParsedNotation): DiceResult {
  const { count, sides, modifier, advantage } = parsed;
  
  let individualRolls: number[];
  
  if (advantage === 'adv' || advantage === 'dis') {
    // For advantage/disadvantage, roll twice and take higher/lower
    if (count !== 1) {
      throw new Error('Advantage/disadvantage only works with single die (e.g., 1d20)');
    }
    
    const roll1 = rollDie(sides);
    const roll2 = rollDie(sides);
    
    if (advantage === 'adv') {
      individualRolls = [Math.max(roll1, roll2)];
    } else {
      individualRolls = [Math.min(roll1, roll2)];
    }
  } else {
    // Normal roll
    individualRolls = Array.from({ length: count }, () => rollDie(sides));
  }
  
  const total = individualRolls.reduce((sum, roll) => sum + roll, 0) + modifier;
  
  return {
    individualRolls,
    total,
  };
}

/**
 * Roll dice from notation string
 */
export function rollDiceFromNotation(notation: string): DiceResult {
  const parsed = parseDiceNotation(notation);
  return rollDice(parsed);
}

