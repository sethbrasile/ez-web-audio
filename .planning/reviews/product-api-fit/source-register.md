# Source Register

This register makes the audit's input boundary inspectable. Add source records before relying on them in synthesis; evidence records remain one JSON file per observation.

| ID | Source | Type | Scope | Baseline status |
| --- | --- | --- | --- | --- |
| SRC-001 | Approved product/API fit design | first-party design | Product contract and audit methods | frozen |
| SRC-002 | `.planning/reviews/review-index.json` | first-party review index | Prior review findings and structural patterns | frozen |
| SRC-003 | Package manifests | first-party metadata | Local root/core/React/Vue version and public API metadata | frozen |
| SRC-004 | npm registry | public registry | Published package availability and versions | verified 2026-08-15 |
| SRC-005 | Deployed GitHub Pages documentation | deployed public artifact | Deployment URL and emitted version signals | verified 2026-08-15 |

## Collection rules

- Cite primary sources where possible and identify issue-tracker bias explicitly.
- Store each observation in `evidence/` using the evidence schema and assigned collector range.
- Primary agent owns `EZA-0001`–`EZA-0999`; application-audio researcher owns `EZA-1000`–`EZA-1999`; expressive/agent researcher owns `EZA-2000`–`EZA-2999`.
- Do not renumber committed evidence. Record duplicates in later synthesis instead.

## Task 3 external corpus — verified 2026-08-15

| Coverage check | Result | Evidence and verification note |
| --- | --- | --- |
| Records | 47 captured; 45 eligible for synthesis | `EZA-1015` and `EZA-2011` are retained as `unknown` audit trails and excluded after primary verification could not substantiate their original implications. |
| Ecosystems | 16 labels; 10 substantive ecosystems | Browser/Web Audio, Howler, Pixi Sound/PixiJS, React, Vue, Tone.js, Tonal, Meyda, Magenta, Web MIDI, npm/package selection, and a Tone visualizer companion. |
| Official browser documentation | Present | MDN Web Audio loading/activation/controls, autoplay, `resume`, visibility, analyser, and Web MIDI; Chrome policy provides dated vendor context. |
| Issue tracker concentration | 7 issue records / 47 captured (15%); no one tracker above 7% | Howler 3, Pixi 3, Tone 1, Meyda 1; source-bias notes remain attached to every issue-derived record. |
| Recent emphasis | 20 records have a 2024–26 date, including recent browser/framework docs and issue reports | Stable standards and reference docs without a current publication date remain boundary evidence, not adoption/prevalence evidence. |
| Saturation | Pass | The merged high-confidence category ledger reached no-new-category batches in application collector batches 4 and 5; expressive batch 3 also added none. The final two recorded collection batches add no new demonstrated category after the merged category set was complete. |

### Primary-agent spot checks and exclusions

The primary agent opened every direct source supporting a demonstrated synthesis theme, including the MDN loading/autoplay/`resume`/analyser/MIDI references; React and Vue lifecycle references; Howler public README; Tone, Tonal, and package/standards references; and the cited issue records. This also provides at least two source checks for the browser/Web Audio, Howler, React/Vue framework, Tone, and musical-tool groups used materially in the synthesis. Single-record companion/package labels are context only and do not independently support a conclusion.

- `EZA-1013`: corrected to the actual WebSocket/chunked-streaming request; it no longer asserts iOS background failure.
- `EZA-1014`: corrected to the actual React Router/possible SSR global-resolution report; it no longer asserts overlap-event failure.
- `EZA-1015`: source body could not be retrieved during primary verification; excluded from synthesis.
- `EZA-2006`: corrected from a claimed 2025 maintenance response to its actual 2022 request and stale closure.
- `EZA-2011`: corrected from a claimed deprecated-API failure to its actual spectrogram-capability question; excluded from synthesis.

No competitor-ownership statement below is based on an issue tracker alone. Howler and Tone ownership claims are limited to their public documented surfaces; issue records supply only bounded friction leads.
