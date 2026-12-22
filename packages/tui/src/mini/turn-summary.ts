import { Locale } from "../util/locale"
import type { StreamCommit, TurnSummary } from "./types"

export function formatTurnSummary(input: TurnSummary, separator = " · ") {
  const parts = [input.model, input.duration]
  if (input.tokensPerSecond !== undefined && Number.isFinite(input.tokensPerSecond) && input.tokensPerSecond > 0) {
    parts.push(`${input.tokensPerSecond.toFixed(1)} tok/s`)
  }
  if (input.interrupted) parts.push("interrupted")
  if (input.completed !== undefined) parts.push(Locale.localTimestamp(input.completed))
  return parts.filter((part) => part.length > 0).join(separator)
}

export function turnSummaryCommit(input: TurnSummary & { messageID?: string }): StreamCommit {
  const summary: TurnSummary = {
    model: input.model,
    duration: input.duration,
    ...(input.tokensPerSecond !== undefined ? { tokensPerSecond: input.tokensPerSecond } : {}),
    ...(input.completed !== undefined ? { completed: input.completed } : {}),
    ...(input.interrupted ? { interrupted: true } : {}),
  }
  return {
    kind: "system",
    text: formatTurnSummary(summary),
    phase: "final",
    source: "system",
    summary,
    messageID: input.messageID,
  }
}
