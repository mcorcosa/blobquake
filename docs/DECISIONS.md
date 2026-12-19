# Blobquake — confirmed decisions

## Concept exploration — 19 December 2026

Authority for MP3D-001–005 is the PM (chat `01a28e41-4bb3-7fb2-a4c0-ec80e3848fb1`) recording the owner's confirmed decisions in the marked `first-playable-baseline-docs` assignment. Prototype implementation and acceptance are recorded in the [project brief](README.md).

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-001 | Confirmed decision | Shoot numbered balls directly from a fixed shooting origin, with no cue ball. Drag backward to aim and set power, then release to shoot. The table is fully enclosed with bouncy cushions and no pockets. |
| MP3D-002 | Confirmed decision | Equal-value balls merge into one ball with double their value. Larger numbers have physically larger balls. Every merge adds its resulting value to the score, including merges that occur in a chain reaction. |
| MP3D-003 | Confirmed decision | Each run starts with an empty table and value 2. Forming a larger value unlocks that tier for the current run. Newly generated values are selected from unlocked tiers excluding the largest unlocked value, with 2 available at initial start. Show one upcoming ball above the table. The next ball spawns only after all balls and merge chains settle. Play is endless and ends when the next ball cannot spawn. |
| MP3D-004 | Confirmed decision | Use a nearly top-down, slightly tilted 3D camera optimized for portrait mobile. The visual direction is an original Roblox-like style. |
| MP3D-005 | Confirmed decision | The owner explicitly approved development of the first prototype so they can evaluate the core loop and feel. Further development and delegation require owner approval as recorded at project initiation. |

Owner-supplied progression inspiration for MP3D-003 is [Meowtini: Cat Drop](https://www.crazygames.com/game/meowtini-cat-drop). The confirmed progression mechanics are those specified in MP3D-003.

## Owner playtest direction — 19 December 2026

Authority for MP3D-006–008 is the owner's feedback as conveyed by the PM in the marked `perspective-growth-record` assignment. The preceding table-size feedback and the successive perspective, rolling and growth/shockwave revisions are traced in the [table-depth handoff](../../docs/handoffs/2026-12-19-merge-pool-3d-table-depth-merge-feel.md) and [perspective-growth handoff](../../docs/handoffs/2026-12-19-merge-pool-3d-perspective-rolling-shockwaves.md).

Previously, the owner reported that the first table felt small, depth was unclear and merges needed to feel more satisfying. After the larger table revision, the owner liked its size and requested visible perspective. The first perspective attempt felt excessive to the owner, leading to the current softer framing. The owner then requested rolling number marks, stronger high-value merge feedback, grounded growth and physical shockwaves.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-006 | Confirmed decision | The owner liked the increased playable table size. Refine MP3D-004 with visibly three-dimensional perspective that is softer than the overly pronounced interim perspective. Maintain portrait-mobile readability. The exact camera and interior dimensions remain prototype tuning. |
| MP3D-007 | Confirmed decision | Numbers should roll with the moving spheres, with the marks attached to the ball surface. |
| MP3D-008 | Confirmed decision | Larger merges should produce stronger feedback. On merging the sphere should grow while remaining grounded on the table, replacing the jump animation. High-value merges should generate physical shockwaves that move nearby balls and can trigger further contacts and merges within the settled-turn rules of MP3D-002/003. The precise starting tier, force, reach, duration, effects and audio tuning remain provisional. |

## Identity and starting art direction — 19 December 2026

The owner approved the following in Creative Manager chat `01a28e72-50d6-7dc2-87dc-c9695f9df9f8`, turn `01a28e9c-0713-7462-8b90-05a6af2a062a`. The PM verified that direct approval and conveyed it in the marked `record-blobquake-identity` assignment. The owner selected Blobquake, “Blob. Blob. BOOM!” and the hybrid jelly creatures as the starting art direction.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-009 | Confirmed decision | The approved game title is **Blobquake** and the tagline is **Blob. Blob. BOOM!**. This resolves MP3D-Q004, which was opened during title exploration. Preserve the existing `merge-pool-3d` workflow ID, actual `Merge Pool 3D` source folder, team and historical records. |
| MP3D-010 | Confirmed decision | Start from the approved hybrid art direction combining translucent jelly creature bodies and mischievous expressions. This refines the visual direction in MP3D-004. The [lineup](references/Jelly-troublemakers-lineup.png) and [action](references/Jelly-troublemakers-action.png) concepts are the approved starting references. Further creature tweaks are paused. |

The approved reference images and their original Creative Manager source attribution are archived in the [project brief](README.md#approved-identity-and-starting-art-direction). The current playable remains the accepted perspective/growth prototype with its existing visual presentation.
