import assert from "node:assert/strict";
import test from "node:test";
import {getPipVoiceAudioLevel,shouldAutoSendPipVoice,PIP_VOICE_SILENCE_MS} from "../src/features/assistant/voice-conversation.ts";

test("measures microphone RMS audio level",()=>{
 assert.equal(getPipVoiceAudioLevel(new Float32Array()),0);
 assert.ok(Math.abs(getPipVoiceAudioLevel(new Float32Array([0.5,-0.5]))-0.5)<0.0001);
});

test("only auto-sends after detected speech has been quiet long enough",()=>{
 assert.equal(shouldAutoSendPipVoice(false,100,100+PIP_VOICE_SILENCE_MS+1),false);
 assert.equal(shouldAutoSendPipVoice(true,0,10000),false);
 assert.equal(shouldAutoSendPipVoice(true,100,100+PIP_VOICE_SILENCE_MS-1),false);
 assert.equal(shouldAutoSendPipVoice(true,100,100+PIP_VOICE_SILENCE_MS),true);
});
