import { expect, test } from "bun:test"
import { openSessionScrollback } from "../src/util/scrollback-copy"

type Transcript = {
  info: { id: string; title?: string }
  messages: string[]
}

function fixture(overrides: Partial<Parameters<typeof openSessionScrollback<Transcript>>[0]> = {}) {
  const calls: string[] = []
  const toasts: Array<{ message: string; variant: string }> = []
  const output: string[] = []
  const input: Parameters<typeof openSessionScrollback<Transcript>>[0] = {
    sessionData: { id: "ses_test", title: "Session title" },
    exportSession: async (sessionID) => {
      calls.push(`export:${sessionID}`)
      return { info: { id: sessionID, title: "Transcript title" }, messages: ["hello"] }
    },
    formatTranscript: (transcript) => {
      calls.push("format")
      return `## User\n\n${transcript.messages.join(",")}`
    },
    renderer: {
      suspend: async () => {
        calls.push("suspend")
      },
      resume: async () => {
        calls.push("resume")
      },
    },
    toast: {
      show: (value) => {
        toasts.push(value)
        calls.push(`toast:${value.variant}`)
      },
    },
    dialog: {
      clear: () => {
        calls.push("dialog.clear")
      },
    },
    stdout: {
      write: (text) => {
        calls.push("write")
        output.push(text)
        return true
      },
    },
    waitForEnter: async () => {
      calls.push("wait")
    },
    ...overrides,
  }
  return { input, calls, toasts, output }
}

test("opens session scrollback through existing export and resumes after Enter", async () => {
  const { input, calls, toasts, output } = fixture()
  await expect(openSessionScrollback(input)).resolves.toBe(true)
  expect(calls).toEqual([
    "export:ses_test",
    "format",
    "dialog.clear",
    "suspend",
    "write",
    "wait",
    "resume",
    "toast:info",
    "dialog.clear",
  ])
  expect(toasts).toEqual([{ message: "Returned from terminal scrollback", variant: "info" }])
  expect(output.join("")).toContain("OpenCode transcript · Transcript title")
  expect(output.join("")).toContain("## User\n\nhello")
  expect(output.join("")).toContain("Press Enter to return to OpenCode")
})

test("does nothing without a session", async () => {
  const { input, calls, toasts } = fixture({ sessionData: undefined })
  await expect(openSessionScrollback(input)).resolves.toBe(false)
  expect(calls).toEqual(["dialog.clear"])
  expect(toasts).toEqual([])
})

test("reports export failure without suspending the renderer", async () => {
  const { input, calls, toasts } = fixture({
    exportSession: async () => {
      throw new Error("export failed")
    },
  })
  await expect(openSessionScrollback(input)).resolves.toBe(false)
  expect(calls).toEqual(["toast:error", "dialog.clear"])
  expect(toasts).toEqual([{ message: "Failed to open transcript in terminal scrollback", variant: "error" }])
})

test("reports wait failure and still resumes the renderer", async () => {
  const { input, calls, toasts } = fixture({
    waitForEnter: async () => {
      throw new Error("wait failed")
    },
  })
  await expect(openSessionScrollback(input)).resolves.toBe(false)
  expect(calls).toContain("suspend")
  expect(calls).toContain("resume")
  expect(toasts.at(-1)).toEqual({
    message: "Failed to open transcript in terminal scrollback",
    variant: "error",
  })
})
