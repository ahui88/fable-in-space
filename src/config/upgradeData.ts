// ─────────────────────────────────────────────────────────────────────────────
// UPGRADE DATA (issue #18) — what XP can buy.
//
// Blade use earns Strength XP, blaster use earns Skill, powers earn Will, and
// each pool buys from its own tree. Every upgrade should change how you fight,
// not just make a number bigger. Costs are in XP.
//
// `values` are the numbers behind each upgrade. The code that uses them lives in
// combat/heroFighter.ts and combat/combatWorld.ts.
// ─────────────────────────────────────────────────────────────────────────────

import type { Style } from "../combat/xp";

export type UpgradeId =
  | "longBlade" | "airCombo" | "bladeHeal" | "plunge"
  | "coolRunning" | "airDodge" | "piercing" | "perfectDodge"
  | "bigWell" | "quickWell" | "vulnerable" | "lastChance" | "delegation";

export interface Upgrade {
  id: UpgradeId;
  style: Style;
  name: string;
  description: string;
  cost: number;
  /** Must be owned first. */
  needs?: UpgradeId;
}

export const UPGRADES: Upgrade[] = [
  { id: "longBlade", style: "strength", name: "Extended Reach Program", description: "Your blade reaches 25% farther.", cost: 60 },
  { id: "airCombo", style: "strength", name: "Scheduled Layover", description: "Swing the full 3-hit combo in mid-air, and hang there while you do.", cost: 100, needs: "longBlade" },
  { id: "bladeHeal", style: "strength", name: "Asset Liquidation", description: "Finishing an enemy with the blade restores 12 health.", cost: 150, needs: "longBlade" },
  { id: "plunge", style: "strength", name: "Downward Trend", description: "Keep holding attack in mid-air to slam down, hurting everyone around you. Works once every 4 seconds.", cost: 220, needs: "airCombo" },

  { id: "coolRunning", style: "skill", name: "Discount Thermal Paste", description: "Shots build 25% less heat, with every blaster: 11 safe shots instead of 8 with your first one.", cost: 60 },
  { id: "airDodge", style: "skill", name: "Frequent Flyer", description: "Dodge once in mid-air.", cost: 100, needs: "coolRunning" },
  { id: "piercing", style: "skill", name: "Two-for-One Offer", description: "Bolts pass through the first enemy and hit the next.", cost: 150, needs: "coolRunning" },
  { id: "perfectDodge", style: "skill", name: "Just-in-Time Delivery", description: "Roll through an attack to cool the blaster and deal double blaster damage for 3 seconds.", cost: 220, needs: "airDodge" },

  { id: "bigWell", style: "will", name: "Economies of Scale", description: "Gravity Well pulls from 35% farther away, and its blast is just as much bigger.", cost: 60 },
  { id: "quickWell", style: "will", name: "Express Processing", description: "Gravity Well is ready again after 7 seconds instead of 10.", cost: 100, needs: "bigWell" },
  { id: "vulnerable", style: "will", name: "Margin Call", description: "Enemies caught in a Gravity Well take 50% more damage from everything.", cost: 150, needs: "bigWell" },
  { id: "lastChance", style: "will", name: "Golden Parachute", description: "If a hit would knock you out and Gravity Well is ready, it goes off around you instead and leaves you at 25 health.", cost: 220, needs: "quickWell" },
  { id: "delegation", style: "will", name: "Delegation", description: "A second power, with its own button. For 6 seconds, two interns made of light copy every swing and shot you make, at 40% of your damage each. Ready again after 18 seconds.", cost: 120 },
];

export const UPGRADE_VALUES = {
  longBlade: { reach: 1.25 },
  /** Falling speed while swinging in the air (1 = normal). */
  airCombo: { fall: 0.15 },
  bladeHeal: { health: 12 },
  plunge: { holdTime: 0.25, cooldown: 4, speed: 24, damage: 30, radius: 3.5, knockback: 7, recovery: 0.3, hitStop: 0.1, shake: 0.6 },
  coolRunning: { heat: 0.75 },
  perfectDodge: { damage: 2, seconds: 3 },
  bigWell: { radius: 1.35 },
  quickWell: { cooldown: 7 },
  vulnerable: { damage: 1.5 },
  lastChance: { health: 25, safeTime: 1 },
};
