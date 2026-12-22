import { describe, expect, test } from "bun:test"
import { formatTurnSummary, turnSummaryCommit } from "../../src/mini/turn-summary"

describe("mini turn summary", () => {
  test("renders model, duration, tok/s and local completion time without an agent label", () => {
    const completed = new Date(2026, 10, 5, 12, 13, 17).getTime()
    expect(formatTurnSummary({ model: "DeepSeek", duration: "3.8s", tokensPerSecond: 40, completed })).toBe(
      "DeepSeek · 3.8s · 40.0 tok/s · 2026-11-05T12:13:17",
    )
  })

  test("omits missing throughput and completion time", () => {
    expect(formatTurnSummary({ model: "DeepSeek", duration: "3.8s" })).toBe("DeepSeek · 3.8s")
  })

  test("adds interrupted before completion time", () => {
    const completed = new Date(2026, 10, 5, 12, 13, 17).getTime()
    expect(formatTurnSummary({ model: "DeepSeek", duration: "3.8s", interrupted: true, completed })).toBe(
      "DeepSeek · 3.8s · interrupted · 2026-11-05T12:13:17",
    )
  })

  test("mono separator is supported", () => {
    expect(formatTurnSummary({ model: "DeepSeek", duration: "3.8s" }, " - ")).toBe("DeepSeek - 3.8s")
  })

  test("commit summary keeps only supported fields", () => {
    const completed = new Date(2026, 10, 5, 12, 13, 17).getTime()
    const commit = turnSummaryCommit({ model: "DeepSeek", duration: "3.8s", tokensPerSecond: 40, completed })
    expect(commit.text).toBe("DeepSeek · 3.8s · 40.0 tok/s · 2026-11-05T12:13:17")
    expect(commit.summary).toEqual({
      model: "DeepSeek",
      duration: "3.8s",
      tokensPerSecond: 40,
      completed,
    })
  })
})
