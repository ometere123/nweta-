import {test} from "node:test";
import assert from "node:assert/strict";
import {pickRecordingFormat,recordingFilename,hasExplicitCurrency,transcriptionMessage} from "../components/experience/recording";
test("recording formats, filenames, currency and messages",()=>{
const ios=(t:string)=>t.startsWith("audio/mp4");
assert.equal(pickRecordingFormat(ios),"audio/mp4;codecs=mp4a.40.2");
assert.equal(pickRecordingFormat(t=>t.startsWith("audio/webm")),"audio/webm;codecs=opus");
assert.equal(pickRecordingFormat(()=>false),undefined);
assert.equal(pickRecordingFormat(()=>{throw Error()}),undefined);
assert.equal(recordingFilename("audio/mp4;codecs=mp4a.40.2"),"speech.m4a");
assert.equal(recordingFilename("audio/webm;codecs=opus"),"speech.webm");
assert.equal(recordingFilename(""),null);
assert.equal(hasExplicitCurrency("Pay 5000 to Jewel."),false);
assert.equal(hasExplicitCurrency("Pay 5000 naira to Jewel."),true);
assert.equal(hasExplicitCurrency("Pay $20 to Chidi"),true);
assert.match(transcriptionMessage(422,{category:"provider_rejected_audio",requestId:"abcdef123456"}),/couldn’t be read.*reference abcdef12/);
});
