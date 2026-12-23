# @talkie/lip-sync

Copy this directory into a TypeScript project or reference its entry point directly. The package uses explicit .ts imports. Use a TypeScript-aware bundler or Node with type stripping.

```ts
import { estimate, motionAt, poseAt } from './packages/lip-sync/index.ts'

const plan = estimate('Jag vill köpa en blå bil.', 'sv')
function frame(seconds: number) {
  return {
    pose: poseAt(plan.cues, seconds),
    movement: motionAt(plan.cues, seconds)
  }
}
```

Prepare once per utterance. Call frame with elapsed seconds from your audio or animation clock. Seeking requires no reset. Motion contains normalized jaw, width, round, smile, teeth, tongue, protrusion and compression values. Each renderer controls geometry and colors.

English and Swedish use separate dictionaries and spelling rules in en.ts and sv.ts. An optional third argument to estimate supplies setVoice and textToIpa. Practice words take precedence, then the bundled English dictionary, then the optional engine, then spelling rules. The returned words include UTF-16 offsets for browser events and a source flag. Timings are estimates.

For aligned input, map one IPA sound at a time through viseme, then pass ordered {start, end, pose} records to validate. Times are seconds, start inclusive and end exclusive. Gaps return rest. motionAt accepts a third parameter for transition duration in seconds. Use zero for stepped playback. The package needs no DOM, audio device or React runtime.

Use speechMotionAt for the character scenes. It anticipates adjacent vowels during P, B and M while the jaw stays closed. Compare bil, by, bu and bo at slow speed. The simpler motionAt remains available for baseline comparisons.

The optional fourth argument to speechMotionAt sets independent transition multipliers. Defaults are 1.4 for jaw, 1 for lips and 0.55 for detail (teeth and tongue). Zero selects steps for that group. The timing lab slider scales all three together. The defaults are tunable animation choices.

The character scenes use naturalMotionAt. It blends overlapping sounds, keeps P, B and M fully closed, brings F and V to lip and teeth contact and limits the jaw during S, Z, T, D and N. K, G, H and NG use the back pose, which mostly follows the neighboring sounds.

When audio is available, call `loudness(monoPCM, sampleRate)` once and pass its value at the current time as the third argument of naturalMotionAt. Loud syllables open the jaw up to 15% more and quiet ones up to 25% less, relative to the speaker's own level. Lip closures, F and V contact and rests are unaffected.

## Pronunciation data

en-lexicon.ts holds about 12,000 common English words from the CMU Pronouncing Dictionary (BSD license, see LICENSE-cmudict). Keep that notice when redistributing. Run npm run lexicon to regenerate it. Swedish uses a short list of common irregular words plus spelling rules, so compounds, loanwords and names may still be wrong. The returned word source is practice, dictionary, eSpeak or estimated.

## Align a generated recording

Pass the exact text to estimate, then use `align(monoPCM, sampleRate, plan)`. The full estimate supplies IPA for sibilants and word boundaries for optional pauses. Passing only `plan.cues` still works with pose-based costs. Sample the returned cues with speechMotionAt at audio.currentTime. All times include leading silence. Use the same audio take throughout. When a provider already supplies accurate phone or viseme times, use those directly.

Use `alignTranscript(monoPCM, sampleRate, text, language, marks)` to return both word intervals and mouth cues. Optional marks are strictly increasing word starts in seconds, one per word from `estimate`. The engine penalizes deviations from these times while scoring the waveform. It accepts no provider credentials and imports no UI code. Without marks, `alignPhrases` first splits the recording at long pauses near punctuation, then aligns each phrase, so words cannot land in silence between sentences.

The experimental offline aligner finds a low-cost path through a fixed sequence of phones using short-time energy, zero crossings and a duration prior. It requires clear single-speaker audio, up to 60 seconds and 400 cues. Very soft beginnings and endings below 9% of peak frame RMS may be trimmed. Background noise, extra speech, skipped words and inaccurate pronunciations can give poor results. It cannot recognize transcription errors. No recording is uploaded.

Open /apps/lab/ and choose Audio aligned for a comparison. For custom recordings, select the language, load the audio and paste the spoken script without prompts. For headerless PCM, wrap using the actual sample format. For example, for 24 kHz mono signed 16-bit little-endian data use:

    ffmpeg -f s16le -ar 24000 -ac 1 -i speech.pcm speech.wav

Run node --experimental-strip-types --test tests/align.test.ts to compare closure timing on the sample. This is a development fixture, not an independent evaluation.

## Experimental motion model

In the timing lab choose Learned motion. A small ridge regression predicts eight movement values using local energy and zero-crossing features. It trains on just the first 1.4 seconds of the sample. The output is useful for experimentation and cannot reliably distinguish phones or guarantee closure. The default motion renderer stays deterministic.

Call trainMotion with an array of {pcm, rate, cues} triples using the same sample rate throughout. Save the returned model as JSON and pass it to predictMotion(model, pcm, rate) to obtain a function of seconds. Use monophonic float samples. Each recording may be up to 60 seconds. Training labels are synthesized from the annotated poses, with no facial tracking data. Context extends 60 ms into the future.

Run node --experimental-strip-types --test tests/model.test.ts for a held-out check on the last two words of the same take. The rest baseline predicts a closed jaw at all times. This comparison does not establish an improvement over the text or alignment methods.
