# Blobquake — confirmed decisions

## Concept exploration — 19 December 2026

Authority for MP3D-001–005 is the PM (chat `01a28e41-4bb3-7fb2-a4c0-ec80e3848fb1`) recording the owner's confirmed decisions in the marked `first-playable-baseline-docs` assignment. Prototype implementation and acceptance are recorded in the [project brief](README.md).

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-001 | Confirmed decision | Shoot numbered balls directly from a fixed shooting origin, with no cue ball. Drag backward to aim and set power, then release to shoot. The table is fully enclosed with bouncy cushions and no pockets. The original visible numbering is superseded for the creature design by [MP3D-011](#creature-appearance-and-rolling--19-december-2026), and the fixed origin by [MP3D-023](#protected-shooting-circle-and-first-turn-aim--19-december-2026). |
| MP3D-002 | Confirmed decision | Equal-value balls merge into one ball with double their value. Larger numbers have physically larger balls. Every merge adds its resulting value to the score, including merges that occur in a chain reaction. The approved top-tier exception for two 2048 creatures is [MP3D-015](#ultimate-blobquake-and-evolution-tracker--19-december-2026). |
| MP3D-003 | Confirmed decision | Each run starts with an empty table and value 2. Forming a larger value unlocks that tier for the current run. Newly generated values are selected from unlocked tiers excluding the largest unlocked value, with 2 available at initial start. Show one upcoming ball above the table. The next ball spawns only after all balls and merge chains settle. Play is endless and ends when the next ball cannot spawn. [MP3D-017](#ultimate-blobquake-and-evolution-tracker--19-december-2026) confirms that permanent tracker discoveries coexist with run-local gameplay progression. [MP3D-023](#protected-shooting-circle-and-first-turn-aim--19-december-2026) supersedes loss at a single blocked spawn point with loss when no legal placement for the actual next creature exists in the protected shooting circle. |
| MP3D-004 | Confirmed decision | Use a nearly top-down, slightly tilted 3D camera optimized for portrait mobile. The visual direction is an original Roblox-like style. |
| MP3D-005 | Confirmed decision | The owner explicitly approved development of the first prototype so they can evaluate the core loop and feel. Further development and delegation require owner approval as recorded at project initiation. |

Owner-supplied progression inspiration for MP3D-003 is [Meowtini: Cat Drop](https://www.crazygames.com/game/meowtini-cat-drop). The confirmed progression mechanics are those specified in MP3D-003.

## Owner playtest direction — 19 December 2026

Authority for MP3D-006–008 is the owner's feedback as conveyed by the PM in the marked `perspective-growth-record` assignment. The preceding table-size feedback and the successive perspective, rolling and growth/shockwave revisions are traced in the [table-depth handoff](../../docs/handoffs/2026-12-19-merge-pool-3d-table-depth-merge-feel.md) and [perspective-growth handoff](../../docs/handoffs/2026-12-19-merge-pool-3d-perspective-rolling-shockwaves.md).

Previously, the owner reported that the first table felt small, depth was unclear and merges needed to feel more satisfying. After the larger table revision, the owner liked its size and requested visible perspective. The first perspective attempt felt excessive to the owner, leading to the current softer framing. The owner then requested rolling number marks, stronger high-value merge feedback, grounded growth and physical shockwaves.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-006 | Confirmed decision | The owner liked the increased playable table size. Refine MP3D-004 with visibly three-dimensional perspective that is softer than the overly pronounced interim perspective. Maintain portrait-mobile readability. The exact camera and interior dimensions remain prototype tuning. |
| MP3D-007 | Superseded for the creature design | Numbers should roll with the moving spheres, with the marks attached to the ball surface. [MP3D-011](#creature-appearance-and-rolling--19-december-2026) replaces visible marks with an attached, rolling creature face and retains the body-rolling direction. |
| MP3D-008 | Confirmed decision | Larger merges should produce stronger feedback. On merging the sphere should grow while remaining grounded on the table, replacing the jump animation. High-value merges should generate physical shockwaves that move nearby balls and can trigger further contacts and merges within the settled-turn rules of MP3D-002/003. The precise starting tier, force, reach, duration, effects and audio tuning remain provisional. |

## Identity and starting art direction — 19 December 2026

The owner approved the following in Creative Manager chat `01a28e72-50d6-7dc2-87dc-c9695f9df9f8`, turn `01a28e9c-0713-7462-8b90-05a6af2a062a`. The PM verified that direct approval and conveyed it in the marked `record-blobquake-identity` assignment. The owner selected Blobquake, “Blob. Blob. BOOM!” and the hybrid jelly creatures as the starting art direction.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-009 | Confirmed decision | The approved game title is **Blobquake** and the tagline is **Blob. Blob. BOOM!**. This resolves MP3D-Q004, which was opened during title exploration. Preserve the existing `merge-pool-3d` workflow ID, actual `Merge Pool 3D` source folder, team and historical records. |
| MP3D-010 | Confirmed decision | Start from the approved hybrid art direction combining translucent jelly creature bodies and mischievous expressions. This refines the visual direction in MP3D-004. The [lineup](references/Jelly-troublemakers-lineup.png) and [action](references/Jelly-troublemakers-action.png) concepts are the approved starting references. Further creature tweaks were paused at that point, before the later owner-approved V2 development (MP3D-018). |

The approved reference images and their original Creative Manager source attribution are archived in the [project brief](README.md#approved-identity-and-starting-art-direction). The references remain targets for the local V2 procedural creatures, which await owner art and feel assessment.

## Creature appearance and rolling — 19 December 2026

Authority is the owner's direct decision in PM chat `01a28e41-4bb3-7fb2-a4c0-ec80e3848fb1`, documented through the marked `record-blob-face-and-value-rules` assignment. The owner approved removing visible numbers, keeping the values internally for scoring and progression, and attaching each character face to the rolling blob. The owner subsequently confirmed natural upright settling with a little jelly wobble to reveal the face, recorded through the marked `record-blob-settling` assignment on 19 December 2026.

Authority for MP3D-012 is the owner's direct confirmation of the five emotional reactions in the same PM chat on 19 December 2026, conveyed in the marked `record-blob-reactions` assignment.

Authority for MP3D-013 is the owner's direct confirmation of distinct blob personalities in the same PM chat on 19 December 2026, conveyed in the marked `record-blob-personalities` assignment.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-011 | Confirmed decision | The approved jelly creatures have no visible value numbers. Values remain internal and continue to determine equal-value matching, doubling, score awards and tier progression under MP3D-002/003, with the top-tier exception in MP3D-015. Each creature has a face fixed to one location on its surface. As the body rolls during movement, the face rolls with it and can rotate out of view. The original settling direction was to settle upright with a small jelly wobble so the face is visible again. That upright-settling clause is superseded by [MP3D-019](#jelly-appearance-and-motion--19-december-2026). This supersedes visible numbering from MP3D-001 and the rolling number marks in MP3D-007. |
| MP3D-012 | Confirmed decision | Jelly creatures have dynamic emotional reactions. Aiming evokes nervous anticipation. Rolling evokes excitement or panic. Collision evokes brief surprise. Merging evokes mischievous satisfaction. Nearby blobs reacting to a shockwave show pure terror. These expressions follow the fixed surface face and body rolling in MP3D-011, with the natural final roll pose in MP3D-019. |
| MP3D-013 | Confirmed decision | Each evolution has a distinct personality that influences how it expresses the five approved reactions in MP3D-012. Green is hyperactive and cheerful. Blue is cheeky and sarcastic. Orange is grumpy and easily angered. Purple is chaotic and mischievous. |

## Initial evolution roster — 19 December 2026

Authority for MP3D-014 is the owner's direct confirmation in PM chat `01a28e41-4bb3-7fb2-a4c0-ec80e3848fb1`, conveyed through the marked `record-eleven-evolutions` assignment on 19 December 2026.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-014 | Confirmed decision | The initial creature roster has 11 evolutions with hidden internal values **2, 4, 8, 16, 32, 64, 128, 256, 512, 1024 and 2048**. The first four proposed colors in order (green, blue, orange, purple) remain a working suggestion used in local V2. The outcome of two 2048 blobs meeting in endless mode is resolved by [MP3D-015](#ultimate-blobquake-and-evolution-tracker--19-december-2026) (MP3D-Q005). |

## Ultimate Blobquake and evolution tracker — 19 December 2026

Authority for MP3D-015–017 is the owner's direct confirmation of the three linked decisions in PM chat `01a28e41-4bb3-7fb2-a4c0-ec80e3848fb1` on 19 December 2026, conveyed through the marked `record-ultimate-blobquake` assignment.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-015 | Confirmed decision | When two creatures of internal value 2048 merge, trigger the ultimate Blobquake with a massive physical shockwave, award 4096 points and remove both creatures. This is the exception to the standard doubling rule in MP3D-002. There is no resulting 4096 creature. The endless run continues under the existing settled next-ball spawn rule (MP3D-003). |
| MP3D-016 | Confirmed decision | Show a compact evolution tracker displaying creatures discovered so far and silhouettes for undiscovered evolutions. |
| MP3D-017 | Confirmed decision | Discovered creatures stay permanently revealed in the evolution tracker across runs. Gameplay progression resets with each new run under MP3D-003. |

## Prototype V2 development — 19 December 2026

Authority for MP3D-018 is the owner's explicit approval of V2 development on 19 December 2026, recorded by the PM (chat `01a28e41-4bb3-7fb2-a4c0-ec80e3848fb1`) in the marked `blobquake-v2-playtest-record` assignment.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-018 | Confirmed decision | Develop Blobquake Prototype V2 integrating MP3D-009–017 for owner playtest. |

The PM accepted the initial local V2 technical baseline for owner playtest. The implemented designs, provisional appearance/order and tuning, per-browser permanent discoveries and verification scope are documented in the [V2 handoff](../../docs/handoffs/2026-12-19-blobquake-prototype-v2.md). The latest local and published baselines are recorded separately in the [project brief](README.md). Owner art, gameplay and audio feel assessment is pending.

## Jelly appearance and motion — 19 December 2026

Authority for MP3D-019 is the owner's direct V2 playtest feedback in PM chat `01a28e41-4bb3-7fb2-a4c0-ec80e3848fb1`, recorded through the marked `record-jelly-motion` assignment. The owner felt the original V2 blobs still looked too much like balls and asked for a more translucent, jelly-like appearance closer to the approved concept art, a natural stopping orientation, splashing jelly particles, a gradually disappearing slime trail, and more squash and stretch while pulling/aiming and moving.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-019 | Confirmed decision | Make the creatures more translucent and jelly-like, closer to the approved concept art. Retain the actual final body-roll pose when they stop, even when the fixed surface face is turned away. This supersedes automatic upright settling in MP3D-011. Moving creatures splash jelly particles and leave a gradually fading jelly/slime trail. Use stronger squash and stretch when pulling/aiming and moving. |

The jelly-motion V2 was technically accepted for owner playtest, followed by the owner's refinement in MP3D-020. Exact deformation, material and trail fade parameters remain prototype tuning. [Jelly-motion handoff](../../docs/handoffs/2026-12-19-blobquake-jelly-motion.md).

## Round gel and motion polish — 19 December 2026

Authority for MP3D-020 is the owner's direct playtest feedback in PM chat `01a28e41-4bb3-7fb2-a4c0-ec80e3848fb1`, recorded through the marked `record-round-gel-polish` assignment. The owner requested round bodies, faces that better fit their jelly textures, more polished dimensional stretching, a thinner and less continuous trail, and less regular particles.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-020 | Confirmed decision | Refine MP3D-019 to use round jelly creatures with faces visually integrated into their translucent surfaces, polished three-dimensional squash/stretch, thinner intermittent slime trails and varied motion particles. Retain the attached rolling faces, actual stopping orientation and jelly feel. |

The PM accepted the local round-gel revision for owner playtest, followed by MP3D-021. Exact geometry, material, deformation and effect tuning remain prototype choices. [Round-gel handoff](../../docs/handoffs/2026-12-19-blobquake-round-gel-polish.md).

## Hairless gel faces and bank aiming — 19 December 2026

Authority for MP3D-021 is the owner's direct playtest feedback in PM chat `01a28e41-4bb3-7fb2-a4c0-ec80e3848fb1`, recorded through the marked `record-gel-face-bank-aim` assignment. The owner asked to remove the creatures' hair, integrate the faces organically into their gel, show the shot angle changing on cushion and creature contact, and make the direction dots stronger and more colorful with shot power.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-021 | Confirmed decision | Refine MP3D-020 with hairless round gel creatures and faces that appear organically part of the gel surface. Retain the fixed face, actual final roll pose, personalities and reactions. The aiming dots show how the shot changes direction at cushions and other creatures, and visually communicate power through stronger, more colorful dots. |

The PM accepted the gel-face and bank-aim V2, followed by MP3D-022. Exact material, color ramp, arrows, shooter-only preview and caps are prototype choices. Physics and input rules are preserved. [Gel-face and bank-aim handoff](../../docs/handoffs/2026-12-19-blobquake-gel-face-bank-aim.md).

## Short aim guide and gameplay spectacle — 19 December 2026

Authority for MP3D-022 is direct owner feedback in PM chat `01a28e41-4bb3-7fb2-a4c0-ec80e3848fb1`, recorded through the marked `record-short-guide-spectacle` assignment. The owner found the aiming guide too long and requested more spectacle during gameplay, with the Creative Manager's guidance reviewed. The PM reviewed Creative Manager chat `01a28e72-50d6-7dc2-87dc-c9695f9df9f8`, turns `01a28e9a-4412-7dc2-bbf1-3dacbd4d7a52` and `01a28e9d-119e-7293-89f8-c22acbf7aebb`, and `Blobquake-shockwave.png` from that chat's visualization directory. Those references suggest physical comedy, tier escalation, chain feedback and a luminous gold shockwave. They inform provisional implementation choices.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-022 | Confirmed decision | Shorten the aiming guide while retaining the shot-power indication and nearby contact/deflection direction from MP3D-021. Increase gameplay spectacle following the Creative Manager's guidance. Preserve the existing scoring, physical wave and input rules. |

The PM accepted the local V2 short-guide/spectacle revision for playtest, including the warm wave contrast refinement. MP3D-023 further restricts guide length and turns. Exact guide range, wave/chain visuals, audio and recoil are prototype choices awaiting owner assessment. [Short-guide and spectacle handoff](../../docs/handoffs/2026-12-19-blobquake-short-guide-spectacle.md).

## Protected shooting circle and first-turn aim — 19 December 2026

Authority for MP3D-023 is the owner's direct requests in PM chat `01a28e41-4bb3-7fb2-a4c0-ec80e3848fb1`, recorded through `record-protected-spawn`. The owner requested only the first trajectory change in the guide, a still-shorter guide, a larger visible protected shooting circle pulsing when other blobs are near it, and continued play whenever the next blob still fits despite partial occupancy. The owner also authorized the Git Operator to commit and push this revision.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-023 | Confirmed decision | Display a shorter power-colored aim guide showing at most the first trajectory change. Show a protected shooting circle that warns with a pulse when other blobs approach or occupy it. After motion and waves settle, the actual next blob may appear in any legal location within that circle. Continue the run whenever a legal placement fits, including partial occupation of the circle. Lose only if no legal placement remains for the next blob. This replaces the fixed-origin and blocked-point clauses of MP3D-001/003 and retains the other rules, Ultimate and spectacle. |

The PM accepted the local protected-spawn revision for owner playtest. Circle containment of the next center with the entire physical footprint clear of walls and other blobs, deterministic closest legal placement, exact tangency handling, radius, pulse and guide dimensions are implementation choices. [Protected-spawn handoff](../../docs/handoffs/2026-12-19-blobquake-protected-spawn.md) and [first-turn correction](../../docs/handoffs/2026-12-19-blobquake-short-guide-spectacle.md#dated-correction--2026-12-19-first-trajectory-change-only).
