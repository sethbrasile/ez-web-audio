# Agent/public surface review

- Baseline: `8c67cf119d32ba39e67b8b8d256345ac65ddeb34`
- Audit tree: `06a529efbbedde9cba717898e184e49597a778be`; the delta contains audit artifacts only, not scoped shipped sources.
- Canonical package paths verified: `ez-web-audio`, `@ez-web-audio/react`, and `@ez-web-audio/vue` each publish only their package-root entry (`exports["."]`) with generated `dist/index.d.ts` declarations. The corresponding source entry points are the three scoped `src/index.ts` files.
- Retrieval surface verified: the source tree has no `llms.*` files under the frozen filter; VitePress is configured to generate them and the home page directs agents to `/llms.txt` and `/llms-full.txt`. Generated output was not part of this frozen source scope, so this review makes no deployment/retrieval-availability claim.

## Findings

### APS-01 — SoftwareSourceCode metadata advertises a version never published by the scoped packages

- severity: medium
- layer: product
- reachability: live
- blocking: no
- file: docs/.vitepress/config.mts:65
- lens: Agent/public surface
- what: The site’s JSON-LD declares version `1.0.0`, while the workspace, core package, React package, and Vue package all declare `0.2.0`.
- why: Crawlers and agents that consume structured data receive a contradictory release signal from the canonical documentation site, weakening package/version selection even though the npm manifests agree.
- fix: Replace the sole scoped `1.0.0` value at `docs/.vitepress/config.mts:65` with the published version (or derive it from a single build-time version source); the propagation check found no other scoped `1.0.0` occurrence, while all four package manifests declare `0.2.0` at `package.json:4`, `packages/core/package.json:4`, `packages/react/package.json:4`, and `packages/vue/package.json:4`.

### APS-02 — Framework READMEs promise complete factory-wrapper parity that their public exports do not provide

- severity: medium
- layer: product
- reachability: live
- blocking: no
- file: packages/react/README.md:5; packages/vue/README.md:5
- lens: Agent/public surface
- what: Both binding READMEs state that “Every core factory” receives a hook/composable, but the core exports `createNoise()` and the public React/Vue indexes export no `useNoise`; the Vue index also exports no `useWhiteNoise` despite the core exporting `createWhiteNoise()`.
- why: A consumer or code-generating agent can select a framework binding expecting a documented factory wrapper and instead reach a missing import or have to drop to the core package, obscuring real React/Vue capability parity.
- fix: In both README claims at `packages/react/README.md:5` and `packages/vue/README.md:5`, scope the promise to the listed wrappers and explicitly document core-only factories, or add the missing wrappers; the propagation check found the exact promise in both READMEs, `createNoise` at `packages/core/src/index.ts:1269`, React’s public exports beginning at `packages/react/src/index.ts:3`, and Vue’s at `packages/vue/src/index.ts:1`.

## Documentation opportunity tally

| Candidate | Kind | Linked finding | Evidence | Suggested public artifact | Confidence | Priority | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| DOC-APS-01 | Recovery message | — | `initAudio()` raises `AudioContextError` for an interrupted context with an actionable foreground message (`packages/core/src/index.ts:118-141`); the concepts page names interrupted and closed states (`docs/guide/concepts.md:103-110`) but its catch example only covers `ValidationError` (`docs/guide/concepts.md:249-264`). | A compact `AudioContextError` recovery example beside AudioContext lifecycle guidance: retry after foreground/user gesture; explain that `closed` requires recreating the page/session. | demonstrated | medium | candidate |
| DOC-APS-02 | Selection counterexample | — | The sole library-comparison and “Choose EZ” guidance is `docs/index.md:101-116`; it contrasts Tone.js and Howler.js, while the same page only describes raw Web Audio as verbose (`docs/index.md:82-84`). | Add a short “choose native Web Audio instead when…” boundary next to the existing comparison, while retaining the current Tone.js/Howler.js guidance. | demonstrated | low | candidate |

Coverage: examined 15 files, skipped 0 files (the frozen filter returned no `llms.*` files; generated declaration and llms build artifacts were outside the source-only scope).
