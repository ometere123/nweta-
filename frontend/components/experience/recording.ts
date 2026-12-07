/** Recorder format negotiation. The upload keeps the recorder's real MIME type and a matching extension. */
export const RECORDING_FORMATS=["audio/webm;codecs=opus","audio/webm","audio/mp4;codecs=mp4a.40.2","audio/mp4","audio/ogg;codecs=opus"] as const;

export function pickRecordingFormat(isSupported:(t:string)=>boolean):string|undefined{
  for(const t of RECORDING_FORMATS){try{if(isSupported(t))return t}catch{}}
  return undefined;
}

const ext:Record<string,string>={"audio/mp4":"m4a","audio/x-m4a":"m4a","audio/aac":"m4a","audio/webm":"webm","audio/ogg":"ogg","audio/wav":"wav","audio/mpeg":"mp3"};
/** Filename for an upload from its actual MIME type; null when the type is unknown (never guessed as WebM). */
export function recordingFilename(mime:string):string|null{
  const base=mime.split(";")[0].trim().toLowerCase();
  return ext[base]?`speech.${ext[base]}`:null;
}

/** Currency words or symbols a speaker can use; without one, a spoken amount needs clarification. */
export function hasExplicitCurrency(text:string):boolean{
  return /[₦$£€]|\b(naira|dollars?|usd|pounds?|gbp|euros?|eur|cedis?|ghs|ngn|usdc)\b/i.test(text);
}

/** User-facing message for a failed transcription, with the request reference for support. */
export function transcriptionMessage(status:number,x:{error?:string;category?:string;requestId?:string}):string{
  const ref=x.requestId?` (reference ${String(x.requestId).slice(0,8)})`:"";
  if(status===401)return "Your session expired. Sign in again, then record.";
  if(status===429)return "Too many recordings in a short time. Wait a minute, or use “Listen” or type.";
  if(/not configured/i.test(x.error||""))return "Recorded transcription isn’t switched on for this site yet. Use “Listen” or type instead.";
  const why:Record<string,string>={empty_recording:"Nothing was recorded.",audio_too_large:"The recording was too long.",unsupported_format:"This audio format isn’t supported.",format_mismatch:"The recording’s format couldn’t be confirmed.",provider_rejected_audio:"The recording couldn’t be read.",provider_timeout:"Transcription took too long."};
  return `${why[x.category||""]||"Transcription is unavailable right now."} Your recording was not kept. Try again, use “Listen”, or type${ref}.`;
}
