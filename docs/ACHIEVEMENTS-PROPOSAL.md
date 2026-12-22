# Big Blob Merge — approved achievement and XP revision

**Approved and implemented locally, 22 December 2026.** The owner approved this catalog and requested first-launch-only save clearing. Physical-device and hosted checks remain open.

Every run now starts at Classic and advances by successful Ultimate merges. This approved replacement makes level progression slower and rewards deeper journeys, S-grade runs, discoveries at higher tiers and mastery of each real board. It replaces the existing achievement catalog and rewards, including the 48 checkpoints, with **80 one-time awards totaling 5,000 XP**. Each listed threshold earns its own reward once per profile and qualifying thresholds stack.

## Approved cumulative level thresholds

| Level | XP | Level | XP | Level | XP | Level | XP |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 0 | 6 | 800 | 11 | 1,800 | 16 | 2,800 |
| 2 | 150 | 7 | 1,000 | 12 | 2,000 | 17 | 3,000 |
| 3 | 300 | 8 | 1,200 | 13 | 2,200 | 18 | 3,200 |
| 4 | 450 | 9 | 1,400 | 14 | 2,400 | 19 | 3,400 |
| 5 | 600 | 10 | 1,600 | 15 | 2,600 | 20 | 3,600 |

## Journey — 8 awards, 500 XP

Stages must be reached or passed in one run. Stage 8 also meets the existing Board S threshold and has one payout only.

| Stage reached | Board | XP |
| ---: | --- | ---: |
| 2 | Crystal | 20 |
| 3 | Capsule | 30 |
| 4 | Hourglass | 40 |
| 5 | Butterfly | 50 |
| 6 | Volcano | 60 |
| 7 | Pinball | 80 |
| 8 | Infinity (Board S) | 100 |
| 9 | Classic II | 120 |

## Report cards — 12 awards, 1,270 XP

Apply the current S-grade thresholds only on completed runs. As of 22 December, the report reference is S Style at .75 feats per max(10, shots), S Score at 200,000, S Evolutions at 70 distinct actual species × exact-tier encounters during the run, and Board S at stage 8+. These provisional game grading metrics determine the approved report awards; the approved rewards and separate 50k board-score goals below remain unchanged.

| Milestone | Count thresholds | XP, in threshold order |
| --- | --- | --- |
| S Style | 1, 5, 20, 50 runs | 40, 70, 120, 200 |
| S Score (200k) | 1, 10 runs | 30, 90 |
| S Evolutions (70 unique this-run species × exact tier) | 1, 10 runs | 20, 70 |
| S overall (S−, S, S+ each qualify) | 1, 5, 20 runs | 80, 150, 250 |
| S in all four categories | One run | 150 |

## Discovery — 12 awards, 855 XP

Higher-tier variant counts use unique actual species × exact tier discoveries over the profile. Tier = number of Ultimates in the run + 1. NEXT previews, ghosts and predictions confer no discovery credit.

| Milestone | Thresholds | XP, in threshold order |
| --- | --- | --- |
| Discover distinct species | 4, 8, 10 | 5, 15, 25 |
| Unique higher-tier variants (tier 2+) | 1, 10, 25, 50, 75 | 10, 25, 50, 100, 175 |
| Discover all eleven species at the exact tier | 2, 3, 5, 8 | 50, 75, 125, 200 |

## Board scores and specials — 24 awards, 1,220 XP

Score is the points earned on that board within one run. Board specials must also be achieved on that board in one run. Revisits to the same board use its existing run-local record.

| Board | 10,000 score XP | 50,000 score XP | Special | Special XP |
| --- | ---: | ---: | --- | ---: |
| Classic | 10 | 40 | Clear endangered circle 3 times | 15 |
| Crystal | 15 | 50 | 5 bank merges | 25 |
| Capsule | 20 | 60 | 4 merges in one shot | 35 |
| Hourglass | 25 | 70 | Wave in each half | 45 |
| Butterfly | 30 | 80 | Wave-induced merge | 55 |
| Volcano | 35 | 90 | Trigger 10 waves | 65 |
| Pinball | 40 | 100 | 3 bumpers before merge | 75 |
| Infinity | 45 | 110 | 3 successful Joker matches | 85 |

## Trick shots — 14 awards, 470 XP

| Milestone | Thresholds | XP, in threshold order |
| --- | --- | --- |
| Merges in one shot | 2, 4, 6, 8 | 5, 20, 50, 90 |
| Rails into a merge | 1, 2, 3 | 5, 15, 35 |
| Waves in one shot | 2, 3, 5 | 10, 25, 60 |
| Joker rebounds from Quasar into a match | Once | 35 |
| Consecutive shots with merges | 4, 8, 12 | 10, 35, 75 |

## Career — 10 awards, 685 XP

| Milestone | Thresholds | XP, in threshold order |
| --- | --- | --- |
| Total merges | 250, 1,000, 5,000, 15,000 | 10, 30, 80, 150 |
| Bank merges | 50, 250, 1,000 | 15, 50, 125 |
| Total score | 100k, 1M, 5M | 15, 60, 150 |

## Pacing evidence and first-launch reset

PM sampled 50 fresh seeded Classic runs (seeds 1–50, equal-target shots), stopping after the shot reaching 25 merges. Samples ended at 25–27 merges, before report grading. Median XP was 825 under the former catalog and 25 under the approved revision. PM repeated paired real simulated openings across 50 seeds: 1,742 shots and 480,296 ticks with equal gameplay outcomes. Example seed 45 earned 1,100 → 50 XP, comprising 5 for species, 5 for Double Merge, 5 for a bank, and 10 + 25 for two/three waves. This evidence covers early seeded play, with human and long-run pacing still unverified.

Owner approved first-launch-only save clearing. Local implementation removes only legacy keys `blobquake-player-xp-v1`, `blobquake-discoveries-v1` and `blobquake-tier-discoveries-v1` before reads, then stores new progress at `blobquake-player-xp-v3`, `blobquake-discoveries-v2` and `blobquake-tier-discoveries-v2`. Per-origin marker `blobquake-achievements-revision-v1 = 1` prevents recurring cleanup. Failure to remove old keys or write the marker can retry safely without deleting new-version progress. Mute and unrelated keys are preserved. No owner profile was opened in verification.

45 focused checks and integrated 235/235 tests/build passed. PM verified 48 fault cases and 240 follow-up launches, all 5,001 XP totals and all 80 unique awards paid exactly 5,000 XP (level 20 at 3,600). Endurance/human pacing and physical phone remain open. [Implementation handoff](../../docs/handoffs/2026-12-22-blobquake-approved-achievements-first-launch.md), [current decisions](DECISIONS.md), [open checks](QUESTIONS.md).
