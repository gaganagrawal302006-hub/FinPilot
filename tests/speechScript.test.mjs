import assert from "node:assert/strict";
import test from "node:test";
import {formatVoiceTranscript,romaniseHindiTranscript,devanagariiseHinglishTranscript,formatPipDatesForSpeech,formatPipMoneyForSpeech} from "../src/features/assistant/speech-script.ts";
import {preparePipSpeechText} from "../src/features/assistant/speech-emotion.ts";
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
 assert.equal(formatPipDatesForSpeech("For 2027-01","en"),"For 1 January 2027");
 assert.equal(formatPipDatesForSpeech("For January 2027","en"),"For 1 January 2027");
});


test("speaks rupee amounts as natural Indian English words",()=>{
 assert.equal(formatPipMoneyForSpeech("₹200","en"),"two hundred rupees");
 assert.equal(formatPipMoneyForSpeech("₹2,00,000","en"),"two lakh rupees");
 assert.equal(formatPipMoneyForSpeech("Rs. 1.50","en"),"one rupee and fifty paise");
 assert.equal(formatPipMoneyForSpeech("200 rs","en"),"two hundred rupees");
});
test("speaks rupee amounts as natural Hindi words",()=>{
 assert.equal(formatPipMoneyForSpeech("₹200","hi"),"दो सौ रुपये");
 assert.equal(formatPipMoneyForSpeech("₹2,00,000","hi"),"दो लाख रुपये");
 assert.equal(formatPipMoneyForSpeech("₹1.50","hi"),"एक रुपया और पचास पैसे");
});
test("prepares speech with both human-readable dates and currency",()=>{
 assert.equal(preparePipSpeechText("Paid ₹200 on 2027-01-01","en"),"Paid two hundred rupees on 1 January 2027");
});


test("repairs the observed voice transcription of borrower lookup", () => {
 assert.equal(formatVoiceTranscript("Voest de bor ouar.", "en"), "Who is the borrower?");
});
