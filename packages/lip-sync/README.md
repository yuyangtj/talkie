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

English and Swedish use separate dictionaries and spelling rules in en.ts and sv.ts. An optional third argument to estimate supplies setVoice and textToIpa. Practice words take precedence. The returned words include UTF-16 offsets for browser events and a source flag. Timings are estimates.

For aligned input, map one IPA sound at a time through viseme, then pass ordered {start, end, pose} records to validate. Times are seconds, start inclusive and end exclusive. Gaps return rest. motionAt accepts a third parameter for transition duration in seconds. Use zero for stepped playback. The package needs no DOM, audio device or React runtime.

Use speechMotionAt for the character scenes. It anticipates adjacent vowels during P, B and M while the jaw stays closed. Compare bil, by, bu and bo at slow speed. The simpler motionAt remains available for baseline comparisons.

The optional fourth argument to speechMotionAt sets independent transition multipliers. Defaults are 1.4 for jaw, 1 for lips and 0.55 for detail (teeth and tongue). Zero selects steps for that group. The timing lab slider scales all three together. The defaults are tunable animation choices.
