import { REGIONS } from '../content/map'
import { IMPROVEMENTS_BY_ID } from '../content/improvements'
import { SCHEMES_BY_ID } from '../content/schemes'
import { PRODUCERS } from '../content/producers'
import { hasImprovement } from '../engine/producer'
import {
  investCost,
  rebutCost,
  schemeCost,
  supplyBuyoutCost,
  supplyOutletCostPerOutlet,
  TEAR_UP_CONTRACT_COST,
} from '../engine/actions'
import type { Action, Faction, GameState, RegionId, ResourceKind } from '../engine/types'
import { plural } from '../content/plural'

const RESOURCE_NAME = { produce: 'Produce', marks: 'Marks', goodwill: 'Goodwill' } as const
const FACTION_NAME = { hollowell: 'Hollowell', candor: 'Candor' } as const

// A `decide` choice is a `ResourceKind` (squeeze/Kingsmarket), a `Faction` (Rift 6's faction pick) or a
// `RegionId` (Rift 6's per-piece removal target) — pick whichever name matches SPEC 4.7/9.1's `decide`.
function decisionChoiceName(choice: ResourceKind | Faction | RegionId): string {
  if (choice in RESOURCE_NAME) return RESOURCE_NAME[choice as ResourceKind]
  if (choice in FACTION_NAME) return FACTION_NAME[choice as Faction]
  return REGIONS[choice as RegionId].name
}

// A plain-English label for a fully-specified legal Action, used until the real map/card UI (SPEC 10)
// exists. `legalActions` already expands every choice (region, card, track) into its own Action, so one
// button per array entry is enough to drive a whole game.
export function actionLabel(action: Action, state: GameState): string {
  switch (action.kind) {
    case 'openStall':
      return `Open Stall in ${REGIONS[action.region].name}`
    case 'supplyOutlets':
      return `Supply: remove ${action.count} Outlet${action.count > 1 ? 's' : ''} in ${REGIONS[action.region].name}`
    case 'supplyBuyout':
      return `Supply: remove Buyout in ${REGIONS[action.region].name}`
    case 'rebut':
      return `Rebut: remove ${action.count} Doubt in ${REGIONS[action.region].name}`
    case 'invest': {
      const card = IMPROVEMENTS_BY_ID.get(action.improvementId)
      return `Invest: buy ${card?.name ?? action.improvementId} (${card ? plural(card.cost, 'Mark') : '? Marks'})`
    }
    case 'sell':
      return `Sell ${actionEffect(action, state)}`
    case 'scheme': {
      const card = SCHEMES_BY_ID.get(action.schemeId)
      const target = action.targetRegion ? ` in ${REGIONS[action.targetRegion].name}` : ''
      return `Scheme: ${card?.name ?? action.schemeId}${target}`
    }
    case 'graft': {
      const g = actionGain(action, state)!
      return `Graft: ${gainWords(g).replace(/(^|, )(\d)/g, '$1+$2')}`
    }
    case 'role': {
      const roleName = PRODUCERS[state.activeProducer].roleName
      const target = action.targetRegion ? ` on ${REGIONS[action.targetRegion].name}` : ''
      const choice = action.choice === 'trust' ? ': Public Trust +1' : action.choice === 'goodwill' ? ': +2 Goodwill' : ''
      return `Role (${roleName})${target}${choice}`
    }
    case 'decide':
      return `Choose ${decisionChoiceName(action.choice)}`
    case 'tearUpContract':
      return 'Tear Up the Contract (3 Marks)'
  }
}

// ROADMAP 9's "cost chips shown with resource tokens": the resource and amount an action actually
// spends, for a UI-layer chip to render as an icon (reusing the topbar/active-producer panel's existing
// `ProduceIcon`/`MarksIcon`/`GoodwillIcon`, no new art needed) rather than the plain-text costs
// `actionLabel` above already spells out. Calls the exact same cost functions `applyAction` (engine/
// actions.ts) uses to actually spend the resource — one source of truth, so a chip can never drift from
// what the button actually costs when tapped. `undefined` for actions with no resource cost (Graft is a
// pure gain; Role abilities are free, SPEC 6; `decide` isn't a player-initiated spend).
export function actionCost(action: Action, state: GameState): { resource: ResourceKind; amount: number } | undefined {
  const producer = state.activeProducer
  switch (action.kind) {
    case 'openStall':
      return { resource: 'produce', amount: 1 }
    case 'supplyOutlets':
      return { resource: 'produce', amount: supplyOutletCostPerOutlet(state, producer, action.region) * action.count }
    case 'supplyBuyout':
      return { resource: 'produce', amount: supplyBuyoutCost(state, producer) }
    case 'rebut':
      return { resource: 'goodwill', amount: rebutCost(state, producer, action.count) }
    case 'invest': {
      const card = IMPROVEMENTS_BY_ID.get(action.improvementId)
      return card ? { resource: 'marks', amount: investCost(state, producer, card) } : undefined
    }
    case 'sell':
      return { resource: 'produce', amount: action.count }
    case 'scheme': {
      const card = SCHEMES_BY_ID.get(action.schemeId)
      return card ? { resource: 'goodwill', amount: schemeCost(state, producer, card) } : undefined
    }
    case 'tearUpContract':
      return { resource: 'marks', amount: TEAR_UP_CONTRACT_COST }
    case 'graft':
    case 'role':
    case 'decide':
      return undefined
  }
}

// The `ACTION_TERMS` glossary entry (src/content/terms.ts) an action kind should offer a SPEC 10.5
// tooltip for, or undefined for kinds with no matching entry (role abilities are producer-specific, not
// one of the 7 spec-4.6 actions the glossary covers, and `decide`/`tearUpContract` aren't base actions).
// Shared by `actionTermFor` (a full `Action`, for in-game tooltips) and `Game.tsx`'s tutorial "?" link
// (only ever has the bare `Action['kind']` string a `TutorialStep.highlight` names), so both agree on
// which glossary entry a given action kind maps to.
export function actionTermForKind(kind: Action['kind'] | string): string | undefined {
  switch (kind) {
    case 'openStall':
      return 'Open Stall'
    case 'supplyOutlets':
    case 'supplyBuyout':
      return 'Supply'
    case 'rebut':
      return 'Rebut'
    case 'invest':
      return 'Invest'
    case 'sell':
      return 'Sell'
    case 'scheme':
      return 'Scheme'
    case 'graft':
      return 'Graft'
    default:
      return undefined
  }
}

export function actionTermFor(action: Action): string | undefined {
  return actionTermForKind(action.kind)
}

// The region an action targets, for SPEC 10.2's targeting mode (tap a glowing region on the map instead
// of picking a per-region button). Actions with no region choice (Sell, Graft, Invest, decide, an
// untargeted Scheme/Role) return undefined and stay a single ordinary button.
export function regionOf(action: Action): RegionId | undefined {
  switch (action.kind) {
    case 'openStall':
    case 'supplyOutlets':
    case 'supplyBuyout':
    case 'rebut':
      return action.region
    case 'scheme':
    case 'role':
      return action.targetRegion
    default:
      return undefined
  }
}

// A key grouping every region-variant of "the same" action together (e.g. "Open Stall" regardless of
// which region), so the UI can offer one button that then highlights the legal regions on the map.
export function actionGroupKey(action: Action): string {
  switch (action.kind) {
    case 'openStall':
      return 'openStall'
    case 'supplyOutlets':
      return `supplyOutlets:${action.count}`
    case 'supplyBuyout':
      return 'supplyBuyout'
    case 'rebut':
      return `rebut:${action.count}`
    case 'scheme':
      return `scheme:${action.schemeId}`
    case 'role':
      return 'role'
    default:
      return `${action.kind}:${JSON.stringify(action)}`
  }
}

// Plan item 103: a one-region card's face. "Supply: remove 1 Outlet in Brindle Hills" ran past the card's two
// lines at D and was cut; the face says the verb, the amount and the place in a shorter order, and the full
// sentence stays the button's accessible name.
export function actionCardLabel(action: Action): string | undefined {
  switch (action.kind) {
    case 'supplyOutlets':
      return `Supply ${action.count} Outlet${action.count > 1 ? 's' : ''}\u00a0· ${REGIONS[action.region].name}`
    case 'supplyBuyout':
      return `Supply Buyout\u00a0· ${REGIONS[action.region].name}`
    case 'rebut':
      return `Rebut ${action.count} Doubt\u00a0· ${REGIONS[action.region].name}`
    case 'openStall':
      return `Open Stall\u00a0· ${REGIONS[action.region].name}`
    default:
      return undefined
  }
}

// The label for a group button, with no region mentioned (the map highlight supplies that once tapped).
export function actionGroupLabel(action: Action, state: GameState): string {
  switch (action.kind) {
    case 'openStall':
      return 'Open Stall'
    case 'supplyOutlets':
      return `Supply: remove ${action.count} Outlet${action.count > 1 ? 's' : ''}`
    case 'supplyBuyout':
      return 'Supply: remove Buyout'
    case 'rebut':
      return `Rebut: remove ${action.count} Doubt`
    case 'scheme': {
      const card = SCHEMES_BY_ID.get(action.schemeId)
      return `Scheme: ${card?.name ?? action.schemeId}`
    }
    case 'role':
      return `Role (${PRODUCERS[state.activeProducer].roleName})`
    default:
      return actionLabel(action, state)
  }
}

// Plan item 83: the group keys that fold into one family card (Supply's removals, Rebut's counts).
export function actionFamily(key: string): 'supply' | 'rebut' | undefined {
  if (key.startsWith('supplyOutlets:') || key === 'supplyBuyout') return 'supply'
  if (key.startsWith('rebut:')) return 'rebut'
  return undefined
}

export function familyOptionLabel(key: string): string {
  if (key === 'supplyBuyout') return 'Buyout'
  if (key === 'supplyOutlets:1') return '1 Outlet'
  if (key === 'supplyOutlets:2') return '2 Outlets'
  return `${key.split(':')[1]} Doubt`
}

/**
 * Plan item 936: the card Cath names when she tips a move, as its face reads (she said 'I'd play the leaf', naming an
 * icon): 'Supply in Brindle Hills', 'Open Stall in Oakvale', 'Roadside Stand', 'Sell', 'Graft', a scheme's name, or
 * the role's ability ('Injunction').
 */
export function cathPickName(action: Action, state: GameState): string {
  const where = 'region' in action && action.region ? ` in ${REGIONS[action.region].name}` : ''
  switch (action.kind) {
    case 'openStall':
      return `Open Stall${where}`
    case 'supplyOutlets':
    case 'supplyBuyout':
      return `Supply${where}`
    case 'rebut':
      return `Rebut${where}`
    case 'invest':
      return IMPROVEMENTS_BY_ID.get(action.improvementId)?.name ?? 'Invest'
    case 'scheme':
      return SCHEMES_BY_ID.get(action.schemeId)?.name ?? 'the scheme'
    case 'sell':
      return 'Sell'
    case 'graft':
      return 'Graft'
    case 'role': {
      const ability = PRODUCERS[state.activeProducer].roleName.split(', ').pop()!
      return action.targetRegion ? `${ability} on ${REGIONS[action.targetRegion].name}` : ability
    }
    case 'decide':
      return decisionChoiceName(action.choice)
    case 'tearUpContract':
      return 'Tear Up the Contract'
  }
}

/**
 * Plan item 936: what Sell and Graft actually give the active producer, with the Improvements that raise them (Wagon
 * Wheel Press, Polytunnel; Compost Exchange, Seed Library), the same bonuses `applyAction` pays (engine/actions.ts).
 * The cards' gain chips and effect lines read this, so a card never promises less than the play gives.
 */
export function actionGain(action: Action, state: GameState): { produce: number; marks: number; goodwill: number } | undefined {
  const p = state.activeProducer
  if (action.kind === 'sell')
    return { produce: 0, marks: action.count + (hasImprovement(state, p, 'wagon-wheel-press') ? 1 : 0), goodwill: hasImprovement(state, p, 'polytunnel') ? 1 : 0 }
  if (action.kind === 'graft')
    return { produce: 1 + (hasImprovement(state, p, 'compost-exchange') ? 1 : 0), marks: 1 + (hasImprovement(state, p, 'seed-library') ? 1 : 0), goodwill: 0 }
  return undefined
}

function gainWords(g: { produce: number; marks: number; goodwill: number }): string {
  const parts: string[] = []
  if (g.produce) parts.push(`${g.produce} Produce`)
  if (g.marks) parts.push(plural(g.marks, 'Mark'))
  if (g.goodwill) parts.push(`${g.goodwill} Goodwill`)
  return parts.join(', ')
}

/** Plan item 936: a card's effect in words, one short line on its face ('Earn 1 Produce, 1 Mark'). */
export function actionEffect(action: Action, state: GameState): string | undefined {
  const g = actionGain(action, state)
  if (!g) return undefined
  if (action.kind === 'sell') return `${action.count} Produce for ${gainWords(g)}`
  return `Earn ${gainWords(g)}`
}

/**
 * Plan item 936: the effect line of a desktop hand card that still needs its region (it was the instruction 'Pick a
 * region'): Open Stall's '+1 Stall, you pick', a Role's ability in words (from `roleAbility`; `single`, 'Expand
 * skips it', is for a card that names its one region elsewhere: the hand keeps 'in Brindle Hills' there for now).
 * 20 characters or fewer, so it keeps one line on a 135 px card at 13 px. Undefined for any other card.
 */
export function pickGist(action: Action, state: GameState, single: boolean): string | undefined {
  if (action.kind === 'openStall') return single ? undefined : '+1 Stall, you pick'
  if (action.kind !== 'role') return undefined
  const ability = PRODUCERS[state.activeProducer].roleAbility
  if (/Expand skips it/.test(ability)) return single ? 'Expand skips it' : 'Expand skips 1 pick'
  if (/^Open a Stall for free/.test(ability)) return single ? 'A free Stall' : 'Free Stall, you pick'
  if (/^Remove 1 Doubt .* at no cost/.test(ability)) return single ? '−1 Doubt, free' : '−1 Doubt, you pick'
  return undefined
}

/**
 * Plan item 936: an Improvement's ability as one short line for its card's face ('+1 Mark production', 'Rebut 1
 * Goodwill less'), built from its rules text (`text`, itself checked against `onBuy` in tests/rules-text.test.ts), so
 * the face can never say something the rules don't. Undefined when no phrasing fits; tests/action-effect.test.ts
 * requires one for every card, 22 characters or fewer.
 */
export function improvementGist(text: string): string | undefined {
  const parts: string[] = []
  const production: string[] = []
  for (const raw of text.split(/(?<=\.)\s+/)) {
    const s = raw.replace(/\.$/, '')
    let m: RegExpExecArray | null
    if ((m = /^\+(\d) (\w+) production for every 2 (\w+) tags you have, including this one$/.exec(s))) {
      parts.push(`+${m[1]} ${m[2]} per 2 ${m[3]}`)
    } else if ((m = /^\+(\d) (\w+) production(?: and \+(\d) (\w+) production)?$/.exec(s))) {
      production.push(`+${m[1]} ${m[2]}`)
      if (m[3]) production.push(`+${m[3]} ${m[4]}`)
    } else if ((m = /^Immediately gain (\d) (\w+)(?: and (\d) (\w+))?$/.exec(s))) {
      parts.push(`${m[1]} ${m[2]}${m[3] ? `, ${m[3]} ${m[4]}` : ''} now`)
    } else if ((m = /^Rift \+(\d)$/.exec(s))) {
      parts.push(`Rift +${m[1]}`)
    } else if ((m = /^Supply in (\w+) regions costs 1 less Produce per Outlet \(minimum 1\)$/.exec(s))) {
      parts.push(`${m[1]} Supply −1`)
    } else if ((m = /^(Rebut|Schemes) costs? 1 less Goodwill \(minimum 1\)$/.exec(s))) {
      parts.push(`${m[1] === 'Rebut' ? 'Rebuts' : m[1]} cost 1 less`)
    } else if (/^Supply Buyouts cost 1 less Produce \(minimum 2\)$/.test(s)) {
      parts.push('Buyouts cost 1 less')
    } else if (/^Improvements cost 1 Mark less \(minimum 1\)$/.test(s)) {
      parts.push('Invest costs 1 less')
    } else if ((m = /^Whenever you (Sell|Graft), gain 1 extra (\w+)$/.exec(s))) {
      parts.push(`${m[1]}s +1 ${m[2]}`)
    } else if (/^When you Rebut, you may remove 1 extra Doubt for free$/.test(s)) {
      parts.push('Rebut +1 Doubt')
    } else if ((m = /^At Harvest, also gain 1 (\w+) if you have a Stall in (\w+)[\w ]*$/.exec(s))) {
      parts.push(`${m[2]} bonus`)
    } else return undefined
  }
  if (production.length === 1 && parts.length === 0) return `${production[0]} production`
  const line = [production.join(' '), ...parts].filter(Boolean).join(', ')
  return line || undefined
}

/**
 * Plan item 936: a Scheme's effect as one short line for its card's face ('Remove 2 Outlets', 'Rift +2'), built from its
 * rules text as `improvementGist` is; undefined when no phrasing fits (tests/action-effect.test.ts needs one for every
 * scheme).
 */
export function schemeGist(text: string): string | undefined {
  const parts: string[] = []
  for (const raw of text.split(/(?<=\.)\s+/)) {
    const s = raw.replace(/\.$/, '')
    let m: RegExpExecArray | null
    if (s === '(Irreversible.)' || s === '(Irreversible)') continue
    if ((m = /^Remove (\d) (\w+)(?: and (\d) (\w+))? from (?:a|any) region with (?:your )?a? ?Stall(?: \(whichever it has\))?$/.exec(s))) {
      parts.push(`Remove ${m[1]} ${m[2]}${m[3] ? `, ${m[3]} ${m[4]}` : ''}`)
    } else if ((m = /^Remove (\d) (\w+) anywhere$/.exec(s))) {
      parts.push(`remove ${m[1]} ${m[2]}`)
    } else if ((m = /^Rift \+(\d)$/.exec(s))) {
      parts.push(`Rift +${m[1]}`)
    } else if ((m = /^Gain (\d) (\w+)(?: and (\d) (\w+))?$/.exec(s))) {
      parts.push(`Gain ${m[1]} ${m[2]}${m[3] ? `, ${m[3]} ${m[4]}` : ''}`)
    } else if (/production/.test(s)) {
      const g = improvementGist(`${s}.`)
      if (!g) return undefined
      parts.push(g)
    } else if ((m = /^Look at the top (two )?(Pressure|Agenda) cards?$/.exec(s))) {
      parts.push(`Peek at ${m[1] ? '2 ' : ''}${m[2]}`)
    } else if (/^You may put it at the bottom of its stage$/.test(s) && parts.length) {
      parts[parts.length - 1] = parts[parts.length - 1]!.replace(/^Peek at (\w+)$/, 'Peek, may bury $1')
    } else if ((m = /^Choose a region(?: with your Stall)?$/.exec(s))) {
      continue
    } else if ((m = /^(Squeeze|Expand) skips it this round$/.exec(s))) {
      parts.push(`${m[1]} skips a region`)
    } else if (/^Open a Stall for free in any region bordering a liberated region$/.test(s)) {
      parts.push('Free Stall by a free region')
    } else if (/^If it has no Doubt, Public Trust \+2; otherwise remove all Doubt there$/.test(s)) {
      parts.push('Trust +2, or clear Doubt')
    } else if (/^Swap the top two cards of the Agenda deck$/.test(s)) {
      parts.push('Swap 2 Agenda cards')
    } else return undefined
  }
  return parts.join(', ') || undefined
}
