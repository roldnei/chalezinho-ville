# Mobile entry delivery repair — 2026-12-03

## Confirmed cause

The production deployment serving the custom domain was based on `cda828bf46e1191fb6b4398d46a738fc80bc881c`. Its browser configuration had `mobileEntryExperimentEnabled:false` and its homepage ignored the assigned variant and always selected the conventional entry. These two changes originated in `9b9e2dc62d363f7c89b1e0be34176ea7bab5ddf1` on November 21.

The production experiment record remained `running`, started at 2026-10-29T12:40:51.354052Z, primary `property_viewed`, sample 70/arm, 84 enrollment days, 7 attribution days, 50/50. A running database record alone did not establish frontend delivery. This explains the disabled client after that deployment; it does not establish retrospective causes for individual missing events before then.

## Correction

Restore the measurement client and select the initial Moments entry only when the eligible homepage decision is A. B and ineligible/unavailable decisions retain the conventional home. Explicit Moments/publication destinations retain their existing routes. Record the entry actually selected, once per page load. Preserve the current deployed promotions, prices and payment settings.

No experiment state, start, protocol, allocation function, visitor identity or historical records are changed. Existing assigned browsers retain their original seven-day windows; restoring delivery does not reset those windows. The period affected by disabled delivery remains a limitation of this fixed-horizon experiment, rather than being silently removed or repaired with fabricated events.

## Validation

Regression coverage checks A/B delivery using the real homepage integration, shipped client configuration, direct destinations, paused/desktop handling, event replay, stable assignments and public outcome restrictions. SQL integration tests use an isolated in-memory database. The production build configuration is checked independently of the source flag.

Production synthetic API validation was blocked by automatic approval review because the earlier monitoring authorization was read-only. A subsequent read-only query confirmed zero participants for this repair's QA campaign. No successful production telemetry QA is claimed. Before any live synthetic check, obtain explicit authorization and mark all resulting synthetic participants excluded from analysis; never create synthetic commercial outcomes.
