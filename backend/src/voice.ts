// Recorded-speech transcription: container validation and sanitized provider error categories.
// Nothing here logs or returns audio, transcripts, credentials or provider response bodies.

export const MAX_AUDIO_BYTES = 5_000_000;
// Multipart framing around the audio; the route-specific body ceiling.
export const MAX_TRANSCRIBE_BODY = MAX_AUDIO_BYTES + 64_000;

export type Container = "mp4" | "webm" | "ogg" | "wav" | "mpeg";
const extension: Record<Container, string> = { mp4: "m4a", webm: "webm", ogg: "ogg", wav: "wav", mpeg: "mp3" };
const declared: Record<string, Container> = {
  "audio/mp4": "mp4", "audio/x-m4a": "mp4", "audio/m4a": "mp4", "audio/aac": "mp4",
  "audio/webm": "webm", "audio/ogg": "ogg", "audio/wav": "wav", "audio/x-wav": "wav", "audio/wave": "wav", "audio/mpeg": "mpeg",
};

/** Identify the container from its leading bytes. */
export function sniffContainer(head: Uint8Array): Container | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...head.subarray(from, to));
  if (head.length >= 12 && ascii(4, 8) === "ftyp") return "mp4";
  if (head.length >= 4 && head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3) return "webm";
  if (head.length >= 4 && ascii(0, 4) === "OggS") return "ogg";
  if (head.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WAVE") return "wav";
  if (head.length >= 3 && (ascii(0, 3) === "ID3" || (head[0] === 0xff && (head[1] & 0xe0) === 0xe0))) return "mpeg";
  return null;
}

export type AudioCheck = { ok: true; container: Container; filename: string; mime: string } | { ok: false; category: "empty_recording" | "audio_too_large" | "unsupported_format" | "format_mismatch" | "malformed_upload" };

/** Validate an uploaded recording: present, nonempty, bounded, an allowed MIME type whose bytes are that container. */
export async function checkAudio(file: unknown): Promise<AudioCheck> {
  if (!(file instanceof File)) return { ok: false, category: "malformed_upload" };
  if (file.size === 0) return { ok: false, category: "empty_recording" };
  if (file.size > MAX_AUDIO_BYTES) return { ok: false, category: "audio_too_large" };
  const base = file.type.split(";")[0].trim().toLowerCase();
  const claimed = declared[base];
  if (!claimed) return { ok: false, category: "unsupported_format" };
  const actual = sniffContainer(new Uint8Array(await file.slice(0, 16).arrayBuffer()));
  if (!actual) return { ok: false, category: "unsupported_format" };
  if (actual !== claimed) return { ok: false, category: "format_mismatch" };
  return { ok: true, container: actual, filename: `speech.${extension[actual]}`, mime: base === "audio/aac" ? "audio/mp4" : base };
}

export type ProviderCategory = "provider_rejected_audio" | "provider_auth" | "provider_quota" | "provider_rate_limited" | "provider_unavailable" | "provider_timeout" | "provider_error";

/** Classify an OpenAI error by status and its machine-readable code only. */
export function classifyProvider(status: number, code?: string | null): ProviderCategory {
  if (status === 400 || status === 413 || status === 415) return "provider_rejected_audio";
  if (status === 401 || status === 403) return "provider_auth";
  if (status === 429) return code === "insufficient_quota" ? "provider_quota" : "provider_rate_limited";
  if (status >= 500) return "provider_unavailable";
  return "provider_error";
}

export function classifyThrown(error: unknown): ProviderCategory {
  const name = error instanceof Error ? error.name : "";
  return name === "TimeoutError" || name === "AbortError" ? "provider_timeout" : "provider_unavailable";
}

/** Public messages per category: no provider text is passed through. */
export const publicMessage: Record<string, { status: number; message: string }> = {
  malformed_upload: { status: 400, message: "No recording was received" },
  empty_recording: { status: 400, message: "The recording was empty" },
  audio_too_large: { status: 413, message: "Audio too large" },
  unsupported_format: { status: 415, message: "Unsupported audio format" },
  format_mismatch: { status: 415, message: "Audio format does not match its label" },
  provider_rejected_audio: { status: 422, message: "The transcription service could not read this recording" },
  provider_auth: { status: 503, message: "Transcription is temporarily unavailable" },
  provider_quota: { status: 503, message: "Transcription is temporarily unavailable" },
  provider_rate_limited: { status: 503, message: "Transcription is busy; try again shortly" },
  provider_unavailable: { status: 503, message: "Transcription is temporarily unavailable" },
  provider_timeout: { status: 504, message: "Transcription timed out" },
  provider_error: { status: 503, message: "Transcription is temporarily unavailable" },
};
