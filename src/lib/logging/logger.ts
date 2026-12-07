import "server-only";

// Structured JSON logs to stdout (Vercel captures them). Keep payloads free of secrets and
// personal data: log ids and codes, not names or emails.
type Level = "debug" | "info" | "warn" | "error";

function emit(level: Level, msg: string, fields: Record<string, unknown> = {}) {
  const line = JSON.stringify({ level, msg, time: new Date().toISOString(), ...fields });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

export const log = {
  debug: (msg: string, f?: Record<string, unknown>) => process.env.NODE_ENV !== "production" && emit("debug", msg, f),
  info: (msg: string, f?: Record<string, unknown>) => emit("info", msg, f),
  warn: (msg: string, f?: Record<string, unknown>) => emit("warn", msg, f),
  error: (msg: string, f?: Record<string, unknown>) => emit("error", msg, f),
};

/** Error-monitoring seam: wire Sentry (or similar) here without touching call sites. */
export function captureException(err: unknown, context: Record<string, unknown> = {}) {
  const e = err instanceof Error ? { name: err.name, message: err.message, stack: err.stack } : { value: String(err) };
  emit("error", "exception", { ...context, error: e });
}
