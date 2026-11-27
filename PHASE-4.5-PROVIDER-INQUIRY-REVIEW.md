# Phase 4.5 — Provider inquiry review

Prepared for human review only. Nothing in this document has been sent.

## Phase 4.4 materials inspected

The Phase 4.4 inquiry drafts and comparison checklist were available in the
conversation history, but no matching Phase 4.4 file was found in the
workspace. This document preserves and refines those materials; it does not
alter project code, data, schemas, or model files.

## Official contact channels verified

### Sportmonks

- **Proposed route:** [Sportmonks Contact & Support](https://www.sportmonks.com/contact-support/)
- **Verification:** The official page describes contact/support and gives guidance for contacting the company about API issues. The [Football API product page](https://www.sportmonks.com/football-api/) describes self-service subscriptions and says plans start at €29/month; it does not identify a licensing contact.
- **Contact details:** I could not verify a public direct email address or a dedicated sales/data-licensing form for this inquiry. The contact page is support-oriented, not a confirmed legal/licensing channel. If using it, ask them to route the inquiry to the Football API commercial/licensing team. Do not substitute an inferred or obfuscated email address.
- **Terms reference:** [Sportmonks Terms of Service](https://www.sportmonks.com/terms-of-service/). The terms allow some data storage and describe use in apps/websites, but they do not clearly settle the requested training, model-output, publication, or post-termination rights. Ask for contract terms and written confirmation.

### Hudl Wyscout

- **Proposed route:** [Hudl Contact Sales](https://www.hudl.com/contact/sales)
- **Verification:** The official page title/description identifies a sales contact route. It currently redirects to a “Contact Sales” page focused on high school/youth organizations and says it connects the requester with a regional sales representative. It does not identify a Wyscout-specific data-licensing channel.
- **Contact details:** No named Wyscout licensing representative or public direct email was verified. If using the form, clearly state that this is a Wyscout football-data/API/export and licensing inquiry, and ask to route it to the appropriate Wyscout/commercial data team. If the form does not support that request, use [Hudl Contact](https://www.hudl.com/contact) to find the appropriate official regional sales route; this page lists contact information/office locations but did not establish a Wyscout licensing email.
- **Product reference:** [Hudl Wyscout](https://www.hudl.com/products/wyscout). Public product information describes player/team/match reporting, but does not settle historical field coverage or data/model rights.

## Draft inquiry — Sportmonks

**Suggested recipient:** Official Sportmonks contact/support route; request routing to the Football API commercial and data-licensing team. No direct licensing email was verified.

**Subject:** Historical Premier League player data, pilot coverage, pricing, and model-use rights

Hello Sportmonks team,

I am evaluating a personal football analytics portfolio project. Its primary purpose is to assess strikers who may fit Tottenham Hotspur’s tactical needs, including performance, role suitability, and development indicators. A possible later component is a public-facing website with analysis, player rankings, visualizations, and model-generated recommendations. The project is independent; I do not claim affiliation with or endorsement by Tottenham Hotspur.

I may use licensed data to develop and evaluate an internally trained model. A separate secondary use would be FPL Draft analysis. Before subscribing or acquiring any data, I need to understand the available historical coverage, the full cost, and the rights that apply to internal modeling and any public output.

Could you please answer the following, preferably with a season-by-field coverage matrix and the applicable terms or contract language?

1. **Historical Premier League coverage:** For each completed season from 2019/20 through 2024/25, which player-level fields are available? Please report completeness by season, club, player, match, and statistic, and identify known missing seasons, clubs, players, matches, or fields.
2. **Granularity and core fields:** Are player-season and player-match statistics available in structured form? For each season, are appearances, minutes, starts, goals, assists, shots, expected goals (xG), non-penalty xG, and expected assists (xA) available at both levels? Please provide definitions, units, and missingness/coverage.
3. **Tactical/event-level data:** Which player-level measures are available historically for progressive passes/carries, receptions, link-up or combination actions, pressures/pressing, and defensive actions? Please distinguish event-level records from player-match statistics and season aggregates, and provide definitions and season coverage.
4. **Player identity and transfers:** Are player, team, season, and match IDs stable across the requested seasons? How are transfers and players representing multiple clubs in one season represented? Can records be retrieved separately by player-club stint, without incorrectly combining club statistics?
5. **Minimum suitable product and full cost:** Which least expensive plan/add-on includes these leagues, seasons, endpoints, and structured API/export access? Please state the complete price, billing period, minimum commitment, request limits, any historical-data/export charges, and whether a trial or limited evaluation is available. Is historical data included or separately licensed?
6. **Rights for each intended use:** Please provide the applicable terms/contract and confirm in writing whether the proposed plan allows:
   - internal analysis and internal machine-learning model training;
   - storage/retention of raw records, including applicable duration and post-termination requirements;
   - creating and retaining derived statistics/features and trained model weights;
   - generating and retaining predictions, reports, rankings, and visualizations;
   - publishing screenshots or excerpts of the underlying data, derived statistics, rankings, model outputs, and portfolio demonstrations; and
   - future commercial use of the project or its outputs.

   Please distinguish permission to train a model from permission to publish underlying data, derived statistics, rankings, predictions, screenshots, and other outputs. Please also specify attribution requirements, redistribution restrictions, deletion obligations, and termination/post-termination rules for raw data, derived outputs, model weights, predictions, and reports.
7. **Limited pilot:** Could we evaluate a small sample for one competition, three completed seasons, and 10–12 selected strikers, including player-season and player-match records where supported? What product, approval, fee, or license is required before such a sample can be supplied and retained?

I will not retrieve or store data until coverage, pricing, and the applicable rights are clear. I am not requesting access to private or authenticated player accounts.

Thank you,

[Name]

## Draft inquiry — Hudl Wyscout

**Suggested recipient:** Official Hudl Contact Sales route. State that this is specifically a Wyscout historical-data/export and licensing inquiry and request referral to the appropriate Wyscout commercial/data team. The verified sales page is currently high-school/youth oriented; no Wyscout-specific licensing contact was verified.

**Subject:** Historical Premier League striker data, structured access, pilot pricing, and model rights

Hello Hudl team,

I am evaluating a personal football analytics portfolio project. Its primary purpose is to assess strikers who may fit Tottenham Hotspur’s tactical needs, including performance, role suitability, and development indicators. A possible later component is a public-facing website with analysis, player rankings, visualizations, and model-generated recommendations. The project is independent; I do not claim affiliation with or endorsement by Tottenham Hotspur.

I may use licensed data to develop and evaluate an internally trained model. A separate secondary use would be FPL Draft analysis. Before subscribing or acquiring any data, I need to understand Wyscout’s historical Premier League coverage, structured access, the full cost, and the rights that apply to internal modeling and any public output.

Could you please answer the following, preferably with a season-by-field coverage matrix, sample data dictionary, and applicable terms or contract language?

1. **Historical Premier League coverage:** For each completed season from 2019/20 through 2024/25, which player-level fields are available? Please report completeness by season, club, player, match, and statistic, and identify known gaps.
2. **Granularity and structured access:** Are player-season, player-match, and event-level records available in structured form? Are they accessible through an API or bulk export, or only through the Wyscout product interface or reports? Please describe formats, limits, and historical access.
3. **Core metrics:** For each season, are appearances, minutes, starts, goals, assists, shots, xG, non-penalty xG, and xA available at player-season and player-match levels? Please provide definitions, units, and missingness/coverage.
4. **Tactical/event-level data:** Which striker-relevant measures are available historically for receptions, link-up/combination play, progressive passing/carrying, pressures/pressing, and defensive actions? Please distinguish event-level data, match statistics, and season aggregates, and provide definitions and season coverage.
5. **Player identity and transfers:** Are player, team, season, and match IDs stable across the requested seasons? How are transfers and players representing multiple clubs in one season handled? Can records be retrieved by player-club stint without merging different teams’ statistics?
6. **Minimum suitable product and full cost:** Which minimum product/license provides this historical coverage and structured access? Please state full cost, billing period, minimum commitment, API/export charges and limits, historical-data fees, and any trial or limited evaluation option.
7. **Rights for each intended use:** Please provide the applicable terms/contract and confirm in writing whether the proposed license allows:
   - internal analysis and internal machine-learning model training;
   - storage/retention of raw records, including applicable duration and post-termination requirements;
   - creating and retaining derived statistics/features and trained model weights;
   - generating and retaining predictions, reports, rankings, and visualizations;
   - publishing screenshots or excerpts of the underlying data, derived statistics, rankings, model outputs, and portfolio demonstrations; and
   - future commercial use of the project or its outputs.

   Please distinguish permission to train a model from permission to publish underlying data, derived statistics, rankings, predictions, screenshots, and other outputs. Please also specify attribution requirements, redistribution restrictions, deletion obligations, and termination/post-termination rules for raw data, derived outputs, model weights, predictions, and reports.
8. **Limited pilot:** Could we evaluate a small sample for one competition, three completed seasons, and 10–12 selected strikers, including player-season and player-match records where supported? What product, approval, fee, or license is required before such a sample can be supplied and retained?

I will not retrieve or store data until coverage, pricing, and the applicable rights are clear. I am not requesting access to private or authenticated player accounts.

Thank you,

[Name]

## Unresolved items and assumptions

- No direct, named Sportmonks licensing contact or email was verifiable from the official pages inspected. The official contact/support page is not confirmed as a commercial licensing channel.
- Hudl’s official sales route is verified, but currently redirects to a high-school/youth-oriented sales page. It may not be the correct route for Wyscout data licensing; ask to be redirected rather than assuming.
- The provider has not confirmed whether a personal portfolio and public website are permitted under any applicable plan. The drafts explicitly ask about this rather than assume permission.
- No terms were accepted, and the inquiry language does not make a commitment or authorize a purchase.
- Wyscout’s applicable license/contract and Sportmonks’ terms need review by the user before any use; this memo is not legal advice.
- The existing `player_seasons.csv` remains excluded from training and evaluation pending independent verification of provenance and rights.

## Human review checklist before sending

- [ ] Confirm the project description is accurate and that the no-affiliation statement is appropriate.
- [ ] Decide whether to disclose the possible public-facing website and potential future commercial use as written.
- [ ] Confirm the requested season range and three-season pilot scope.
- [ ] Confirm the request for player-match data and 10–12 striker sample is acceptable.
- [ ] Replace `[Name]` and add only contact details you choose to provide.
- [ ] For Sportmonks, verify the page offers a suitable contact path and explicitly request routing to API commercial/licensing; do not infer an email.
- [ ] For Hudl, verify the sales form is appropriate for an independent portfolio project. If not, locate a Wyscout-specific contact via Hudl’s official channel before submitting.
- [ ] Review any terms or proposed agreement returned by either provider, especially retention/deletion, model training, derived outputs, publication, and post-termination rights.
- [ ] Do not attach credentials, `.env` content, existing cache data, or `player_seasons.csv`.

## Actions taken

- Inspected the Phase 4.4 materials in conversation history and checked for a corresponding workspace document; none was found.
- Researched the official provider product/contact pages and linked their verification URLs above.
- Created this review document only.
- Did not send email, submit a form, contact either provider, create an account, accept terms, subscribe, purchase data, call an API, retrieve a sample, access credentials or `.env`, connect to a database, ingest data, train a model, or change application code/data/schema.
