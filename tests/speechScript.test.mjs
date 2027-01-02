import assert from "node:assert/strict";
import test from "node:test";
import {formatVoiceTranscript,romaniseHindiTranscript,devanagariiseHinglishTranscript,formatPipDatesForSpeech} from "../src/features/assistant/speech-script.ts";
test("shows Hindi in Roman script when English is selected",()=>{
 assert.equal(formatVoiceTranscript("उधार दिया था या कुछ खरीदा था","en"),"udhaar diya tha ya kuch khareeda tha");
});
test("shows Roman Hindi in Devanagari when Hindi is selected",()=>{
 assert.equal(formatVoiceTranscript("udhar diya tha ya kuch khareeda tha","hi"),"उधार दिया था या कुछ खरीदा था");
});
test("preserves English words and punctuation",()=>{
 assert.equal(romaniseHindiTranscript("मैंने TV खरीदा।"),"maine TV khareeda।");
 assert.equal(devanagariiseHinglishTranscript("Maine TV khareeda"),"मैंने TV खरीदा");
});

test("speaks numeric dates naturally instead of reading the digits",()=>{
 assert.equal(formatPipDatesForSpeech("Payment date 2027-01-01","hi"),"Payment date एक जनवरी दो हज़ार सत्ताईस को");
 assert.equal(formatPipDatesForSpeech("Month 1-2027","hi"),"Month जनवरी दो हज़ार सत्ताईस");
 assert.equal(formatPipDatesForSpeech("Payment date 2027-01-01","en"),"Payment date 1 January 2027");
});
