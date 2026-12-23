import type { CliRenderer } from "@opentui/core"

export type ScrollbackCopyRenderer = Pick<CliRenderer, "suspend" | "resume">

export type ScrollbackCopyOutput = {
  write(text: string): unknown
}

export type RunScrollbackCopyInput = {
  renderer: ScrollbackCopyRenderer
  content: string
  title?: string
  stdout?: ScrollbackCopyOutput
  waitForEnter?: () => Promise<void>
}

export function scrollbackCopyText(input: { content: string; title?: string }) {
  const title = input.title?.trim() || "Session"
  const body = input.content.replace(/\r\n/g, "\n").trimEnd()
  return `\n=== OpenCode transcript · ${title} ===\n\n${body}\n\n=== End of transcript · Press Enter to return to OpenCode ===\n`
}

export function waitForEnter(input: NodeJS.ReadableStream = process.stdin): Promise<void> {
  return new Promise((resolve) => {
    let done = false
    const cleanup = () => {
      input.off("data", onData)
      input.pause?.()
    }
    const onData = (chunk: Buffer | string) => {
      const text = typeof chunk === "string" ? chunk : chunk.toString("utf8")
      if (done || (!text.includes("\n") && !text.includes("\r"))) return
      done = true
      cleanup()
      resolve()
    }
    input.on("data", onData)
    input.resume?.()
  })
}

export async function runScrollbackCopy(input: RunScrollbackCopyInput) {
  const stdout = input.stdout ?? process.stdout
  const wait = input.waitForEnter ?? waitForEnter
  await input.renderer.suspend()
  try {
    stdout.write(scrollbackCopyText(input))
    await wait()
  } finally {
    await input.renderer.resume()
  }
}

export type ScrollbackToast = {
  show(input: { message: string; variant: "info" | "success" | "warning" | "error" }): void
}

export type ScrollbackDialog = {
  clear(): void
}

export type OpenSessionScrollbackInput<T extends { info: { title?: string } }> = {
  sessionData?: { id: string; title?: string }
  exportSession: (sessionID: string) => Promise<T>
  formatTranscript: (transcript: T) => string
  renderer: ScrollbackCopyRenderer
  toast: ScrollbackToast
  dialog: ScrollbackDialog
  stdout?: ScrollbackCopyOutput
  waitForEnter?: () => Promise<void>
}

export async function openSessionScrollback<T extends { info: { title?: string } }>(
  input: OpenSessionScrollbackInput<T>,
): Promise<boolean> {
  try {
    const sessionData = input.sessionData
    if (!sessionData) return false
    const transcript = await input.exportSession(sessionData.id)
    const content = input.formatTranscript(transcript)
    input.dialog.clear()
    await runScrollbackCopy({
      renderer: input.renderer,
      content,
      title: transcript.info.title ?? sessionData.title ?? sessionData.id,
      stdout: input.stdout,
      waitForEnter: input.waitForEnter,
    })
    input.toast.show({ message: "Returned from terminal scrollback", variant: "info" })
    return true
  } catch {
    input.toast.show({ message: "Failed to open transcript in terminal scrollback", variant: "error" })
    return false
  } finally {
    input.dialog.clear()
  }
}
