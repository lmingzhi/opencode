import { expect, test } from "bun:test"
import { PassThrough } from "node:stream"
import { runScrollbackCopy, scrollbackCopyText, waitForEnter } from "../src/util/scrollback-copy"

test("formats transcript with header and Enter return hint", () => {
  const text = scrollbackCopyText({
    title: "Fix login flow",
    content: "# Fix login flow\n\n## User\n\nhello\r\n",
  })
  expect(text).toBe(
    "\n=== OpenCode transcript · Fix login flow ===\n\n# Fix login flow\n\n## User\n\nhello\n\n=== End of transcript · Press Enter to return to OpenCode ===\n",
  )
  expect(scrollbackCopyText({ content: "body" })).toContain("=== OpenCode transcript · Session ===")
})

test("suspends renderer, writes transcript, waits, then resumes", async () => {
  const calls: string[] = []
  const written: string[] = []
  await runScrollbackCopy({
    renderer: {
      suspend: async () => {
        calls.push("suspend")
      },
      resume: async () => {
        calls.push("resume")
      },
    },
    content: "transcript body",
    title: "Demo",
    stdout: {
      write(text: string) {
        calls.push("write")
        written.push(text)
        return true
      },
    },
    waitForEnter: async () => {
      calls.push("wait")
    },
  })
  expect(calls).toEqual(["suspend", "write", "wait", "resume"])
  expect(written.join("")).toContain("transcript body")
  expect(written.join("")).toContain("Press Enter to return to OpenCode")
})

test("resumes renderer when writing or waiting fails", async () => {
  for (const mode of ["write", "wait"] as const) {
    const calls: string[] = []
    await expect(
      runScrollbackCopy({
        renderer: {
          suspend: async () => {
            calls.push("suspend")
          },
          resume: async () => {
            calls.push("resume")
          },
        },
        content: "body",
        stdout: {
          write() {
            calls.push("write")
            if (mode === "write") throw new Error("write failed")
            return true
          },
        },
        waitForEnter: async () => {
          calls.push("wait")
          if (mode === "wait") throw new Error("wait failed")
        },
      }),
    ).rejects.toThrow(mode === "write" ? "write failed" : "wait failed")
    expect(calls).toContain("suspend")
    expect(calls.at(-1)).toBe("resume")
  }
})

test("waitForEnter resolves on newline or carriage return", async () => {
  const stream = new PassThrough()
  const waiting = waitForEnter(stream as NodeJS.ReadableStream)
  stream.write("ignored")
  await Promise.resolve()
  stream.write("\r")
  await waiting
})
