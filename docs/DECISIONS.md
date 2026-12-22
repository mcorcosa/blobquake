# Big Blob Merge — confirmed decisions

## Concept exploration — 19 December 2026

Authority for MP3D-001–005 is the PM (chat `01a28e41-4bb3-7fb2-a4c0-ec80e3848fb1`) recording the owner's confirmed decisions in the marked `first-playable-baseline-docs` assignment. Prototype implementation and acceptance are recorded in the [project brief](README.md).

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-001 | Confirmed decision | Shoot numbered balls directly from a fixed shooting origin, with no cue ball. Drag backward to aim and set power, then release to shoot. The table is fully enclosed with bouncy cushions and no pockets. The original visible numbering is superseded for the creature design by [MP3D-011](#creature-appearance-and-rolling--19-december-2026), and the fixed origin by [MP3D-023](#protected-shooting-circle-and-first-turn-aim--19-december-2026). |
| MP3D-002 | Confirmed decision | Equal-value balls merge into one ball with double their value. Larger numbers have physically larger balls. Every merge adds its resulting value to the score, including merges that occur in a chain reaction. The top-tier exception is [MP3D-015](#ultimate-blobquake-and-evolution-tracker--19-december-2026). [MP3D-036](#style-pressure--20-december-2026) refines the score award with a style multiplier while retaining physical merge values. |
| MP3D-003 | Confirmed decision, ordinary spawn timing superseded by MP3D-051 | Each run starts with an empty table and value 2. Forming a larger value unlocks that tier for the current run. Newly generated values are selected from unlocked tiers excluding the largest unlocked value, with 2 available at initial start. Originally show one upcoming ball above the table; MP3D-065 supersedes this with two swappable NEXTs. Originally the next ball spawned only after all balls and merge chains settled. Play is endless and originally ends when the next ball cannot spawn; MP3D-065 requires neither queued blob fit. [MP3D-017](#ultimate-blobquake-and-evolution-tracker--19-december-2026) confirms that permanent tracker discoveries coexist with run-local gameplay progression. [MP3D-023](#protected-shooting-circle-and-first-turn-aim--19-december-2026) supersedes loss at a single blocked spawn point with loss when no legal placement for the actual next creature exists in the protected shooting circle. [MP3D-027](#weighted-next-creature--20-december-2026) refines next-creature eligibility and relative likelihood. [MP3D-051](#flow-shots-style-feedback-and-liquid-sounds--21-december-2026) enables early release during ordinary motion while retaining the final settlement/loss gate. |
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
| MP3D-008 | Confirmed decision | Larger merges should produce stronger feedback. On merging the sphere should grow while remaining grounded on the table, replacing the jump animation. High-value merges should generate physical shockwaves that move nearby balls and can trigger further contacts and merges under MP3D-002/003 and subsequent MP3D-051 overlapping-shot rules. The precise starting tier, force, reach, duration, effects and audio tuning remain provisional. |

## Identity and starting art direction — 19 December 2026

The owner approved the following in Creative Manager chat `01a28e72-50d6-7dc2-87dc-c9695f9df9f8`, turn `01a28e9c-0713-7462-8b90-05a6af2a062a`. The PM verified that direct approval and conveyed it in the marked `record-blobquake-identity` assignment. The owner selected Blobquake, “Blob. Blob. BOOM!” and the hybrid jelly creatures as the starting art direction.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-009 | Confirmed decision, title refined 22 December | Original approved game title **Blobquake**, superseded by **Big Blob Merge** on 22 December; tagline **Blob. Blob. BOOM!** retained. This resolves MP3D-Q004, which was opened during title exploration. Preserve the existing `merge-pool-3d` workflow ID, actual `Merge Pool 3D` source folder, team and historical records. |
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
| MP3D-013 | Confirmed decision | Each evolution has a distinct personality that influences how it expresses the five approved reactions in MP3D-012. The earlier directions were green hyperactive and cheerful, blue cheeky and sarcastic, orange grumpy and easily angered, purple chaotic and mischievous. The approved ordered roster in MP3D-035 supersedes these initial mappings. |

## Initial evolution roster — 19 December 2026

Authority for MP3D-014 is the owner's direct confirmation in PM chat `01a28e41-4bb3-7fb2-a4c0-ec80e3848fb1`, conveyed through the marked `record-eleven-evolutions` assignment on 19 December 2026.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-014 | Confirmed decision | The initial creature roster has 11 evolutions with hidden internal values **2, 4, 8, 16, 32, 64, 128, 256, 512, 1024 and 2048**. The first four proposed colors in order (green, blue, orange, purple) were a working suggestion used in early local V2, superseded by MP3D-035. Two 2048 blobs meeting in endless mode is resolved by [MP3D-015](#ultimate-blobquake-and-evolution-tracker--19-december-2026) (MP3D-Q005). |

## Ultimate Blobquake and evolution tracker — 19 December 2026

Authority for MP3D-015–017 is the owner's direct confirmation of the three linked decisions in PM chat `01a28e41-4bb3-7fb2-a4c0-ec80e3848fb1` on 19 December 2026, conveyed through the marked `record-ultimate-blobquake` assignment.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-015 | Confirmed decision | When two creatures of internal value 2048 merge, trigger the ultimate Blobquake with a massive physical shockwave, award 4096 base points and remove both creatures. This is the exception to the standard doubling rule in MP3D-002. Style Pressure (MP3D-036) can modify the actual score award. There is no resulting 4096 creature. The endless run continues after Ultimate settlement and the finishing tilt (MP3D-049), with flow launches deferred during the protected Ultimate window (MP3D-051). MP3D-064 advances the board after those gates. |
| MP3D-016 | Confirmed decision, refined 21 December | Show a compact evolution tracker displaying creatures discovered so far. Undiscovered evolutions use grayscale game-matched portraits with a lock icon. This supersedes the earlier silhouette treatment, preserving discovery rules. |
| MP3D-017 | Confirmed decision | Discovered creatures stay permanently revealed in the evolution tracker across runs. Gameplay progression resets with each new run under MP3D-003. MP3D-063 adds persistent exact Ultimate-stage discoveries and their short reveal. |

On 21 December the owner via Art Director `01a2934e-9bc0-73b2-b8ad-fce517b6c63f`, acceptance `6fc56ed1-62fd-47d7-8e0c-5c6ba728c758`, refined MP3D-016: “THEY ARE UGLY WHILE LOCKED, SHOW THEM GRAYSCALE WITH A LOCK ICON ON TOP”. Local implementation uses stage-zero actual portrait in grayscale, 84% brightness, warm gold/cream lock and accessible locked status, with color and existing reveal restored immediately on discovery. Exact dimming/icon sizing are provisional. [Locked tracker handoff](../../docs/handoffs/2026-12-21-blobquake-locked-tracker-portraits.md).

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
| MP3D-021 | Confirmed decision | Refine MP3D-020 with hairless round gel creatures and faces that appear organically part of the gel surface. Retain the fixed face, actual final roll pose, personalities and reactions. The aiming dots show how the shot changes direction at cushions and other creatures, and visually communicate power through stronger, more colorful dots, with continuous styling across the turn per MP3D-059 refinement. |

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
| MP3D-023 | Confirmed decision, ordinary timing refined by MP3D-051 | Display a shorter power-colored aim guide showing at most the first trajectory change. Show a protected shooting circle that warns with a pulse when other blobs approach or occupy it. The original implementation placed the actual next blob after motion and waves settled. Continue the run whenever a legal placement fits, including partial occupation of the circle. Originally lose if no legal placement remains for the next blob at settlement; MP3D-065 now tests both locked NEXTs before loss. MP3D-051 now permits legal early launches within that circle during ordinary motion. This replaces the fixed-origin and blocked-point clauses of MP3D-001/003 and retains Ultimate and spectacle. |

The PM accepted the local protected-spawn revision for owner playtest. Circle containment of the next center with the entire physical footprint clear of walls and other blobs, deterministic closest legal placement, exact tangency handling, radius, pulse and guide dimensions are implementation choices. [Protected-spawn handoff](../../docs/handoffs/2026-12-19-blobquake-protected-spawn.md) and [first-turn correction](../../docs/handoffs/2026-12-19-blobquake-short-guide-spectacle.md#dated-correction--2026-12-19-first-trajectory-change-only).

## Aim guide, table framing and landscape — 20 December 2026

Authority for MP3D-024 is the owner's direct requests in PM chat `01a28e41-4bb3-7fb2-a4c0-ec80e3848fb1`, recorded through `record-blobquake-slim-rails-landscape`.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-024 | Confirmed decision | Extend the active aim-dot guide by 50% relative to the protected-spawn version, retaining power and first-turn cues. At a direction change, remove the arrow and oversized turn dot. Maximize the table's usable visual width, make its edges thinner and improve the landscape play layout so the table is useful at that orientation. The existing physical board, shot and protected-spawn rules remain applicable. |

The earlier local landscape experiment used a left-to-right camera and right-side HUD, superseded by MP3D-026. Exact rail and camera fit tuning remain provisional. [Aim corrections](../../docs/handoffs/2026-12-19-blobquake-protected-spawn.md), [full-width correction](../../docs/handoffs/2026-12-19-blobquake-jewel-lighting.md), [slim-rails/landscape handoff](../../docs/handoffs/2026-12-20-blobquake-slim-rails-landscape.md).

## Subtle Ultimate shooting-circle protection — 20 December 2026

Authority for MP3D-025 is the owner's direct feedback in PM chat `01a28e41-4bb3-7fb2-a4c0-ec80e3848fb1`, recorded through `record-blobquake-ultimate-circle`. The owner wants the Ultimate to feel rewarding and avoid punishing the player through its random blast aftermath.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-025 | Confirmed decision | During the Ultimate Blobquake, the protected shooting circle subtly repels nearby blobs, helping keep the launch area clear without an evident visual cue. The physical Ultimate and score rule (MP3D-015), settling and legal-placement loss rule (MP3D-023) remain in effect. |

The accepted local implementation uses bounded velocity steering, gated by actual blast contact while the wave travels and available for late rebounds/chains after wave completion. Its tuning is provisional, and a legal fit is still required for the next spawn. [Ultimate-circle handoff](../../docs/handoffs/2026-12-20-blobquake-ultimate-circle-repulsion.md).

## Upright layout in every orientation — 20 December 2026

Authority for MP3D-026 is the owner's direct confirmation in PM chat `01a28e41-4bb3-7fb2-a4c0-ec80e3848fb1`, recorded through `record-blobquake-upright-layout`.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-026 | Confirmed decision | Keep the portrait layout in landscape too. Use upright table framing, bottom-to-top shooting and a stacked HUD in every orientation. This supersedes the provisional horizontal camera/right-side HUD under MP3D-024. Its guide, thin rail and table-width directions remain, along with MP3D-025 Ultimate protection. |

Local technical acceptance is documented in the [upright-layout correction](../../docs/handoffs/2026-12-20-blobquake-slim-rails-landscape.md#dated-correction--2026-12-20-upright-layout-in-every-orientation). Exact responsive column sizing remains provisional.

## Weighted next creature — 20 December 2026

Authority for MP3D-027 is the owner's direct confirmation in PM chat `01a28e41-4bb3-7fb2-a4c0-ec80e3848fb1`, recorded through `record-blobquake-weighted-next`.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-027 | Confirmed decision | Larger eligible NEXT creature tiers have progressively lower base odds, gently flattened by each Ultimate under MP3D-061. Levels 9–11 (internal values 512, 1024 and 2048) can only be formed through merging. Retain the startup value 2, exclusion of the highest unlocked tier, preview timing, discovery/reset, legal placement and Ultimate rules. |

The accepted local implementation uses relative weights `[24, 20, 16, 13, 10, 8, 6, 3]` for eligible levels 1–8, renormalized over the unlocked lower-tier subset. These exact weights are PM prototype tuning awaiting owner assessment. [Game source](../src/game.js), [test source](../test/game.test.js).

## Plum & Lime palette — 20 December 2026

Authority for MP3D-028 is the owner's approval in Blobquake Art Director chat `01a2934e-9bc0-73b2-b8ad-fce517b6c63f` on 20 December 2026, reported by the Art Director in decision `1eb357b0-4dff-4b78-bb9e-6df19ee3d148` and conveyed through PM assignment `record-blobquake-plum-lime-palette`.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-028 | Confirmed decision | Use the Plum & Lime palette `#221331` / `#7540F5` / `#D6FA4A` for the UI, background and table. Exact application and mockup layout were initially proposals, followed by the Sticker Preview #4 selection in MP3D-033. The character lineup was subsequently approved in MP3D-035. |

The visually reviewed concept-only reference is `C:/Users/Salam/.codex/generated_images/01a2934e-9bc0-73b2-b8ad-fce517b6c63f/exec-b5cffb2a-7e5f-4689-8ded-5fb5babc30dd.png`. The owner subsequently selected Sticker Preview #4 for implementation (MP3D-033).

## Achievement stars and table unlocks — 20 December 2026

Authority for MP3D-029 is the owner's direct approval in PM chat `01a28e41-4bb3-7fb2-a4c0-ec80e3848fb1`, recorded through `record-blobquake-achievement-stars`.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-029 | Superseded by MP3D-032 | Achievement milestones earn permanent stars across runs. Increasing the total automatically unlocks tables. Stars are cumulative and do not need to be spent. |

**Historical proposal:** Classic, Crystal, Capsule, Hourglass, Butterfly, Volcano, Pinball and Infinity were proposed for mockup review. The table list and unlock thresholds remain open under MP3D-032.

## Cosmetic coins — 20 December 2026

Authority for MP3D-030 is the owner's direct approval in PM chat `01a28e41-4bb3-7fb2-a4c0-ec80e3848fb1`, recorded through `record-blobquake-cosmetic-coins`.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-030 | Superseded by MP3D-032 | Stars retain their cumulative, automatic table-unlock role under MP3D-029. Coins are spendable for cosmetics. |

**Historical proposals:** cosmetic catalog, coin payouts, prices, claim flow and end-of-run rewards are retired from scope under MP3D-032. Table thresholds remain open.

## Exclusive achievement cosmetics — 20 December 2026

Authority for MP3D-031 is the owner's direct approval in PM chat `01a28e41-4bb3-7fb2-a4c0-ec80e3848fb1`, recorded through `record-blobquake-exclusive-cosmetics`.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-031 | Superseded by MP3D-032 | Include permanent achievement-only cosmetics as prestige rewards. These exclusives are unavailable for purchase. Cumulative star table unlocks (MP3D-029) and spendable coins for purchasable cosmetics (MP3D-030) remain. |

Historical design targets, retired from current scope:

| Achievement target | Exclusive cosmetic |
| --- | --- |
| 30 stars | Golden slime trail |
| 45 stars | Supernova merge effect |
| 60 stars | Legendary animated table theme |
| First Ultimate | Cosmic trail |

The shop and achievement-cosmetic proposals are retired under MP3D-032.

## Achievement XP and player level — 20 December 2026

Authority for MP3D-032 is the owner's direct confirmation in PM chat `01a28e41-4bb3-7fb2-a4c0-ec80e3848fb1`, recorded through `record-blobquake-player-xp-and-sticker`.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-032 | Confirmed decision, level-based board rewards superseded by MP3D-067 | Achievements award XP that grows the persistent player level across runs. New tables automatically unlock at certain player levels. Progression rewards are tables only. This supersedes MP3D-029–031, retiring stars, coins, shop and cosmetic rewards including achievement exclusives. Character discovery, run score and in-run evolution progression remain separate and unchanged. |

The initial approval did not authorize implementation. The subsequent owner approval of the concrete progression and table plan is recorded in MP3D-034.

## Sticker Preview #4 — 20 December 2026

Authority for MP3D-033 is the owner's direct selection and instruction “this one. implement” in Creative Manager chat `01a28e72-50d6-7dc2-87dc-c9695f9df9f8`, reported in completion `e57e3a0b-bcfd-485b-acb8-1f8052a18f1c`.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-033 | Confirmed decision | Use the selected Sticker Preview #4 for the local Plum & Lime UI and arena. Preserve the actual game rules and creature discovery tracker. |

The selected mockup was implemented and technically accepted for local owner playtest. Its discovery bar reflects permanent creature discoveries, separate from player XP. The gauge was initially decorative and subsequently became active under MP3D-036. [Sticker-preview handoff and reference](../../docs/handoffs/2026-12-20-blobquake-sticker-preview.md).

## Player XP and table plan — 20 December 2026

Authority for MP3D-034 is the owner's direct approval “its fine for now. implement” in PM chat `01a28e41-4bb3-7fb2-a4c0-ec80e3848fb1`, recorded through `record-blobquake-player-xp-tables-and-roster`.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-034 | Confirmed initial plan, XP curve and catalog scope superseded by MP3D-055 | Implement the original 60 one-time achievements awarding 6000 XP, 20 cumulative player levels and eight automatically unlocked tables. XP and levels advance automatically; table unlocks remain the only progression reward under MP3D-032. The original achievement IDs, awards and level-based unlock order remain; MP3D-055 revises the level thresholds and expands the one-time catalog. |

Original approved cumulative XP thresholds for levels 1–20 (historical, superseded by MP3D-055): **0, 50, 125, 225, 325, 450, 575, 725, 875, 1050, 1225, 1425, 1625, 1850, 2075, 2325, 2600, 2900, 3200, 3500**.

| Table | Unlock level |
| --- | ---: |
| Classic | 1 |
| Crystal | 2 |
| Capsule | 4 |
| Hourglass | 6 |
| Butterfly | 9 |
| Volcano | 12 |
| Pinball | 16 |
| Infinity | 20 |

The approved achievement catalog/awards are defined in [progression.js](../src/progression.js) and table implementation in [arenas.js](../src/arenas.js). This is an accepted local implementation awaiting owner feel, physical-device and long-run validation.

## Approved creature roster — 20 December 2026

Authority for MP3D-035 is the owner's approval “i like them. update them in-game.” in Art Director chat `01a2934e-9bc0-73b2-b8ad-fce517b6c63f`, conveyed via the [approved roster handoff](../../docs/handoffs/2026-12-20-blobquake-approved-blob-roster.md).

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-035 | Confirmed decision | Use the approved [eleven-creature lineup](references/Blobquake-approved-roster-2026-12-20.png) in left-to-right tier order (values 2–2048), preserving hidden values, distinct personalities/reactions, hairless elastic bodies and the merge-only last three. The approved lineup supersedes earlier provisional color/personality mappings. |

The local [roster.js](../src/roster.js) maps the order to lime, mint, lavender, electric violet, orchid, berry-plum, citron, emerald, opal, smoked plum and cosmic purple, with personalities excitable, sarcastic, nervous, chaotic, bashful, boisterous, grumpy, scheming, dreamy, deadpan and theatrical. Internal names remain. Shaders and small-scale expression stylization are implementation choices. The reference SHA-256 is `D8D5916DC5105D5442E7727E3016159C4A9F6C1F2963D8C58A07E9A92E90DFCD`.

## Style Pressure — 20 December 2026

Authority for MP3D-036 is the owner's approval of option B and instruction “i like B. let's drop back to x1.4 after the explosion. implement” in Creative Manager chat `01a28e72-50d6-7dc2-87dc-c9695f9df9f8`, conveyed via the [Style Pressure handoff](../../docs/handoffs/2026-12-20-blobquake-style-pressure.md).

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-036 | Confirmed decision, full-charge effect superseded by MP3D-043 | Style Pressure adds five score-multiplier increments of ×0.2 up to ×2. A bank merge gains one level, each extra merge gains one, ordinary single merge holds and a miss loses one. No time decay. The original full-charge effect armed the next shot for a pull-in then explosion at first blob contact. Discharge drops the meter to ×1.4. Physical merge values and separate XP/discovery progression are retained. |

For the earlier accepted local playtest, the shot's launch multiplier applied to actual merges including Ultimate, with rounding per merge, and a blast could not recharge itself. Pull/wave timing and impulse belonged to that implementation. The full-charge effect was subsequently replaced by MP3D-043; launch multiplier and discharge remain.

## Smooth blobs and size-scaled light — 20 December 2026

Authority for MP3D-037 is the owner's direct feedback in Art Director chat `01a2934e-9bc0-73b2-b8ad-fce517b6c63f` on 20 December 2026, reported in acceptance `77d5b2ee-dd4e-4ff7-ba8f-6ff1e7ce0e20` and conveyed through `record-blobquake-smooth-glow-and-merge-performance`.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-037 | Confirmed decision | Remove decorative spots from the approved blob roster and make the jelly emit more light. Larger blobs emit stronger light and stronger floor glow. Preserve the approved lineup, expressions, rolling behavior and continuous material finishes. |

The local smooth/glow refinement was accepted for owner playtest. Exact intensity, glow radius/material and optical finish are implementation choices. [Roster handoff, smooth-surface addendum](../../docs/handoffs/2026-12-20-blobquake-approved-blob-roster.md#2026-12-20-smooth-surface-and-size-scaled-light).

## Tracker and NEXT body sizing — 20 December 2026

Authority for MP3D-038 is the owner's direct approval in Art Director chat `01a2934e-9bc0-73b2-b8ad-fce517b6c63f` on 20 December 2026, reported in acceptance `664df3cb-af74-4c88-83f7-5550c07d4744` and conveyed through `record-blobquake-hud-scale`.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-038 | Confirmed decision | The evolution tracker should show progressively larger creatures by tier. The first NEXT preview should show the creature at its actual in-game body size; second is compact under MP3D-065. Discovery state and NEXT eligibility remain governed by MP3D-016/017/027. On 21 December the owner via AD completion `3ccae200-2e4a-4a0b-861d-6d5e424ad72b` requested “AND NEXT DONT LOOK LIKE THE ONES IN GAME, ESPECIALLY THE COLOR”, and supplied a tracker screenshot. Match the actual game render colors and appearance in both NEXT and tracker portraits. Observed local implementation also shares the portraits with the report: baked upright idle 3D renders for base and six-Ultimate stages, interpolated by growth curve through stage six, original projected size retained; the earlier neutral undiscovered silhouettes were superseded by MP3D-016's grayscale/lock refinement. Exact snapshot/lighting/blend are provisional. [Game-matched portraits](../../docs/handoffs/2026-12-21-blobquake-game-matched-portraits.md). |

The accepted local implementation measures the projected body at the nominal centered shooting origin of the selected arena, since the displaced legal launch position cannot be known before settling. Sticker border and floor glow are excluded. Tracker compression, responsive reserve and sizing method are implementation choices. [Roster handoff, HUD-scale addendum](../../docs/handoffs/2026-12-20-blobquake-approved-blob-roster.md#2026-12-20-tier-scaled-tracker-and-actual-size-next).

## Squish logo — 20 December 2026

Authority for MP3D-039 is the owner's selection “i like 3 as it is. lets use it” in Art Director chat `01a2934e-9bc0-73b2-b8ad-fce517b6c63f`, conveyed in acceptance `4d1a7812-905b-4f99-a1d7-b2a16815cc50` and PM assignment `record-blobquake-dense-performance-and-squish`.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-039 | Historical — superseded by 22 December title/logo selection | Use the second-round #3 Squish logo as selected for Blobquake, preserving its original artwork. |

The approved [master PNG](references/Blobquake-Squish-approved.png) has SHA-256 `5D71D9BD7FF12D2C528748BA9508B8B77A045B07F0939927E66901EFB86CA41E`. The local implementation uses a proportional 374×467 display image and responsive score/control placement. [Squish logo handoff](../../docs/handoffs/2026-12-20-blobquake-squish-logo.md).

## Table-first fit and Echo background — 20 December 2026

Authority for MP3D-040 is the owner's direct PM chat request “i feel like the game table should be as big as the canvas allows. its the main focus of the game, i want it to use all space available” and subsequent clarification rejecting the changed viewpoint: “i simply wanted to increase it in size as we had usable spaces on the edges”. Authority for MP3D-041 is the owner's “i like this one” selecting option #1 Echo via Art Director chat `01a2934e-9bc0-73b2-b8ad-fce517b6c63f`, acceptance `33ce48b9-fea1-49f0-bf62-001ecc6d312c`.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-040 | Confirmed decision | Enlarge the table within the available canvas, keeping its original 30° tilt from vertical and 27° field of view. Refines MP3D-024/026, retaining upright layout in every orientation and existing physical geometry and gameplay. |
| MP3D-041 | Confirmed decision | Use the selected static Echo #1 background, a plum gradient with subtle embossed rings. Retains the MP3D-028 palette. |

The adaptive perspective/lens was a local experiment rejected by the owner. The PM accepted the corrected fixed-angle implementation for local playtest. Responsive HUD spacing and gauge placement remain implementation choices. [Table-first fit handoff, final correction](../../docs/handoffs/2026-12-20-blobquake-table-first-fit.md#correction--2026-12-20-restore-original-viewing-angle-and-enlarge-only). The local Echo CSS substitution implements the selected appearance. [Echo background handoff](../../docs/handoffs/2026-12-20-blobquake-echo-background.md).

## Twin Elbows gauge — 20 December 2026

Authority for MP3D-042 is the owner's selection of column A, “twin elbows, implement it”, in Creative Manager chat `01a28e72-50d6-7dc2-87dc-c9695f9df9f8`, conveyed in acceptance `cc604654-2087-4a54-a326-e5b4eabb397d`.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-042 | Confirmed decision | Use the Twin Elbows design for the Style Pressure gauge, with two glass pipes bending into separate fittings on the table's upper rail. Retain the approved Style Pressure behavior (MP3D-036). |

The local implementation fits the gauge to each arena's projected rail and available headroom. Ornament materials, scale, socket seating and exact animation treatment are implementation choices. [Twin Elbows handoff](../../docs/handoffs/2026-12-20-blobquake-twin-elbows.md).

## Wild Blob and deferred power-ups — 20 December 2026

Authority for MP3D-043 is the owner's direct PM chat decision “hmm i like the powerups ideas, we will use them later. but for this, lets do wild blob. we will use the powerups later, either bought or found during gameplay”.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-043 | Confirmed decision | Replace the full-meter pull/blast of MP3D-036 with Wild Blob. At full charge the next shooter acts as a wild match at its first eligible actual creature contact (2–1024). Quasar (2048) rebounds physically without consuming Wild; it remains active until an eligible match or settlement. Merge at the eligible contacted creature's tier, retaining ordinary growth, scoring and chains including genuine Quasar-pair Ultimate. Preserve Style Pressure charging, the shot's locked ×2 multiplier and successful discharge to ×1.4. |

**Earlier implementation:** Wild retained its underlying weighted tier, size, legal placement and locked NEXT until contact, including direct Quasar (Ultimate at ×2). On 21 December the owner refined MP3D-043 in PM chat: “THE JOKER SHOULD NOT BE ABLE TO MERGE THE LARGEST BLOB, IT MAKES IT TOO EASY. IT SHOULD BOUNCE FROM IT, BUT STAYING AS JOKER UNTIL IT HITS SOMETHING VIABLE”. Current Quasar contacts are ordinary mass-weighted rebounds, even repeated contacts, retaining full Wild/charge and locked shot points until real eligible contact. First real contact still ends pre-contact bank eligibility; ordinary miss on settlement remains. Genuine Quasar pairs, including one created by a valid Nimbus match, still trigger Ultimate and board advancement. [Joker Quasar rebound handoff](../../docs/handoffs/2026-12-21-blobquake-joker-quasar-rebound.md). Its visual rainbow sheen and halo, target-tier growth interpretation, and miss behavior (ordinary shooter remains, one-step penalty to ×1.8) are implementation choices for playtest. The separate pull/wave effect is retired; ordinary merge-generated waves and XP remain. [Wild Blob handoff](../../docs/handoffs/2026-12-20-blobquake-wild-blob.md).

**Deferred ideas:** Black Hole, Magnetic Storm, Ghost Shot, Second Chance and Evolution Pulse. Buying or finding power-ups during gameplay is a future direction. Mechanics, acquisition, economy and any store design await later decisions and implementation authorization.

## Six animated Style Pressure states — 20 December 2026

Authority for MP3D-044 is the owner's approval “i like it. lets implement all 6 pressure levels with the animations you suggested.” in Creative Manager chat `01a28e72-50d6-7dc2-87dc-c9695f9df9f8`, conveyed in acceptance `618988dd-602e-4815-9265-f9d934e4055e`.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-044 | Confirmed decision | Animate all six existing Style Pressure levels (×1.0, ×1.2, ×1.4, ×1.6, ×1.8, ×2.0) in the approved Twin Elbows gauge: progressive liquid fill, large jelly bubbles at ×1.6, fitting rattle and steam at ×1.8, a stronger single burst on entering ×2 then a glowing idle pulse. Wild match releases pressure to ×1.4; a miss drains it more slowly. Preserve MP3D-036/042/043 gameplay and score behavior. |

The approved [six-state reference](<C:/Users/Salam/.codex/generated_images/01a28e72-50d6-7dc2-87dc-c9695f9df9f8/exec-c1285b32-5b39-40fe-9bac-b4b3d9c73df7.png>) has SHA-256 `8556C108BD9B5779419D252DB461055B05888F9158FC29FA228FDEE277762C44`. Exact timing, motion amplitudes and rendering are implementation tuning. [Pressure animation handoff](../../docs/handoffs/2026-12-20-blobquake-pressure-animation.md).

## Natural chain feel, precision and jelly personality — 20 December 2026

Authority for MP3D-045 is the owner's instruction “i agree, B as the foundation, supported by A, with C providing the personality. lets implement this and see how it feels” in Art Director chat `01a2934e-9bc0-73b2-b8ad-fce517b6c63f`, conveyed in acceptance `5f2ea3d8-1d0f-4415-88c8-c62a3f20c766`.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-045 | Confirmed playtest direction | Favor natural physical chain opportunities (B), supported by intentional precision (A) and expressive elastic jelly (C). Retain soft placement and use bounded merge follow-through, modest ordinary waves, firm directional cuts and elastic recoil. Preserve real collisions, the Wild/Ultimate rules and actual progression/score behavior. |

Exact strength, rotation, reach and recoil settings are provisional. Controlled matched fixtures establish new opportunities; sustained balance and owner feel remain open. [Chain-feel handoff](../../docs/handoffs/2026-12-20-blobquake-chain-feel.md).

## Pressure idle motion and Wild Blob reveal — 20 December 2026

Authority for MP3D-046 is the owner's feedback “underwhelming, needs more animation even while idling for the different states. also, when it fills, an animation must make it clear that the joker blob is a result of the player filling the meter” in Creative Manager chat `01a28e72-50d6-7dc2-87dc-c9695f9df9f8`, conveyed in acceptance `ccd6a72e-e81a-470c-8443-f9d78de76c26`.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-046 | Confirmed decision | Strengthen idle motion across all six pressure states and clearly link the full gauge to the earned rainbow Wild Blob (referred to as Joker in the owner's feedback) using a visible transfer animation. Retain the mechanics and scoring in MP3D-042–045. |

The accepted local implementation waits for the actual shooter, sends twin visual trails from the dial along the rails, and marks arrival with a colored impact ring and squash. A quick aim reveals Wild immediately and accelerates remaining travel without delaying input. Exact paths, effects and timing are implementation choices. [Wild transfer handoff](../../docs/handoffs/2026-12-20-blobquake-wild-transfer.md).

## Player motivation — 20 December 2026

Authority for MP3D-047 is the owner's agreement “E supported by A and B” and request “relay all this to the project manager and lets start to plan”, via Art Director chat `01a2934e-9bc0-73b2-b8ad-fce517b6c63f`, decision `ff9df49e-db00-4542-a92a-46c4899c0933`.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-047 | Confirmed experience goal | Desired player memory: “You should have seen the chain reaction I just caused!” (E), supported by tactile satisfaction (A) and comedy (B). Recognizable player setup and surprising outcome, with calm → anticipation → impact → surprise → satisfaction → calm. |

The [player motivation plan](PLAYER-MOTIVATION.md) is a proposal for validating the goal. The P0–P4 roadmap, ownership and gates await approval. MP3D-045 remains the confirmed chain-feel playtest direction.

## Springy pressure dial — 20 December 2026

Authority for MP3D-048 is the owner's feedback “awesome, but also the meter, should jump in a more fun way. in idle and in increasing animation” in Creative Manager chat `01a28e72-50d6-7dc2-87dc-c9695f9df9f8`, conveyed in acceptance `6d1d2ac6-fda8-4533-80ed-3baaedc55b31`.

Later the same day the owner refined the idle motion in that chat: “idle hops are too much, especially on lower levels”, conveyed in acceptance `f28677ea-ef03-4bd4-b450-8c9a46d28ae1`.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-048 | Confirmed decision, refined 20 December | Give the pressure dial playful jumping animation at idle and when pressure increases. Keep idle motion calmer across the six levels, especially the lower levels, while retaining the two-stage gain bounce. Preserve the Twin Elbows rail mounts, Wild reveal and existing meter/score behavior. |

The original [dial bounce implementation](../../docs/handoffs/2026-12-20-blobquake-dial-bounce.md) is historical evidence. The accepted local [quieter idle refinement](../../docs/handoffs/2026-12-20-blobquake-calm-idle.md) reduces idle hop, needle flick and rebound and lengthens the pauses. Amplitudes, rhythm and exact timing remain artistic choices for owner playtest.

## Ultimate table tip — 20 December 2026

Authority for MP3D-049 is the owner's direct PM chat request “ultimate blast should end with the table flipping forward a bit, to send the blobs towards the end of the table (opposite of circle)”, recorded in PM assignment `cac58075-ed34-4842-9e9b-5fbe79479fbc`.

Later the same day the owner clarified “tilt too early. do it after the schoickwave moves are done”, recorded in PM assignment `1f82b306-2cca-4e1e-8497-4f1662beeaca`. On 21 December the owner requested “on ultimate merge, make the table tilt a bit stronger” in the PM chat.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-049 | Confirmed decision, refined 20–21 December | Finish an Ultimate blast with a forward tilt of the table, strengthened on 21 December, only after all shockwave-driven motion and follow-on waves/chains have settled. Surviving blobs roll physically downhill toward the far end, away from the shooting circle. The table returns level and settles again before spawning (now before automatic board advance under MP3D-064). Retain the Ultimate award, natural contacts/chains, Wild eligibility and subtle circle protection (MP3D-015/025/043/045). |

The accepted timing correction waits for the ordinary physical settlement gate, including 27 uninterrupted quiet simulation steps after all motion and waves, then starts the pending tilt. A second settlement gate follows the return to level. Current peak pitch is 8.182° (formerly 6.923°), with normalized downhill acceleration 8.35 (formerly 7.8), unchanged 1.05 s duration and 3.8 speed cap. Exact tuning, overlapping-wave handling and pitch-only zoom remain provisional. See the [21 December addendum](../../docs/handoffs/2026-12-20-blobquake-ultimate-table-tip.md#2026-12-21--stronger-ultimate-table-tilt-mp3d-049). The original upright 30°/27° viewpoint is restored exactly at level. The earlier immediate post-wave timing remains historical in the [same handoff, dated correction](../../docs/handoffs/2026-12-20-blobquake-ultimate-table-tip.md#timing-correction--2026-12-20-wait-for-complete-physical-settlement).

## Presentation-only spectacle — 20 December 2026

Authority for MP3D-050 is the owner's direct PM chat request “lets improve the overall feel, animations and feedback. i want more spectacle, havoc. dont change the gameplay, just the presentation”, recorded in PM assignment `f78727fd-77f5-4e4b-a42b-9019d0d384ef`.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-050 | Confirmed decision | Improve gameplay feel through more expressive audiovisual presentation, animations, feedback and spectacle, while preserving all gameplay rules, physics, input, scoring and progression. |

The accepted local Havoc pass includes actual-event release/contact/rail feedback, colorful merge accents, elastic visual recoil, award clarity and expanded audio cues. Exact art, sound, effect intensity and timing are provisional owner-playtest choices. [Presentation Havoc handoff](../../docs/handoffs/2026-12-20-blobquake-presentation-havoc.md). The separate motivation roadmap remains proposed.

## Flow shots, style feedback and liquid sounds — 21 December 2026

Authority for MP3D-051/052 is the owner's PM chat direction “i want to be able to shoot a blob before they stopped moving. make it with pulsing alpha so its clear it doesnt interact with the moving ones”, confirming “On release — shoot immediately and hit moving blobs”, and requesting larger ordinary/especially juicy merge splashes, chunky blobby score/style typography and visible style feats melting into the meter. Flow implementation authority is recorded in assignment `76dd5aea-7448-4446-b867-715194455ce8`. MP3D-053 is the separate owner request to Sound Manager `01a29946-b0b9-7580-83b6-126535c61ad8` for wetter, more satisfying roll, impact, merge and related sounds, reported in its handoff.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-051 | Confirmed decision | Permit a player to aim the translucent pulsing nonphysical next shooter during ordinary motion, then release immediately as a physical blob that can hit moving blobs. Refines MP3D-003/023 settled-only launch timing. Retain the protected launch circle, actual legal placement, locked NEXT, normal settled loss and special Wild/Ultimate protection. |
| MP3D-052 | Confirmed decision, ordinary spray superseded by MP3D-054 | Originally requested larger ordinary and especially merge splashes, chunky blobby score/style typography and visible style feats melting into the pressure meter. MP3D-054 now quiets both travel and ordinary non-merge impact droplets in proportion to source radius. Merge/wave emphasis, typography, feats and actual scoring rules remain. Further unapproved eye-candy suggestions remain proposals. |
| MP3D-053 | Confirmed direction, refined 21 December | Make gameplay audio wetter and more satisfying. The owner preferred recorded 1/4/5/7 for trial. Quieten rolling, scale merge splashes, raise chain pitch, give Ultimate a deep liquid explosion and use real liquid cues for pressure/Wild, shooter/ghost appearance, waves, near misses, loss warning/rescue, black-hole finale and restart. Use the recorded meter glug varied by pitch/volume, quieter hiss with visible steam, and a rising anticipation cue when full. Wild travel/reveal and spending have distinct cues. Pull and scared shivers remain silent; visual shiver continues under MP3D-056. Reward and detail liquid cues include discovery, XP progression, style banners, finishing tilt, score reels, menus, boards, wave contacts and Ultimate growth (see 21 December refinement below). Final sound acceptance remains open. |

**Observed flow implementation:** a single ghost is offered after the first actual physics tick when legal space exists, pulses at .35–.51 alpha and has no physical body and consumes no random draw before release. It can relocate to the current legal position as blockers move; release revalidates the footprint, with same-tick duplicate rejection and no queue. The private guide predicts moving blobs and ordinary waves. Transient blockage waits for settlement, a valid held drag can carry through settlement, and an unresolved Wild shot or Ultimate wave/guard/tilt defers flow. New accepted release closes the preceding score/achievement window, applies a previous miss debit if due, locks the new multiplier and attributes subsequent real merges/XP/chain credit to the newest shot; an earlier wave can continue without restoring its expired window. This attribution, alpha, refresh timing and exact safety handling are provisional playtest interpretations. [Flow shots and style handoff](../../docs/handoffs/2026-12-21-blobquake-flow-shots-and-style.md).

The style pass uses local DynaPuff and larger wet crowns/drops, with BANK SHOT / CHAIN MERGE letters melting into the dial on actual charge gains. The numeric multiplier reflects the model immediately while the animation follows. Earlier synthesized audio refinements are recorded in the [liquid sounds handoff](../../docs/handoffs/2026-12-21-blobquake-sound.md). The latest owner direction via Sound Manager `01a29946-b0b9-7580-83b6-126535c61ad8` prefers recorded audition cues 1/4/5/7, then requests quieter rolling, larger size-scaled splash, increasing chain pitch and deep liquid Ultimate aftermath. The local recording trial uses rolling −3 dB, seven rising notes capped at an octave with shot reset, size-scaled Jell-O layer and a 2.86 s stereo Ultimate surge. Mapping, timing, pitch, sample processing and mix are implementation choices. [Recorded jelly handoff with crescendo and Ultimate refinements](../../docs/handoffs/2026-12-21-blobquake-recordings.md). Owner listening remains open. The motivation roadmap remains proposed.

## Liquid fusion, elastic reactions and odometer — 21 December 2026

Authority for MP3D-054 is the owner's PM chat approval “do these” quoting liquid fusion (sticky bridge before burst), elastic cushions (local compression and ripple), chain lighting (growing arena light and Echo ripples), near-miss flinch and relaxation, along with a spectacular odometer score, less airborne travel splash and lingering wet floor drops. Implementation authority is recorded in assignment `9bd24c48-b65d-4c94-931a-f09feb9adf8e`.

Later the same day the owner clarified “still too many and too big drops when not merging (travelling or hitting other color blob). tone it down. the size and number of blobs should be proportional to blob size”, recorded in owner follow-up `11d24b41-378c-4c74-a989-3b5804ba5db0`.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-054 | Confirmed decision, refined 21 December | Add a sticky liquid bridge before the visual merge burst, local elastic cushion compression with ripple, escalating selective chain lighting/Echo ripples, near-miss flinch and relaxation, an expressive odometer score and lingering wet floor drops. Reduce size/count of travel and non-merge droplets proportionally to source radius. Reserve broad board lighting for larger matches and chains, with a smaller local effect for small matches. Presentation only; preserve rapid release, real score, physics and progression. |

Observed local tuning uses retained source lobes and a .22 s bridge with visual burst at .095 s while real merge/wave/score happens immediately. Cushion response follows actual rail contacts, and near-miss reaction is based on actual positive swept clearance. Reels retarget to the exact score and wet drops flatten on landing into translucent floor marks. The latest correction scales ordinary travel rate, contact expected count and drop radii by actual source radius, with stochastic spacing/count and smaller launch velocities/opacity. Wet dwell, merge deposits and wave droplets retain their earlier treatment. Exact visual tuning is provisional. [Dated proportional-droplet correction](../../docs/handoffs/2026-12-21-blobquake-liquid-fusion-odometer.md#2026-12-21-correction--proportional-ordinary-droplets).

Later the owner said “the large light under the board when matching - it happens on every match, it should happen less often, or smaller effect for smaller matches”. The accepted local correction has no broad felt/fill illumination or Echo ripple for 4/8/16 single and double merges, smaller local pools, ramping broad light at 32+ and third-plus chain, and full Ultimate. Exact thresholds, intensity and falloff remain provisional. Physical wave radii and other effects are retained. [Selective merge light handoff](../../docs/handoffs/2026-12-21-blobquake-selective-merge-light.md).

## Slower achievement XP and board milestones — 21 December 2026

Authority for MP3D-055 is the owner's PM chat direction to slow progression, aim for Infinity in “25–40 runs” for solid play, “include specific map achievements, like get 50k score on a specific map, etc”, and “Recalculate levels, keep XP, achievements and unlocked boards”; recorded in assignment `8488b799-3c32-4639-9b8b-b5695983c52c`.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-055 | Historical — superseded by MP3D-067/068 | Extend persistent player-level pacing, targeting Infinity after roughly 25–40 solid runs. Add board-specific score achievements and recalculate levels while retaining existing earned XP, achievements and unlocked boards. Preserve eight automatic level-based board unlocks, with tables the only progression reward. |

**Observed implementation, PM tuning:** 20 cumulative levels at 0/125/1200/3000/4000/4850/5550/6200/6850/7450/8050/8700/9300/9900/10500/11100/11800/12600/13400/14200 XP. Original 60 achievements/6000 XP retained. Each board adds three one-time best-score goals at 5k/25k/50k (25/50/100 XP, 24 awards/1400 XP). Three independent qualifying-run series (25 merges, five physical waves, a 2+ merge shot) earn one count per qualifying run; staggered checkpoints 1/4/…46, 2/5/…47 and 3/6/…48 each grant 300 XP once (48 awards/14,400 XP). Total 132 achievements, 21,800 possible XP. The board order/unlock levels in MP3D-034 remain. [Progression source](../src/progression.js), [arenas](../src/arenas.js).

The historical v2 save schema preserved the original storage key, legacy XP/IDs/bests and grandfathered board access/selection even when the new level is lower. Previously saved score bests backfill new eligible achievements once, silently; qualifying-run counters begin now. Bank achievement credit now follows actual unspent rebounds of the merging body with a contact latch, preserving previous awards and gameplay/style scoring. Exact thresholds, awards and bookkeeping tuning are PM implementation choices pending owner pacing assessment. [Paced-XP handoff](../../docs/handoffs/2026-12-21-blobquake-paced-xp-board-milestones.md).

**Earlier board selector feedback:** owner via Art Director decision `87b96a62-c96a-4c9c-bc37-bae933113dcf` said “i like it, but i feel like the place for board selector is not inside the achievements.” Separate navigation superseded shared-tab exploration. The subsequent approved Stack selection and independent screens are recorded under MP3D-057; the [earlier HTML exploration](../../tmp/echo-boards/Blobquake-Boards.html) remains historical.

## Living jelly idle and separate Board/Achievements UI — 21 December 2026

Authority for MP3D-056 is the owner's PM chat feedback “what i dont like is that they dont have an idle animation, so they are static, then they react suddenly, then they stop suddenly again”, recorded in assignment `0e550344-afe4-42d3-a6c1-c60eb27e94bf`. Authority for MP3D-057 is the owner's confirmation “i like A. lets implement it along with the new board selector and achievements UI” via Art Director chat `01a2934e-9bc0-73b2-b8ad-fce517b6c63f`, decision `fbeff9e1-7dd9-485a-b4c6-45c67b892792`.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-056 | Confirmed decision, refined 21 December | Give each blob a living idle with individual grounded breathing and asynchronous blinks. Ease smoothly into and out of reactions. An aimed-at blob shows worry/terror with short intermittent shivers and quiet gaps, power-linked escalation and relaxation when aim changes. A smaller shooter relative to a larger target causes weaker, less frequent tremors in proportion to their size difference. Retain fixed face position, resting roll pose, guide, input and physics. |
| MP3D-057 | Confirmed decision, manual board selector superseded by MP3D-067 | Use the approved Stack button A as a separate entry to board selection, with standalone board selector and Achievements UI using the approved separate-screen direction. Maintain real board availability/XP and safe switch confirmation. |

Observed living idles use independently phased visual clocks, approximate constant volume, cached expression morphs/crossfades and staged urgent face preparation during held aiming. Exact breathing/blink/reaction timing is provisional; a very short cold expression may lag while body reaction begins immediately. [Living idles handoff](../../docs/handoffs/2026-12-21-blobquake-living-idles.md).

Later the same day the owner asked in the PM chat “when aiming at a blob, can we make them worried/terrified and shaking?” The accepted local MP3D-056 refinement chooses the first reachable existing contact from the private aim solver, including direct targets beyond the visible dots, one bank, flow ghost and Wild shots. Worry escalates to terror at higher pull with grounded shiver, eases away on retarget/cancel/release and yields to actual impact/roll reactions. A rolled-away face stays rolled away. Exact 66%/57% hysteresis, one-bank limit, visual envelopes and moving-ghost refresh timing remain provisional. [Aim target reactions handoff](../../docs/handoffs/2026-12-21-blobquake-aim-target-reactions.md).

The owner then clarified “the shaking when terrified is too much and continuous. make it shake repeatedly, for short periods. if you shoot a small blob towards a large one, it should shake only a little, and less often. do this proportionally with the difference between shooter/target”. The accepted local correction uses actual launch-candidate/target physical radius ratio (ordinary, flow or Wild) for grounded brief tremors, with steady facial worry/terror in true quiet gaps. At parity, current bursts last roughly .24–.325 s and repeat about every 1.1–1.2 s. Smaller-shooter amplitude scales by ratio², frequency by ratio^.70; reverse ratio strength and rate are capped. Exact curves/limits are provisional. Release, retarget, cancel and real impacts ease or override the tremor; aim trace/guide and rules remain. [Dated intermittent-size correction](../../docs/handoffs/2026-12-21-blobquake-aim-target-reactions.md#2026-12-21--intermittent-size-scaled-shivers-mp3d-056-follow-up).

The local Stack UI follows [Buttons.png option A](../../tmp/echo-boards/Buttons.png) and [Separate.png](../../tmp/echo-boards/Separate.png), with live persisted new-board badges, preview independent of active board, standalone achievements, real goals and safe switch. Locked-board unlock help routes to achievable active-board goals; direct locked-board goals are labeled preview-only. Exact card styling, badge behavior and routing detail remain implementation choices. [Stack board and achievements handoff](../../docs/handoffs/2026-12-21-blobquake-stack-boards-achievements.md). Q009 resolved; owner/device feel remains open.

## Black-hole loss and image-led menus — 21 December 2026

Authority for MP3D-058 is the owner's direction via Art Director `01a2934e-9bc0-73b2-b8ad-fce517b6c63f`, decision `63a1866b-b9d0-471c-9012-5c46b7a7be0f`, to use a black hole, drain blobs into the circle before game over, strengthen near-loss animation and make board/achievement menu copy shorter and more visual.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-058 | Confirmed decision, refined 21 December | Make near-loss warning more expressive and show a detailed 3D liquid suction of all blobs into the launch circle after true blocked loss, before game-over overlay. Use image-led, more succinct board-selection and achievement presentation, retaining safe navigation, real progression and existing loss/score rules. |

The earlier implementation used warm inward warning spirals that ease on rescue, then a violet vortex and cosmetic wet streams at true loss, with overlay after ~2.45 s (reduced motion ~.7 s). Larger board hero art, short tactics, visual score milestones and compact achievement medals preserve actual data and locked routes. [Black-hole visual goals handoff and center correction](../../docs/handoffs/2026-12-21-blobquake-black-hole-visual-goals.md).

Later the owner said “also, the game over animation is ugly. do it again, with more attention to detail”, via Art Director chat `01a2934e-9bc0-73b2-b8ad-fce517b6c63f`, completion `8cc7531e-37ae-42eb-8a0e-0ae5906d33d2`. The AD accepted a new local confirmed-loss 3D liquid suction: startled bodies bow, stretch and dissolve their faces into gel, with rounded shaded tapered necks flowing from two rim approaches, wet highlights/beads, a deep luminous well and a closing ripple. The existing overlay waits for completion. Model coordinates, final score, warning and menu rules persist. Current 2.86 s duration and ~.82 s reduced motion, route/art/timing and asynchronous expression handling remain provisional. [Liquid finale rework handoff](../../docs/handoffs/2026-12-21-blobquake-liquid-finale-rework.md).

The owner also requested three player-motivation end-screen mockups. [Endings study](../../tmp/echo-boards/Endings-2x.png) and [Last Shot exploration](../../tmp/echo-boards/Last-Shot.html) show A memorable shot (Art Director preference), B chase personal best, and C next unlock. These were unselected proposals later superseded by MP3D-062 style-led run grades; the MP3D-047 experience goal remains in effect.

**Earlier MP3D-053 cue refinement:** the owner via Sound Manager decision `97522d74-7d6d-438a-94a0-6c4318e78df0` approved seven real liquid cues including outward aim stretch. The six remaining cues are BANK SHOT/CHAIN MERGE flight suction, gain gulp, full-pressure bubbles, Wild travel, Wild materialization and real Wild contact. [Wild pressure audio handoff](../../docs/handoffs/2026-12-21-blobquake-wild-pressure-audio.md).

**Earlier MP3D-053 cue refinement:** owner via Sound Manager `01a29946-b0b9-7580-83b6-126535c61ad8`, completion `891a19c5-ff33-4ddf-b0ce-a7003b314f42`, selected real liquid sounds 2/3/4/11/12 for targeted shiver, ordinary shooter appearance, ghost availability, expanding waves and near-miss reaction, retiring pull-stretch audio. [Liquid reactions handoff](../../docs/handoffs/2026-12-21-blobquake-liquid-reactions.md).

**Silent-shiver refinement:** owner via the same Sound Manager, completion `5ebd0d5c-53e6-456d-955f-5fd69633e634`, explicitly removed the scared-shiver audio (superseding item 2 only). The pull remains silent and MP3D-056's visible tremors continue. Shooter spawn, ghost availability, expanding-wave rumble, near-miss whistle, pressure and Wild/Ultimate effects remain. [Silent shiver handoff](../../docs/handoffs/2026-12-21-blobquake-silent-shiver.md).

**Earlier meter-pipe refinement:** owner via Sound Manager `01a29946-b0b9-7580-83b6-126535c61ad8`, completion `4131359d-f63b-44a8-9b76-efff852d6cf8`, requested double glugs at each fill, a lower miss drain, pipe rumble and steam hiss. That mix was rejected by the owner. [Meter pipes handoff](../../docs/handoffs/2026-12-21-blobquake-meter-pipes.md).

**Latest recorded meter refinement:** owner via the same Sound Manager, completion `bb1e0fa8-71b2-42b3-997b-eeb3b19c3ed5`, requested one free recorded effect varied by pitch and volume. Local trial uses a 419 ms CC0 double glug from noisymichael's field recording for all five gains and lower misses. No additional full-charge splash; pipe rumble/hiss is 5 dB softer, still follows visible vent strength and Wild spend gives no drain. Exact pitches, gains, timing and balance await owner listening. [Recorded meter handoff](../../docs/handoffs/2026-12-21-blobquake-recorded-meter.md).

**Vent-hiss refinement:** the owner liked the recorded meter glug and asked for an audible hiss when steam shows, via Sound Manager `01a29946-b0b9-7580-83b6-126535c61ad8`, completion `a9497fba-118d-430d-a38a-5818531196bc`. The local mix raises hiss on prominent visible puffs, keeps faint wisps soft and fades as the vents cool. Glugs, pipe rumble, visual steam and other behavior remain. Current 20 ms smoothing and .21 soft gain ceiling are provisional listening choices. [Steam hiss handoff](../../docs/handoffs/2026-12-21-blobquake-steam-hiss.md).

**Full-meter lift refinement:** owner via the same Sound Manager, completion `ca0ed293-a791-46fc-a0e7-b20efa0c2d83`, requested quieter hiss and positive anticipation at full pressure. Current local mix lowers hiss by 4.5 dB and adds one ascending three-note phrase using the existing CC0 bottle recording after the fifth glug and before Wild reveal. Pending notes cancel on launch, pressure cancellation, Joker contact or loss. Current offsets +240/+350/+460 ms after fifth glug onset, pitches and mix remain provisional. Meter gain/drain cues, rumble, Wild and gameplay remain. [Full-meter lift handoff](../../docs/handoffs/2026-12-21-blobquake-full-meter-lift.md).

## Visible pull joystick — 21 December 2026

Authority for MP3D-059 is the owner's PM chat direction “once you pull its hard to control both direction and adjust strength. lets use something like a visible transparent joystick circle when pulling?”

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-059 | Confirmed trial direction, refined 21 December | Use a transparent pull joystick to make aiming and power adjustment easier. Start the joystick transparent and increase alpha over the duration of the hold up to the normal translucent appearance. Preserve immediate drag/release, ordinary/ghost/Wild candidate rules and legal launch geometry (MP3D-001/023/051). |

The accepted local trial anchors a translucent ring to actual pointer-down, measures power by radial screen distance and projects the opposite screen direction from the actual shooting candidate through the existing perspective. Beyond the rim power stays full while steering continues. Returning to the center dead zone cancels; release revalidates the candidate, including displaced/flow candidates. Exact 44–94 CSS px radius, dead zone, perspective mapping and style remain provisional. Edge-start rings may crop at the screen boundary. [Pull joystick handoff](../../docs/handoffs/2026-12-21-blobquake-pull-joystick.md).

Later the owner said “make joystick transparent at first, the longer the player keeps it pressed, you increase alpha.” Local correction fades the whole SVG from 0 to its normal translucent appearance using one provisional 650 ms linear timeline per press, independent of movement or power. Controls and dots respond immediately; cancel/release/hide reset the timeline and a fresh press starts at zero. [Dated hold-fade addendum](../../docs/handoffs/2026-12-21-blobquake-pull-joystick.md#2026-12-21--joystick-hold-fade-mp3d-059).

**Power-guide refinement to MP3D-021/024/059:** owner later said in PM chat “the direction dot arrow needs to show more feedback regarding the strength. also, for some reason when you point it at a wall for example, the dots color change for the section that shows the change of angle after hitting the wall. dont do that”. Make shot strength more expressive through guide size/brightness, with a travelling size pulse and steady reduced-motion presentation. Ordinary dots use the same power hue/opacity/size profile through the first trajectory change; arrows remain removed under MP3D-024, match endpoint distinct. Current scale, opacity and pulse speed are provisional. No change to solver, sampled path/limits, guide projection, target selection or rules. [Continuous power-guide handoff](../../docs/handoffs/2026-12-21-blobquake-power-guide-dots.md).

**MP3D-053 black-hole and Joker audio refinement:** owner via Sound Manager `01a29946-b0b9-7580-83b6-126535c61ad8`, completion `9787c3d0-73df-4f92-b98e-343e20d1de79`, selected remaining sounds 1–7 and stock liquid audio for Joker transformation. Recordings now follow warning/danger, relief on rescue, vortex suction, size-sensitive body slurps, final plop, falling score-panel phrase and restart splash. Joker transfer uses new rising bubble rush and bright liquid reveal. Existing Wild contact, silent aim, meter glugs and steam remain. Exact timing, cue limit, processing and gains are provisional; loss/restart, score and Wild rules remain. [Black-hole/Joker audio handoff](../../docs/handoffs/2026-12-21-blobquake-black-hole-joker-audio.md).

## Pressure multiplier placement and level badge study — 21 December 2026

Authority for MP3D-060 is the owner's PM chat request “l,ets move the score multiplier label to the meter. ask art director to show me some mockups of the level bar into a badge, with less text and smaller, on the left of the screen”. The multiplier placement was authorized for implementation and the subsequent Orbit badge choice is recorded below.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-060 | Confirmed decision | Move the score multiplier readout onto the pressure meter. Preserve actual charge timing/value, full-pressure highlight, score, Wild and existing pressure behavior (MP3D-036/042–048). |

The earlier local plate beside the dial was superseded after owner direction via Art Director `01a2934e-9bc0-73b2-b8ad-fce517b6c63f`, completion `599c17cd-d2e0-4542-907c-039f5b8b1897`: “also, move the multiplier under the actual meter, like its hanging on it. increased levels should be more colorful”. The current centered plate hangs beneath the dial via two brass links and uses six actual charge colors from plum to luminous lime/gold. Actual charge timing/value, one accessible output, rail sockets, upright camera and Wild are preserved. Exact sizing, colors and compact headroom tuning are provisional. The owner via Art Director completion `fd9ef04b-ec4e-4f59-a0de-5a6a18e6b543` subsequently requested “ALSO MAKE THE METER DIAL LARGER”. The current local face/ticks/needle and linked housing are approximately 45–46% larger in diameter, preserving the original 30°/27° upright perspective, physical table, rail sockets, six charge colors and sparse steam/audio; only necessary vertical-fit headroom and link gaps change. Exact sizing and fit tradeoff are provisional. [Larger dial](../../docs/handoffs/2026-12-21-blobquake-larger-pressure-dial.md). [Earlier handoff](../../docs/handoffs/2026-12-21-blobquake-multiplier-on-meter.md), [hanging multiplier and colors](../../docs/handoffs/2026-12-21-blobquake-hanging-multiplier-colors.md).

**Level badge study (historical concepts):** Art Director `01a2934e-9bc0-73b2-b8ad-fce517b6c63f`, completion `311805e9-3562-4c14-bb10-1db4a4e6c764`, supplied three smaller left-side badge concepts at matching Classic level 12 / 65% progress, with separate Boards entry. A Orbit (AD recommendation), B Jelly shield and C Trophy tab. [Comparison](../../tmp/echo-boards/Badge-Comparison.png), [badge check](../../tmp/echo-boards/Badge-Check.png), [adjustable study](../../tmp/echo-boards/Badge-Study.html). The owner selected A Orbit via the AD chat screenshot, then confirmed implementation was missing (“ALSO YOU DIDNT IMPLEMENT THE NEW LEVEL BADGE”). AD `01a2934e-9bc0-73b2-b8ad-fce517b6c63f` accepted the local implementation in `b0955861-d9f0-4c33-b34c-aed74f73af83`. **Earlier MP3D-057/060 refinement:** Replaced the left level strip with the selected compact Orbit badge, live level and within-level XP ring, preserving access to Achievements and actual XP/level rules. The independent Boards entry was subsequently removed under MP3D-067. Exact SVG, 48px ordinary and 38px short-landscape targets are observed implementation choices. [Orbit badge handoff](../../docs/handoffs/2026-12-21-blobquake-orbit-level-badge.md). Q010 resolved. On 22 December the owner via AD acceptance `6c1df1f5-457f-4e9e-8be0-5947731f1368` superseded the Orbit presentation: “GO BACK TO THE BAR STYLE LEVEL, BUT GO EASIER ON THE TEXTS”. Current confirmed MP3D-057/060/067 presentation uses one horizontal trophy, level numeral and lime-fill track button opening Achievements, with accessible cumulative XP. Final local reward overlay lasts 2.4 s and preserves the track rectangle; exact appearance and timing are provisional. Classic-only start, XP data and rules remain. [Simple level bar handoff and final correction](../../docs/handoffs/2026-12-22-blobquake-simple-level-bar.md#final-correction--2026-12-22).

## Ultimate evolution rewards — 21 December 2026

Authority for MP3D-061 is the owner's PM chat confirmation “no, keep wild blobs. ... after each Ultimate lets make the blobs a bit larger, but also lets add visual richness to them ... also alter 4 for each ultimate done, so its flatter. but be very fine with this, only small amounts” (option 4 was NEXT odds).

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-061 | Confirmed decision | Each real Ultimate gently increases run-local blob size, visual richness and the relative odds of larger eligible NEXT creatures. Keep Wild/meter, real collision/merge rules, locked preview and existing tier eligibility, including merge-only 512–2048. Restart clears this run-local reward progression; the automatic Ultimate tour (MP3D-064) preserves it. Persistent discovery and player XP remain. |

Observed implementation uses p = 1 − .875^count; actual radius factor 1 + .12p and .16p blend of eligible NEXT odds toward uniform (first Ultimate +1.5% radius and 2% blend), over .56 s growth. Each ordinary or Wild Ultimate counts, including simultaneous real pairs. Larger bodies may create additional physical contacts and chains. Lighting increases with gentle own-pigment body currents; Wild retains rainbow. Exact growth, odds, emission and shader contrast are provisional. [Implementation and final visual addendum](../../docs/handoffs/2026-12-21-blobquake-ultimate-evolution-pressure.md).

**MP3D-053 reward and detail audio refinements:** owner via Sound Manager `01a29946-b0b9-7580-83b6-126535c61ad8`, completions `286e9fb1-ff79-4913-ae2a-ed468c21b3e8` and `69fead66-0a06-4d3f-97e8-3da0047c84b5`, selected items 9–12, 14, 17, then 13, 21, 20, 16, 22. Real liquid cues cover discovery, achievements, level/board unlocks, escalating style banners, finishing tilt, quiet score reels, menus, board preview/switch, shockwave contacts and a shared Ultimate growth swell. Timing, grouping and gains remain provisional, silent aim/shiver and existing meter/Wild rules retained. [Reward audio](../../docs/handoffs/2026-12-21-blobquake-liquid-rewards.md), [detail audio](../../docs/handoffs/2026-12-21-blobquake-liquid-details.md).

## Style-led run grades — 21 December 2026

Authority for MP3D-062 is the owner's PM chat direction “end popup - lets rework this, where you get graded from D to S tier, we split this by style, score, blobs unlocked etc. style is the most important.”

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-062 | Confirmed decision | Replace the plain post-finale popup with overall D/C/B/A/S grade and individual style, score and distinct species × exact Ultimate-tier encounters in the run (originally base evolution count). Style has the greatest weight. Play Again remains immediately available after the existing liquid finale. MP3D-066 adds board grade, sequential stamps ending with the final score and later-board overall eligibility ceilings. |

Earlier three-category implementation: one feat per successful shooter-bank merge plus one per extra merge in the actual shot; C/B/A/S style thresholds .05/.15/.30/.50 feats per max(10, accepted shots), score 500/2500/10000/50000, base evolutions 3/5/8/11 (current run highest, including starter). Grade indices D–S are 0–4; round((2 × Style + Score + Evolutions)/4), capped at A unless Style is S. That earlier rubric used the run highest base species. On 22 December the owner requested “STYLE IS SCORED TOO HIGH, SAME AS SCORE. BLOBS EVOLVED DOESNT ACCOUNT FOR THE NEW BLOBS UNLOCKED AFTER ULTIMATE MATCH”. Current provisional PM category thresholds C/B/A/S are Style .15/.35/.55/.75 feats per max(10, accepted shots), Score 5,000/25,000/100,000/200,000, Blobs Evolved 5/11/40/70 distinct actual species × exact tier encounters this run. Actual starting Sprout, spawns, merges and survivors upgraded on each Ultimate count regardless of known history; each key counts once, no lifetime preload, previews or predictions. Restart resets the run set to Sprout; auto travel retains it. Highest report portrait uses that species' highest actual encountered stage. Late-board ceilings, Style double and S Style gate persist. [Stricter category/tier grades](../../docs/handoffs/2026-12-22-blobquake-stricter-category-and-tier-grades.md). Real shot attribution, score, XP and save rules are preserved; grades are run-only and the rubric/UI await owner feel. The previous A/B/C end-screen study is superseded; MP3D-047 and proposed P0–P4 retain their approval status. [Handoff](../../docs/handoffs/2026-12-21-blobquake-style-run-grades.md).

## Tier discovery reveal — 21 December 2026

Authority for MP3D-063 is the owner via Art Director `01a2934e-9bc0-73b2-b8ad-fce517b6c63f`, completion `8ab945ce-69c9-4930-bad6-ec3efa1e9ca5`: “lets show a nice short animation, every time you unlock a blob. careful, as we introduce a progression where blobs get "tiers" after ultimate match. we count those as new blobs too.”

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-063 | Confirmed decision | Give a short discovery reveal for each new blob, including a species at a previously undiscovered Ultimate tier. Persistent discoveries count species × exact stage across runs and boards. Retain the eleven-species tracker and base-species achievements, MP3D-016/017/053/061. The run-grade metric now counts exact-tier encounters under MP3D-062; the lifetime ledger remains separate. |

Observed implementation records actual merges/spawns and each distinct surviving species at each real Ultimate's new exact stage; consumed pair stays on its prior stage. Base starter is silently known, legacy base discoveries migrate, and a higher-stage species alone does not imply earlier unseen stages. Variant ledger `blobquake-tier-discoveries-v1` is separate from the existing eleven-slot species tracker, scores and XP. Portrait pop with NEW or temporary gold tier stamp, staged queue, discovery audio and reduced-motion behavior are provisional; effects clear on reset/board change while discoveries persist. Ghosts, NEXT preview and predictions confer no credit. [Handoff](../../docs/handoffs/2026-12-21-blobquake-tier-discovery-reveal.md).

## Ultimate board tour, two NEXTs and result stamps — 21 December 2026

Authority for MP3D-064–066 is the owner's PM chat approval “LETS IMPLEMENT THIS. **Keep the three largest** ⭐ ALSO, LETS SHOW THE TWO NEXT BLOBS, AND RIGHT CLICK CHANGES THEM REWORK THE TIER TO INCLUDE BOARD REACHED THE END POPUP SHOW SHOW THEM SEQUENTIALLY, AND YOU ARE GRADED, LIKE A STAMP ANIMATION. FINAL IS THE FINAL SCORE”.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-064 | Confirmed decision | Each Ultimate advances to the next board in the eight-board cycle with cumulative run score and a fresh empty board (three-largest survivor carry superseded on 22 December). Originally XP gated starting boards, superseded by MP3D-067 Classic-only start. Existing wave, tilt and both settlement gates complete before advancing; preserve run evolution/pressure/Wild, discoveries and queue, spawning only the next queued shooter when ready. Restart returns to Classic and manual board switching is removed under MP3D-067. |
| MP3D-065 | Confirmed decision | Show the two locked upcoming blobs with the ability to swap their order by right click. Keep ordinary aiming and placement rules, eligible draw tiers and evolution pressure. |
| MP3D-066 | Confirmed decision | Extend style-led post-finale grades (MP3D-062) with Board Reached, sequential stamped category grades and overall grade, ending with cumulative final score. Style retains double weight. Owner on 22 December in PM chat requested stricter grading: “END POPUP IS GRADING YOU TOO HIGH. A SHOULD BE LIKE FOR REACHING LATEST LEVELS (BOARDS)”. Overall top grades now require later-board progress. The owner further requested on 22 December “LETS HAVE THE OVERALL RATING WITH - OR + OR SIMPLE, SO WE HAVE MORE GRANULAR ONES”. Only the overall stamp uses 15 variants (D− through S+); the four category stamps and underlying overall letter remain plain. Provisional PM label rubric for weighted W = 2 × Style + Score + Evolutions + Board (D=0…S=4): D−/D/D+ = 0/1/2, C−/C/C+ = 3–4/5/6–7, B−/B/B+ = 8–9/10/11–12, A−/A/A+ = 13–14/15/16–17, S−/S/S+ = 18/19/20. If the underlying letter is capped, use the plus variant of that capped letter. Existing board and S Style gates, round-to-base grade and award semantics remain; S−/S/S+ each qualify for S Overall (MP3D-068). [Overall grade modifiers](../../docs/handoffs/2026-12-22-blobquake-overall-grade-modifiers.md). On 22 December the owner also requested a larger popup (“MAKE END POPUP LARGER”) via Art Director `01a2934e-9bc0-73b2-b8ad-fce517b6c63f`, acceptance `31509d6a-480a-47a4-a7bd-fe3f42565bb0`. Current local CSS scales the report, medal, rows and Play Again to fit (96% field width up to 680px, height-responsive and compact landscape). Exact sizing is provisional; grade rules, sequence, scores, timing and controls remain. [Larger report handoff](../../docs/handoffs/2026-12-22-blobquake-larger-end-popup.md). |

Observed implementation: each true Ultimate queues one stage; multiple advances can coalesce visually. The earlier highest-value carry placement was superseded by the fresh-empty-board decision. Wave/tilt then covered black-hole transition with no old bodies at swap and one queued shooter only at ready (provisional 2.38 s after settlement; earlier 1.65/2.38/3.50 s sequences historical, .38 s reduced motion). No ghost/input before arrival. Cycle Infinity→Classic II; beginning board counts as stage 1. Per-board goals credit only actual points on that board within the run incl revisits. Global cumulative score is retained. Queue button also supports tap/keyboard; no extra RNG or current-shooter mutation on swap. If the first NEXT cannot fit but the distinct second fits, offer the second for a real early or settled spawn. The fresh draw then becomes first, and the blocked value remains as second (PM queue-order choice). If neither fits, wait for settlement and only then lose if still blocked. Manual swap changes the locked order without consuming a draw. Preview and prediction identify the fitting value without consuming a draw or automatically changing the queue. Current provisional PM grading: Board D at stage 1, C at 2, B at 3–5, A at 6–7, S at 8+ (including the starting board). Overall round((2 × Style + Score + Evolutions + Board)/5), capped at C stages 1–2, B 3–5, A 6–7, S 8+; S still requires S Style. Ceilings only lower grades. At the late-board revision category thresholds were unchanged; the subsequent MP3D-062 category change supersedes those thresholds and counts actual exact-tier encounters. Weighted rounding, XP and save rules remain. The earlier Board A at stage 5 and mixed overall A at stage 3 are superseded. [Late-board grading handoff](../../docs/handoffs/2026-12-22-blobquake-late-board-grades.md). Exact thresholds, placement, presentation and timings are provisional. The owner clarified on 21 December in PM chat “NEXT BLOB GETS STUCK SOMETIMES, I THINK WHEN YOU SHOOT /SWAP BEFORETHEY STOP MOVING” and “I THINK IT HAPPENS WHEN NEXT DOESNT HAVE SPACE TO SPAWN, SO IT SWITCHES TO 2 AUTMOATICALLY?”. PM confirmed and corrected the earlier pinned-first behavior using the shared placement path for flow and settled spawn; identical random values can legitimately repeat. [NEXT fallback handoff](../../docs/handoffs/2026-12-21-blobquake-moving-next-stuck.md). [Tour, queue and stamps handoff](../../docs/handoffs/2026-12-21-blobquake-ultimate-tour-queue-stamps.md).

**MP3D-053 steam refinement:** owner via Art Director completion `367dc300-7fd8-41e2-a68f-e2e6f9b3a12d` said “STEAM IS TOO OFTEN ON THE METER. MAKE IT RARER. BE SURE THAT THE SOUND IS ADJUSTED TOO”. Actual paired steam events and their synchronized hiss are separated by quiet gaps, keeping full-entry/Wild-release puffs and existing rumble/glugs. Current trial .74 s cloud every 5.5 s at ×1.8 and 4 s at ×2, shared envelope drives hiss with prior −4.5 dB trim. Exact cadence and mix await owner listening. [Handoff](../../docs/handoffs/2026-12-21-blobquake-sparse-meter-steam.md).

## Classic-only start and achievement review — 21 December 2026

Authority for MP3D-067 is the owner's PM chat direction “HIDE THE BOARDS BUTTON, YOU ALWAYS START FROM BOARD 1 AND ADVANCE VIA THE ULTIMATE MERGE”.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-067 | Confirmed decision | Always start/restart a run at Classic (board 1). Remove manual board selector and access through level unlocks; travel through the eight-board cycle only by actual Ultimate advancement. Persistent player XP/level, achievement UI, board goals/records, discovery, score, survivor carry and queues remain. |

Local implementation removes the Boards entry and manual switch path, uses Classic for initial and restarted run, a level control opens Achievements (originally Orbit, now simple horizontal bar), highlights show active board goals and All/Earned retains all goals. XP/levels are informational; obsolete XP board unlock notices are retired. Existing saved selection and access metadata are inert for compatibility, with no reset or XP catalog change. [Classic-only start handoff](../../docs/handoffs/2026-12-21-blobquake-classic-only-start.md).

**MP3D-064/065 presentation refinement:** owner via AD requested the second NEXT closer and a more celebratory board arrival. Current second portrait and number sit next to the NEXT ribbon; actual queue/sizing remain. The earlier carry celebration lifted heroes with expressions, dimensional stage/title, quake lighting, ring and rail chase, then separate grounded splats and pitch-stepped sounds. Its 2.38 s presentation was superseded by MP3D-069; .38 s reduced motion and unchanged wave/tip/settle, input gate, geometry, identities and roll on landing. Manual access in the earlier AD proof was superseded by MP3D-067. [NEXT/arrival handoff](../../docs/handoffs/2026-12-21-blobquake-next-and-stage-arrival.md).

**Achievement review (historical, approved under MP3D-068; Q006 resolved):** owner requested slower XP, single-run stages, S grades, exact higher-tier discoveries and “LETS SEE THE REVISED LIST AND XP REWARDS BEFORE IMPLEMENTING”, with “CLEAR SAVE DATA ON FIRST RUN (ONLY)” for the eventual revision. [Review sheet](ACHIEVEMENTS-PROPOSAL.md) proposes 80 one-time awards, 5,000 XP, 20 levels ending at 3,600 XP, and a one-time versioned Blobquake-only progress reset on first launch of the eventual revision, preserving mute and unrelated saves. The review preceded explicit owner approval and implementation on 22 December (MP3D-068 below), replacing the earlier 132-achievement catalog and old progress keys.

## Approved achievement progression and Ultimate black-hole sequence — 22 December 2026

Authority for MP3D-068 is the owner's PM chat approval “OK, LETS IMPLEMENT THE REVISED ACHIEVEMENTS AND XP SYSTEM NOW. REMEMBER TO CLEAR SAVE DATA ON FIRST RUN ONLY.” Authority for MP3D-069 is the owner's PM chat request “ALSO, I WANT A NICER MORE POLISHED ANIMATION FOR ULTIMATE MERGE. MAKE THE TWO MERGE INTO A BLACK HOLE, WITH NICE EFFECTS AND PARTICLES, SUCK ALL THE OTHER BALLS IN, DO AN EFFECT ON THE B ENTIRE SCREEN, CHANGE THE BOARD UNDERNEATH, SHRINK THE EFFECT BACK TO A BLACK HOLE, DROP THE 3 SAVED BLOBS, MAKE THE BLACK HOLE COLLAPSE IN A STRONG LIGHT. SHOW A NICE TEXT DURING EFFECT ON ENTIRE SCREEN”.

| ID | Status | Decision and consequence |
| --- | --- | --- |
| MP3D-068 | Confirmed decision | Implement the approved 80 one-time achievements awarding 5,000 XP, 20-level cumulative curve from 0 to 3,600 XP, and first-launch-only clearing of old Blobquake progression/discoveries while preserving mute and unrelated saves. Supersedes MP3D-055 catalog and grandfathering; retain MP3D-067 Classic-only start, board tour, current grade semantics and separate species/tier tracking. |
| MP3D-069 | Confirmed decision | Replace the prior Ultimate arrival celebration with a polished black-hole pair fusion, suction, full-screen titled transition over the board change, contraction, initially return of the three saved blobs and strong collapse flare; the 22 December fresh-board revision replaces the returns with an empty board, then one queued shooter after the flash. Retain the actual Ultimate wave, tilt/settlement, score, progression, board advance and input gates; the old survivor return is superseded. |

Observed progression: [approved catalog and level curve](ACHIEVEMENTS-PROPOSAL.md), current report-grade rewards on completed loss only, real stage advancement, board-local score/specials, true successful Joker rebounds and exact-tier discovery. Current local cleanup precedes reads of versioned new keys; marker `blobquake-achievements-revision-v1 = 1`, new `blobquake-player-xp-v3`, `blobquake-discoveries-v2`, `blobquake-tier-discoveries-v2`. Safe retry isolates new progress from old-key removal/marker failures. Achievements show centered two-cell 10K/50K goals, single earned goal centered without connector. [XP implementation handoff](../../docs/handoffs/2026-12-22-blobquake-approved-achievements-first-launch.md).

Earlier presentation opened the disk immediately at merge. The owner clarified on 22 December “the two big blobs should merge, and from that merge a swirl is forming, that becomes bigger and bigger until it is a black hole.” Current normal-motion birth shows the actual consumed pair pressing into one luminous Quasar as the faces dissolve, two growing spiral arms and a dark core that opens after full spiral growth. It replaces the immediate disk, generic burst, award float, rings and impact splatters during birth. Provisional timings after real merge: compression by .38 s, growth .60–1.55 s, core opening 1.55–1.94 s, arms settle by 2.13 s, drift completes 2.20 s. Physical push/roll, score, sound and reduced-motion behavior persist. [Swirl birth handoff](../../docs/handoffs/2026-12-22-blobquake-quasar-swirl-birth.md), [3 s clip](../../tmp/blobquake-swirl-birth.mp4). Later sequence: real disks converge for multiple Ultimates; accretion disk persists through settled physical wave/tilt, all remaining render bodies spiral in, opaque title covers the board/HUD during actual cut, the earlier elevated exit returned retained meshes with a warm flare after landing. That 3.50 s presentation and landings are historical. The current fresh-board revision clears the old meshes at the covered cut, shows an empty board through the closing flash, then spawns one shooter. No physics/score/queue/geometry changes. [Ultimate handoff](../../docs/handoffs/2026-12-22-blobquake-ultimate-black-hole-sequence.md), [no-save replay](http://localhost:4312/auto), [clip](../../tmp/blobquake-singularity.mp4).

## Fresh-board advancement and new public identity — 22 December 2026

**MP3D-064/069 revision:** Owner said “lets go with A, fresh start.” A was an empty next board preserving score and progression, superseding three-largest carry and resolving Q012. After real Quasar fusion/spiral, wave and tilt settle, all old real blobs are drawn into the hole; clear their identities at fully covered board swap. Empty board remains through the bright collapse flash; one previously queued shooter appears at ready with one ordinary weighted draw. No carry selection, return or landings. Provisional timing 2.38 s after settlement, commit 1.36 s, reveal 1.78 s, flash ~2.07 s, reduced .38 s. Current PM interpretation preserves pressure on the first targetless setup shot (counts as real shot, normal skin/aim, no charge debit or Joker waste), allowing the following shot to use saved charge including full Joker on a legal early ghost or after settlement. Old-board scores, actual exact-tier survivor encounters before suction, XP, cumulative score, progression, growth and queue stay. [Fresh-start handoff](../../docs/handoffs/2026-12-22-blobquake-fresh-start-boards.md).

**MP3D-009/039 identity refinement:** owner via Creative Manager `01a28e72-50d6-7dc2-87dc-c9695f9df9f8` selected Big Blob Merge concept/logo #1 (“this one. update the title everywhere”) and “Yes, refresh the local build”. Current approved public title **Big Blob Merge** and original 755 × 755 logo asset [big-blob-merge.png](../src/big-blob-merge.png); comparison marks masked in HUD. Tagline **Blob. Blob. BOOM!** stays. Preserve workflow ID, actual folder, package, remote/Pages URL, stored keys and historical Blobquake releases/artwork. [Title handoff](../../docs/handoffs/2026-12-22-big-blob-merge-title.md).
