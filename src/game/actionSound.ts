import type { PlayableLevel } from './level'
export function actionSound(level: PlayableLevel, id: string, balance: number) {
  const option = level.options[id]
  if (!option || option.from === level.startNode) return
  const delta = option.effect?.balanceDelta ?? 0
  if (delta < 0) return balance + delta < 0 ? 'failure' : 'confirm'
  if (level.nodes[option.to]?.ending) return 'cancel'
  return 'tap'
}
