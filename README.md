# Talkie • Svenska and English

## Two examples, one motion library

- [Talkie](apps/demo/src) uses React, speech playback and layered SVG characters. Download [Talkie-Svenska.html](dist/Talkie-Svenska.html) to use it locally.
- [Signal](apps/mini) animates a robot directly with SVG and a timer. Download [Signal.html](dist/Signal.html) or open /apps/mini/ on the development or production server.
- [The lip-sync library](packages/lip-sync) handles pronunciation, timing, pose mapping and interpolation. It has no runtime dependencies. Both scenes import its TypeScript entry point.

## Practice

Open dist/Talkie-Svenska.html directly in Chrome. Choose Svenska or English, select a matching voice, edit the text and press Speak. The two languages keep separate drafts. Use Silent preview if no suitable voice is installed. For a first exercise, select “Bil, by, bu, bo.” and compare iː, yː, ʉː and uː in Mouth only mode. Click any sound to hold its shape. Auto sync releases the hold. Try 0.6× for slower playback.

Practice phrases include broad IPA guides without stress or pitch accent. The colon-like ː indicates length. Words marked with * use rough spelling rules and may be incorrect. The diagrams approximate lip posture in two dimensions, including protrusion and compression. They cannot show internal tongue position accurately.

Optional pronunciation dictionary loads ephone 1.0.2 (eSpeak NG WebAssembly, GPL v3) from esm.sh when requested. This runs third-party code in the page and requires internet access. See https://github.com/sjmik/ephone-js for source. Built-in words take priority. Other words are analyzed individually in the browser. Download failures leave the built-in guide available. Live download was not verified here.

 The browser voice option requires no keys, server or installation. Available voices vary by device. Local voices are preferred. Online voices may send your text to a speech provider. Select a different voice if the first one sounds unnatural.

Chrome provides speech playback. The app estimates mouth movement from shared phoneme targets and estimated durations and adjusts its clock at word boundaries where available. Numbers, abbreviations, irregular pronunciations and long sentences may look inaccurate. Changing the speed, selected voice or text stops the current utterance. Restart plays from the beginning. Seek is available on recordings only.

For comparison, choose **Recordings** and press **Play sample**. Pause during “five,” drag back to 0.49 seconds to see closed lips or forward to 1.34 for the rounded “blue,” then resume. Replay starts the selected clip again. Stop returns to rest. The file embeds React, artwork, cues and audio. No account or network is needed for sample playback.

## Speak an assistant reply

Set `GEMINI_TTS_API_KEY` in the server environment or ignored `.env` file for streaming, or configure Google Cloud as described below. Keep keys out of browser code. Run `npm ci`, then `npm run build` and `npm start`. Open http://127.0.0.1:5173 and choose **Assistant**. Pick Swedish or English, type a reply and press **Speak**. This tab appears only on a configured server. Opening the standalone HTML file still supports offline practice and recordings.

The **Speech provider** selector lists the configured providers. Each sentence is sent to the selected provider and can incur charges.

- **Gemini · Kore · Streaming** is selected by default when configured. The server requests Gemini 3.8 Flash-Lite TTS and forwards 24 kHz mono PCM as it arrives. The browser schedules playback once it has 120 ms of audio or the complete shorter utterance. This is a buffer size, not a fixed delay. The mouth follows the Web Audio clock minus the output delay the browser reports, so it stays with the sound on Bluetooth, and rests during gaps. The engine starts with predicted sounds, uses pauses in the incoming audio to find where each phrase begins, and updates every 100 ms until the stream ends. Finished phrases are aligned on their own. The current one follows a typical speaking pace, corrected by earlier phrases. Early timing is approximate and can shift as more audio arrives.
- **Cloud TTS · Standard A · Word marks** uses the complete WAV and synthesis marks for local alignment on the server. Select this option for word-level timing guidance or if Gemini reaches its quota. Talkie never retries a failed sentence with another provider automatically.

The browser prepares at most one more sentence during playback. Both providers aim for 300 ms of quiet between sentences and 450 ms across a blank line. The player counts silence on both sides of the join and time spent waiting for the next response. It only adds the missing time, never cuts longer pauses, and adds no delay to the first sentence. **Stop** and **Replace** cancel playback and pending requests. Google may already have processed a cancelled request.

The page exposes a browser API after the Assistant tab becomes available. A browser may require a user gesture before the first playback.

```js
await window.talkie.speak('Hej! Hur mår du?', 'sv')

// A local assistant can yield complete sentences as they become available.
async function* reply() {
  yield 'Good morning!'
  yield 'Your coffee is ready.'
}
await window.talkie.speak(reply(), 'en')
```

Call `window.talkie.stop()` from your own speech-start handler to interrupt. The promise resolves on completion or cancellation and rejects on errors. Pass complete sentences of up to 300 characters each, with numbers spelled out. Buffer individual LLM tokens into sentences before yielding. This app speaks supplied text and does not include an LLM.

**Interrupt with microphone** is optional. While enabled in the Assistant tab it monitors volume locally without uploading or saving microphone audio. Sustained sound can interrupt playback, including background noise or the speakers themselves. Use headphones. Uncheck it or switch tabs within Talkie to release the microphone.

For an opt-in live browser test with the server running, run `CHROME=1 node tests/assistant-browser.mjs`. It requires both providers, makes three requests to each, checks for a non-silent Web Audio signal before Gemini finishes, and tests cancellation and simulated microphone interruption. These times exclude physical speaker latency.

## Generate a clip with Google Cloud Text-to-Speech

Run `npm ci` with Node 22.13+ from this repository. Enable Cloud Text-to-Speech in a billed project. Each synthesis request sends your text to Google and can incur charges. The default CLI uses one synthesis request per line. It needs no Gemini key or Speech-to-Text access.

1. Set `GOOGLE_APPLICATION_CREDENTIALS` to the absolute path of a private service account JSON file outside the repository. Use your shell or an ignored `.env` file. The CLI uses the project in that file unless you override `GOOGLE_CLOUD_PROJECT`. Alternatively, set the project and use `gcloud auth application-default login` or a short-lived `GOOGLE_CLOUD_ACCESS_TOKEN`.
2. Run either command below. The CLI prints paths to a WAV and a self-contained JSON clip in a temporary directory. Copy them elsewhere to keep them.
3. Open [Talkie](dist/Talkie-Svenska.html), choose **Recordings → Open a Talkie clip**, select `speech.talkie.json` and press **Play**. The browser only needs the clip.

```sh
npm run google -- sv "Jag vill köpa en blå bil."
npm run google -- en "Please move my purple bike."
```

The CLI uses the sv-SE or en-US Standard-A voice and requests [SSML mark timepoints](https://cloud.google.com/text-to-speech/docs/ssml#ssml_timepoints). It escapes plain text and inserts a mark before each word. The clip stores the original mark times in seconds under `marks` and the acoustically adjusted word intervals under `words`. Local alignment estimates mouth cues and pauses from the WAV. A mark gives a word position, not a measured lip closure. Missing or invalid marks stop generation. Use up to 300 characters and spell out numbers.

### Compare other timing methods

```sh
# Offline local alignment of an existing WAV
npm run google -- --local en "Bob made five blue paper boats." apps/demo/src/sample/sample.wav
# Send an existing WAV to Cloud Speech-to-Text for word offsets
npm run google -- --recognize sv "Jag vill köpa en blå bil." /path/to/speech.wav
# Optional Gemini synthesis with local alignment
npm run google -- --local sv "Jag vill köpa en blå bil."
```

For recordings, use mono 16-bit PCM WAV up to 60 seconds and 7 MB. A WAV path without a flag retains the previous Speech-to-Text behavior. Recognition requires the separate Cloud Speech-to-Text API and rejects mismatched words or invalid spans. Without a WAV, `--local` and `--recognize` use Gemini TTS and require `GEMINI_TTS_API_KEY`. Optional `GEMINI_TTS_MODEL` overrides the default Interactions model.

Run `npm test` offline. For an opt-in live check, `node --experimental-strip-types tests/cloud-smoke.mjs` makes ten billable synthesis requests. It checks clip parsing and reports word onset differences from the synthesis marks. These differences measure agreement with the inputs to alignment, not independent phoneme accuracy.

## See movement and appearance separately

Choose Mouth only, select the open pose and switch to Appearance. Change colors and dimensions, or copy the other character’s default style. Reset restores the selected character’s defaults. Settings last until reload. Resume playback and switch Smooth to Stepped to compare animation with identical timing. The five meters show jaw opening, width, rounding, protrusion and compression before style adjustments.



## Working from source

Use Node 22.22 or newer and npm. The lockfile was assembled from local packages on Apple silicon. On other platforms use npm install to resolve native build binaries for your OS.

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:5173. Choose Emma or Pippin during playback. Use ½× to slow down, or select a shape to pause and inspect it. Auto sync restores the pose at the current time. Resume continues playback. The expression menu changes the eyes and brows independently.

```sh
npm test
npm run check
npm run build
npm start
```

The build produces a self-contained dist/Talkie-Svenska.html and the normal Vite output. The production server serves the standalone file at the same local address. Keep the server local. This prototype has no public access controls or spending limits.

## Optional Azure speech

Install the optional Microsoft SDK and copy the empty example on first setup.

```sh
npm install microsoft-cognitiveservices-speech-sdk
cp .env.example .env
```

Set AZURE_SPEECH_KEY and AZURE_SPEECH_REGION in .env to your Speech resource credentials. Restart npm run dev or npm start and open the local HTTP address. Custom speech sends up to 300 characters of plain text through the local server to Azure and may incur charges. Never put secrets in VITE_ variables. The file-only copy supports browser speech and the pre-recorded sample.

Try “Please move my purple bike” and “We see three green trees.” Verify you hear distinct sentences with the corresponding transcript, lip closures and wide vowels. Start a request and replace it before it completes. Only the newest response should play. The SDK adapter uses en-US-JennyNeural and PCM WAV with viseme offsets from the same synthesis. See the [Microsoft guide](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/how-to-speech-synthesis-viseme). Live testing requires credentials.

## Tests

After building, run these from the project root. Playwright loads the standalone page and intercepts requests for the failure cases. No Azure credentials are used.

```sh
npx playwright install chromium webkit
WEBKIT=1 npm run browser
```

For an installed Google Chrome use CHROME=1 npm run browser. The suite covers 390 and 1280 pixel viewports. Check idle movements manually with reduced motion off and on.

## Artwork, audio and extensions

## Add a character

The shared stage in apps/demo/src/Character.tsx places a fixed body beneath the moving head. No mouth hides the lip layer. Mouth only enlarges the same artwork five times. All characters share the geometry in apps/demo/src/Mouth.tsx. The pure motionAt function in packages/lip-sync/motion.ts converts audio time into eight normalized values. Interpolation uses smoothstep with a default 65 ms transition, limited to 48% on either side of a cue. Full closures reserve the whole cue for lip contact. Gaps stay silent. A seek evaluates the new instant without relying on any previous frame.

1. Copy apps/demo/src/characters/Emma.tsx to a new character file. Draw Body, Head, Eyes and Brows in the shared 480 by 390 coordinate system. Leave the mouth out of the head. Use React.useId for reusable SVG clips so the thumbnails stay independent.
2. Add the character name to apps/demo/src/characters/config.json with mouth coordinates [x, y, scale], eyeY for blinks, two background colors, and a style object copied from an existing character. Set lip, inside, teeth and tongue colors, lip thickness, width and height multipliers and corner softness. 
3. Import the module into apps/demo/src/Character.tsx and include it in cast. The selector and shape inspector populate automatically. Run npm run check and npm run build. Inspect each pose at half speed.

The characters share one voice and one audio clock. Choosing another character never triggers synthesis. The cartoon interpolates Bézier geometry with independent idle movement. There is no facial mesh deformation.

“Bob made five blue paper boats.” was synthesized locally with eSpeak NG via phonemizer 1.2.1 using en-us, rate 142 and pitch 62. The generated mono PCM recording includes 180 ms of leading and 280 ms of trailing padding. No synthesis engine is bundled. Timing was marked from the waveform, checked against the transcript and reviewed by listening at normal and half speed. Times include padding. Replace all three files in apps/demo/src/sample together if changing the take.

Implement SpeechProvider in apps/demo/src/player.ts or import another implementation there. Return the recording Blob, matching transcript and validated sorted nonoverlapping cue intervals in seconds. Pass the abort signal to the network request. Replace the remote provider in speak. Keep the audio clock and poseAt unchanged. For another server provider, keep the same POST /api/speech JSON response and normalize IDs in the adapter.

## Verification notes

Unit tests, TypeScript, production build and simulated DOM playback passed locally. Browser launch and loopback listening were blocked in the build environment. WebKit was missing. A fresh npm install could not be verified offline. Azure was tested with a mock only. Browser speech controls were exercised with a mock. Actual voice audio was not verified.

## Timing lab

Run npm run dev and open http://127.0.0.1:5173/apps/lab/ or run npm run build and open dist/Timing.html. Compare the six-word sample with its manual annotations. The baseline uses the known start and end to isolate internal drift. Adjacent closures count as one. Onsets are paired in order only when counts agree. This single fixture cannot establish accuracy across voices.
