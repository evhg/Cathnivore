// Plan item 113: what Cath says about each chapter on the Campaign screen, in her voice (VISION.md's character
// bible: warm, wry, practical). Her expression goes with the line. Shown in her speech bubble beside her for
// the chapter picked, hovered or focused, and for the next chapter by default.
import type { CathExpression } from '../../shared/cath/cath'

export interface CampaignLine {
  line: string
  expression: CathExpression
}

export const CAMPAIGN_LINES: Record<string, CampaignLine> = {
  'fresh-meat': { line: 'Two regions and one stall. We start where the bunting is already up.', expression: 'smirk' },
  'word-of-mouth': { line: 'Keep Public Trust above nothing. People talk, so give them something kind to say.', expression: 'wink' },
  'growing-season': { line: 'Three regions of four. Plant early, sell late and mind the weather.', expression: 'determined' },
  'the-plan': { line: 'Hollowell has a plan. So do we, and ours comes with a friend.', expression: 'smirk' },
  'friends-in-low-places': { line: 'Seven rounds, three regions. Leave the capital to the suits for now.', expression: 'determined' },
  kingsmarket: { line: 'Five regions and the Kingsmarket. This is the one they will write about.', expression: 'delighted' },
}

/**
 * Plan item 967: on a phone's deck a sealed chapter's postcard is an envelope's back, and Cath has written one line on
 * it under the co-op's seal: a teaser for what's inside, never its goal (the card already says that).
 */
export const SEALED_TEASERS: Record<string, string> = {
  'word-of-mouth': 'Gossip runs faster than any cart. Make sure it runs our way.',
  'growing-season': 'Bring your wellies. The weather has opinions.',
  'the-plan': 'Pell has a clipboard. I have a friend. Guess who wins.',
  'friends-in-low-places': 'The suits drink in the capital. We drink at the docks.',
  kingsmarket: 'The big one. No peeking, love.',
}

/**
 * Plan item 1007: what she says the moment a chapter is won for the first time, while the map frees its regions and
 * she walks on to the next stop (then she turns to the next chapter's line).
 */
export const WIN_LINES: Record<string, string> = {
  'fresh-meat': 'Bunting up, love. Two regions back, and Saltmarsh is already gossiping about us.',
  'word-of-mouth': 'They are talking, and they are being kind. Pack a jumper, we are off to Oakvale.',
  'growing-season': 'Oakvale is ours, and the weather behaved. Mostly. Rivermead next.',
  'the-plan': 'His clipboard, our friend. Told you. On to the docks.',
  'friends-in-low-places': 'The docks are singing. One stop left, and it is the big one.',
  kingsmarket: 'The Kingsmarket is ours. Every stall in Marrow. Somebody find me a kettle.',
}

/** Her line once every chapter is done. */
export const CAMPAIGN_DONE_LINE: CampaignLine = { line: 'Every stall in Marrow is ours. Play any of it again. I will put the kettle on.', expression: 'delighted' }

export function campaignLine(chapterId: string | undefined, allDone: boolean): CampaignLine {
  if (chapterId && CAMPAIGN_LINES[chapterId]) return CAMPAIGN_LINES[chapterId]!
  return allDone ? CAMPAIGN_DONE_LINE : CAMPAIGN_LINES['fresh-meat']!
}

/**
 * Plan item 669: her face follows the chapter's state as well as its line: proud of a chapter won, a conspiratorial
 * wink at one not open yet, and the line's own face for the next one to play.
 */
export function campaignFace(state: 'done' | 'current' | 'locked' | undefined, line: CampaignLine): CathExpression {
  if (state === 'done') return 'delighted'
  if (state === 'locked') return 'wink'
  return line.expression
}
