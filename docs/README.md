# Blobquake

*Blob. Blob. BOOM!*

The owner approved the title and starting hybrid jelly-creature art direction on 19 December 2026 (MP3D-009/010). The workflow ID is `merge-pool-3d` and the source root is `C:\FB Instant Games\Merge Pool 3D`.

**19 December 2026 — the PM accepted the softer perspective, rolling balls, grounded growth and physical shockwaves prototype for owner playtest.** The owner liked the larger table and steered the updated direction (MP3D-006–008). The revised effects, camera and tuning await owner feedback. The game is a portrait-first, endless merge-pool experiment. See [confirmed decisions](DECISIONS.md) and [open checks](QUESTIONS.md).

## Play the baseline

Refresh [http://localhost:4178](http://localhost:4178) to load the revised prototype. The server was running when the revision was accepted. To start it from PowerShell:

```powershell
cd "C:\FB Instant Games\Merge Pool 3D"
npm start
```

Drag backward on the playfield and release to shoot the ready numbered ball. Aim for an equal number, then wait for the table to settle. The owner's next action is to assess the softer perspective, rolling number marks, grounded growth, escalation of larger merges and strength of the physical shockwaves, including audible timbre and loudness. Test with sound enabled for audio assessment.

The run ends as soon as the upcoming ball's fixed spawn position is blocked after settling (MP3D-003), even when there is room elsewhere. The red required footprint and “Shooting spot blocked” explanation were added following the owner's question about what makes the table full.

## Observed implementation — current prototype

The following are prototype choices and current tuning awaiting owner assessment, recorded from the [current handoff](../../docs/handoffs/2026-12-19-merge-pool-3d-perspective-rolling-shockwaves.md), [game source](../src/game.js), [presentation](../src/presentation.js), [input controller](../src/main.js), [feedback](../src/feedback.js) and [audio](../src/audio.js).

- Browser-rendered 3D using Three.js 0.187.0 (pinned in [package.json](../package.json)). The current viewport-fitted perspective camera tilts 30° from vertical with FOV 27° and 0.97 viewport margin. At 390 × 844, projected near and far cushion widths are approximately 365 and 297 px, ratio 1.226. Directional ball highlights and contact shadows complement the thicker layered table geometry (apron bottom −1.65, rail top 0.51) and raised cushions. Each sphere has six curved number marks arranged on opposing axes. Its rotation follows displacement at each physics step, with angle equal to distance divided by physical radius, and its ending orientation persists.
- Circular-body physics in the horizontal plane at a fixed 120 Hz. Unequal-ball collision mass is proportional to value. Equal-ball merges retain 0.96 of the averaged incoming velocity. Ball/cushion restitution is 0.91/0.84.
- The interior is 6.80 × 13.20 world units (half-extents 3.4 × 6.6), or 89.76 square units, up 35.38% from 66.30. The fixed lower-center spawn position is `(0, 4.98)`, 1.62 units from the near cushion, with a collision clearance of 0.025. Radius grows smoothly using cube-root value scaling with a base radius of 0.36 and an asymptotic upper bound of 1.48. The blocked footprint uses the upcoming ball radius plus clearance.
- Drag begins anywhere on the playfield. The pull threshold is 0.09 world units and the pull caps at 1.75 units. Shot speed is mapped from 2.4 to 18 world units per second. A dotted guide stops at the first contact or cushion.
- Rolling deceleration is 2.15, linear damping is 0.58, stop speed is 0.065 and the settle delay is 0.22 seconds before the next spawn. Settling waits for both remaining balls and active waves. Generation is uniform across eligible lower tiers. The already-shown preview stays fixed through the shot, and the subsequent preview accounts for newly unlocked tiers.
- Each merge has its own event identity. Grounded smoothstep visual growth changes from predecessor to result radius, with center height equal to the visible radius throughout and preserved rolling orientation. Growth lasts 0.24/0.36/0.44 seconds at results 4/32/128. Particle counts are 12/20/26, ring counts are 1/2/3 and floating score sizes are 23/32.6/39 px at the tested viewport. Reward scaling caps at 128.
- Physical shockwaves provisionally start at result 32. Reach increases from 2.4 to 3.6 units, duration from 0.36 to 0.50 seconds and radial base kick from 4.2 to 6.2 units/s over three doublings (capped from 256). Resulting speed caps at 22 units/s. The expanding wave reaches each neighboring ball's near edge, with kick attenuated by distance and value-based mass. Each wave kicks a given ball lineage at most once and excludes its own source. The primary rendered ring tracks the simulated radius. Wave-driven contact can cause further merges and add score.
- A synthesized two-tone chime plays per merge after gesture unlock, with a tier-dependent pitch, low impact tone from 32, high harmonic from 64 and chain spacing of 65–90 ms. Master gain 0.65 and compression bound the audio. The sound toggle remembers mute across reloads in local storage (`merge-pool-muted`).
- PlayBridge is pinned to `@playbridge/core` 0.1.0 via `vendor/playbridge-core-0.1.0.tgz`. Platform SDK integration, hosting and release readiness remain unverified.

## Acceptance evidence

The [19 December perspective, rolling, growth and shockwave handoff](../../docs/handoffs/2026-12-19-merge-pool-3d-perspective-rolling-shockwaves.md) records the current working-tree hashes, replay script, structured browser evidence and inspected captures. It contains the comparison between the previous orthographic and excessive interim perspective and the final moderate perspective. Earlier accepted candidates remain recorded in the [first playable handoff](../../docs/handoffs/2026-12-19-merge-pool-3d-first-playable.md) and [table-size/depth/merge handoff](../../docs/handoffs/2026-12-19-merge-pool-3d-table-depth-merge-feel.md).

- **Reported result (implementation worker):** all 15 focused `npm test` checks passed on Windows with Node 25.6.0, covering original rules, shockwave source exclusion, mass/distance falloff, one kick, settle gating, wave-driven chain scoring, viewport fit/projection, rolling state math and tiered feedback/audio. Local Chrome Headless 159 at 390 × 844 CSS pixels (DPR 1, portrait emulation) exercised touch/mouse shooting, raycast aim alignment, rolling/stopped orientation, normal merge/grounded growth, blocked loss and restart. Isolated test-only high-tier fixtures produced 32 and 128 from equal-ball contact, moved a nearby ball outward with greater displacement at 128, produced growth with matching visible center height and radius, and generated a 32 + 64 scoring chain for 96. Audio scheduling and reload-persistent mute passed; zero runtime exceptions.
- **Reported result (PM independent acceptance):** the PM matched 11 SHA-256 checks including the pinned PlayBridge archive and replay script, confirmed loopback HTTP 200, and reviewed the browser evidence and portrait, rolling frames, and 32/128 wave captures. Grounded growth, neighbor motion, chain and mute behavior were confirmed in the reported local evidence. Accepted for owner playtest on 19 December 2026 (PM chat `01a28e41-4bb3-7fb2-a4c0-ec80e3848fb1`, `perspective-growth-record` brief).
- **Verification limits:** the physical radius increases at the merge while visual growth takes a short interval, so dense contact can occur before visible growth finishes. High-tier balance and readability under sustained crowded chain reactions need real play; high-tier browser scenarios used isolated fixtures. Audible timbre/volume, physical-device graphics/touch/audio and performance remain unverified. SDK and hosted verification have yet to occur. The Librarian reused the accepted evidence.

## Approved identity and starting art direction

The owner chose **Blobquake**, **Blob. Blob. BOOM!** and the hybrid jelly-creature direction, combining translucent jelly bodies with mischievous expressions. The PM verified the owner's direct approval on 19 December 2026 in Creative Manager chat `01a28e72-50d6-7dc2-87dc-c9695f9df9f8`, turn `01a28e9c-0713-7462-8b90-05a6af2a062a`. Further creature tweaks are paused. See [confirmed decisions](DECISIONS.md#identity-and-starting-art-direction--19-december-2026); the existing numbered-ball prototype remains the current playable.

The two approved Creative Manager concepts are archived byte-for-byte in [references](references/), from the original directory `C:\Users\Salam\.codex\visualizations\2026\12\19\01a28e72-50d6-7dc2-87dc-c9695f9df9f8`. Each original and archived PNG matched by SHA-256 on 19 December 2026.

| Approved reference | Original filename | SHA-256 |
| --- | --- | --- |
| [Jelly troublemakers lineup](references/Jelly-troublemakers-lineup.png) | `Jelly-troublemakers-lineup.png` | `D3AA9AAE52497B9DBB3227371014FE69007443ED43D76CBCAC35CEC27ED9006C` |
| [Jelly troublemakers action](references/Jelly-troublemakers-action.png) | `Jelly-troublemakers-action.png` | `A866D9B8E6A108057B2602359E4B045916EAEFC4CC04FC2C2479D3F6A7CC1E18` |

## Maintenance

The [game workflow profile](../.game-workflow/profile.json) routes future chats to the current decisions, questions and accepted baseline. New owner decisions belong in the decision register. New implementation results should link to the corresponding historical handoff in the workspace [handoff archive](../../docs/handoffs/README.md).
