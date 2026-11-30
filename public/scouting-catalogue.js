"use strict";

(function (root) {
    const data = typeof module !== "undefined" && module.exports ? require("./scouting-data-core.js") : root.ScoutingDataCore;
    const datasetId = "merged-player-seasons";
    const groups = [
        { category: "Identity and context", classification: "context", fields: [
            "league", "season", "season_label", "team", "player", "nation", "pos", "age",
            "multi_club", "born", "ss_player_id", "ss_id", "fifa_id",
        ] },
        { category: "Availability", classification: "performance-candidate", fields: [
            "playing_time_mp", "playing_time_starts", "playing_time_min", "us_minutes",
            "ss_minutesPlayed", "ss_matchesStarted", "ss_appearances",
        ] },
        { category: "Finishing", classification: "performance-candidate", fields: [
            "fb_gls", "fb_ast", "fb_g_a", "fb_sh", "fb_sot", "fb_sot_pct", "fb_g_sh",
            "us_xg", "us_np_xg", "us_shots", "us_np_goals",
            "ss_goals", "ss_bigChancesMissed", "ss_assists", "ss_goalsAssistsSum",
            "ss_totalShots", "ss_shotsOnTarget", "ss_shotsOffTarget", "ss_goalConversionPercentage",
            "ss_penaltiesTaken", "ss_penaltyGoals", "ss_shotFromSetPiece", "ss_freeKickGoal",
            "ss_goalsFromInsideTheBox", "ss_goalsFromOutsideTheBox", "ss_shotsFromInsideTheBox",
            "ss_shotsFromOutsideTheBox", "ss_headedGoals", "ss_leftFootGoals", "ss_rightFootGoals",
            "ss_hitWoodwork", "ss_ownGoals", "ss_penaltyConversion", "ss_setPieceConversion",
            "ss_attemptPenaltyMiss", "ss_attemptPenaltyPost", "ss_attemptPenaltyTarget",
            "ss_expectedGoals",
        ] },
        { category: "Chance creation", classification: "performance-candidate", fields: [
            "us_xa", "us_key_passes", "ss_bigChancesCreated", "ss_expectedAssists",
            "ss_keyPasses", "ss_passToAssist", "ss_totalAttemptAssist",
        ] },
        { category: "Passing", classification: "performance-candidate", fields: [
            "ss_accuratePasses", "ss_inaccuratePasses", "ss_totalPasses",
            "ss_accuratePassesPercentage", "ss_accurateOwnHalfPasses",
            "ss_accurateOppositionHalfPasses", "ss_accurateFinalThirdPasses",
            "ss_accurateCrosses", "ss_accurateCrossesPercentage", "ss_accurateLongBalls",
            "ss_accurateLongBallsPercentage", "ss_totalChippedPasses", "ss_accurateChippedPasses",
            "ss_totalCross", "ss_totalLongBalls", "ss_totalOwnHalfPasses", "ss_totalOppositionHalfPasses",
        ] },
        { category: "Possession", classification: "performance-candidate", fields: [
            "ss_successfulDribbles", "ss_successfulDribblesPercentage", "ss_dispossessed",
            "ss_possessionLost", "ss_touches", "ss_wasFouled", "ss_offsides", "ss_totalContest",
        ] },
        { category: "Defending and duels", classification: "performance-candidate", fields: [
            "ss_tackles", "ss_interceptions", "ss_groundDuelsWon", "ss_groundDuelsWonPercentage",
            "ss_aerialDuelsWon", "ss_aerialDuelsWonPercentage", "ss_totalDuelsWon",
            "ss_totalDuelsWonPercentage", "ss_penaltyWon", "ss_penaltyConceded", "ss_clearances",
            "ss_errorLeadToGoal", "ss_errorLeadToShot", "ss_possessionWonAttThird", "ss_fouls",
            "ss_dribbledPast", "ss_blockedShots", "ss_duelLost", "ss_aerialLost", "ss_tacklesWon",
            "ss_tacklesWonPercentage", "ss_ballRecovery", "ss_outfielderBlocks",
        ] },
        { category: "Discipline", classification: "performance-candidate", fields: [
            "fb_crdy", "fb_crdr", "ss_yellowCards", "ss_directRedCards", "ss_redCards", "ss_yellowRedCards",
        ] },
        { category: "Goalkeeping", classification: "performance-candidate", fields: [
            "ss_saves", "ss_cleanSheet", "ss_penaltyFaced", "ss_penaltySave", "ss_savedShotsFromInsideTheBox",
            "ss_savedShotsFromOutsideTheBox", "ss_goalsConcededInsideTheBox", "ss_goalsConcededOutsideTheBox",
            "ss_punches", "ss_runsOut", "ss_successfulRunsOut", "ss_highClaims", "ss_crossesNotClaimed",
            "ss_goalsConceded", "ss_savesCaught", "ss_savesParried", "ss_goalKicks", "ss_goalsPrevented",
        ] },
        { category: "Unverified derived or physical measures", classification: "unresolved", fields: [
            "nineties", "season_nineties", "np_xg_p90", "xa_p90", "xg_chain_p90", "shots_p90",
            "key_passes_p90", "interceptions_p90", "fouls_p90", "tackles_won_p90", "np_g_minus_xg",
            "us_xg_chain", "us_xg_buildup", "ss_rating", "ss_totalRating", "ss_countRating",
            "ss_kilometersCovered", "ss_numberOfSprints", "ss_topSpeed", "ss_scoringFrequency",
            "ss_totwAppearances",
        ] },
        { category: "FIFA/game-linked fields", classification: "game-linked", fields: [
            "fifa_overall_rating", "fifa_potential", "fifa_height", "fifa_weight", "fifa_foot",
            "fifa_best_position", "fifa_growth", "fifa_joined", "fifa_crossing", "fifa_finishing",
            "fifa_heading_accuracy", "fifa_short_passing", "fifa_volleys", "fifa_dribbling", "fifa_curve",
            "fifa_fk_accuracy", "fifa_long_passing", "fifa_ball_control", "fifa_acceleration",
            "fifa_sprint_speed", "fifa_agility", "fifa_reactions", "fifa_balance", "fifa_shot_power",
            "fifa_jumping", "fifa_stamina", "fifa_strength", "fifa_long_shots", "fifa_aggression",
            "fifa_interceptions", "fifa_attack_position", "fifa_vision", "fifa_penalties", "fifa_composure",
            "fifa_defensive_awareness", "fifa_standing_tackle", "fifa_sliding_tackle", "fifa_gk_diving",
            "fifa_gk_handling", "fifa_gk_kicking", "fifa_gk_positioning", "fifa_gk_reflexes",
            "fifa_weak_foot", "fifa_skill_moves", "fifa_international_reputation", "fifa_body_type",
            "fifa_pace", "fifa_face_shooting", "fifa_face_passing", "fifa_face_dribbling",
            "fifa_face_defending", "fifa_face_physical", "fifa_playstyles", "fifa_number_of_playstyles",
            "fifa_acceleration_type", "fifa_club_position", "fifa_contract_start", "fifa_contract_end",
            "fifa_value_eur", "fifa_wage_eur", "fifa_release_clause_eur", "fifa_age",
        ] },
    ];

    const descriptions = {
        playing_time_min: { label: "Playing time minutes", unit: "minutes", unitStatus: "inferred from field name" },
        playing_time_mp: { label: "Appearances" },
        playing_time_starts: { label: "Starts" },
        fb_gls: { label: "Goals" },
        fb_ast: { label: "Assists" },
        fb_sh: { label: "Shots" },
        fb_sot: { label: "Shots on target" },
        us_xg: { label: "Expected goals (xG)" },
        us_np_xg: { label: "Non-penalty expected goals" },
        us_xa: { label: "Expected assists (xA)" },
        us_minutes: { label: "us_ minutes", unit: "minutes", unitStatus: "inferred from field name" },
        ss_minutesPlayed: { label: "ss_ minutes played", unit: "minutes", unitStatus: "inferred from field name" },
        age: { label: "Reported age", unit: "years", unitStatus: "inferred from field name; reference date unverified" },
    };

    function family(field) {
        const match = field.match(/^(fb|us|ss|fifa)_/);
        return match ? `${match[1]}_` : "unprefixed";
    }

    function label(field) {
        const text = field.replace(/^(fb|us|ss|fifa)_/, "")
            .replace(/([a-z])([A-Z])/g, "$1 $2").replace(/_/g, " ").toLowerCase();
        return text.charAt(0).toUpperCase() + text.slice(1);
    }

    const fields = groups.flatMap((group) => group.fields.map((field) => {
        const details = descriptions[field] || {};
        return {
            id: `${datasetId}:${field}`,
            dataset: datasetId,
            field,
            label: details.label || label(field),
            category: group.category,
            classification: group.classification,
            sourceFamily: family(field),
            sourceProvenance: null,
            definition: null,
            unit: details.unit || null,
            unitStatus: details.unitStatus || "unverified",
            applicability: group.category === "Goalkeeping" ? ["GK"] : null,
            verification: { definition: "unverified", provenance: "unverified", scope: "unverified", applicability: "unverified" },
        };
    }));
    const datasets = {
        [datasetId]: { label: "Merged player seasons", source: "Merged player seasons", fields },
    };
    const byId = new Map(fields.map((entry) => [entry.id, { ...entry, source: datasets[datasetId].source }]));

    function metric(id) {
        if (byId.has(id)) return byId.get(id);
        if (typeof id === "string" && id.startsWith("advanced:") && Object.hasOwn(data.metrics, id.slice(9))) {
            const derived = id.slice(9);
            const details = data.metrics[derived];
            const source = details.source || "Merged player seasons";
            return {
                id, derived, field: id, source, label: details.label,
                category: "Calculated underlying performance", classification: "unresolved", sourceFamily: source,
                sourceProvenance: details.source ? "Source-reported OpenPlay data-v0.1.0; upstream rights unverified." : null,
                definition: details.definition || "Recorded total divided by its source-matched minutes, multiplied by 90; single-club rows only.",
                unit: details.unit || "per 90 minutes", unitStatus: "calculated; source scope unverified", applicability: null,
                verification: { definition: "calculation documented; source scope unverified", provenance: "source-reported, not independently verified", scope: "unverified", applicability: "unverified" },
            };
        }
        const parts = data.parseRawFieldId(id);
        if (!parts) return null;
        const merged = parts.source === datasets[datasetId].source && byId.get(`${datasetId}:${parts.field}`);
        if (merged) return { ...merged, id };
        return {
            id, ...parts, label: parts.field, category: "Original source fields",
            classification: "unmapped source field", sourceFamily: parts.source,
            sourceProvenance: null, definition: null, unit: null, unitStatus: "unverified",
            applicability: null,
            verification: { definition: "unverified", provenance: "unverified", scope: "unverified", applicability: "unverified" },
        };
    }

    const metricGroupOrder = [
        "Shooting & finishing", "Chance creation", "Combined attacking production", "Passing & distribution",
        "Possession & dribbling", "High regains (not direct pressing)", "Defending & duels",
        "Goalkeeping", "Playing time & availability", "Discipline", "Context & physical",
        "Fantasy / game-linked", "Other / unclassified",
    ];
    const topicalFields = {
        "Shooting & finishing": [
            "goals", "goals_detail", "headline_goals", "goals_scored", "shots", "shots_on_target",
            "shots_off_target", "shots_blocked", "shots_on_post", "shots_inside_box", "shots_outside_box",
            "headed_shots", "headed_goals", "penalty_goals", "penalties_taken", "penalties_missed",
            "non_penalty_goals", "xg", "npxg", "expected_goals", "non_penalty_xg", "xg_on_target",
            "big_chances", "big_chances_missed", "goals_disallowed", "expected_goals_per_90", "np_xg_p90", "shots_p90",
            "np_g_minus_xg",
        ],
        "Chance creation": [
            "assists", "assists_detail", "headline_assists", "xa", "expected_assists", "key_passes",
            "chances_created", "big_chances_created", "xa_p90", "key_passes_p90",
            "expected_assists_per_90", "fb_ast", "ss_assists",
        ],
        "Combined attacking production": ["fb_g_a", "ss_goalsAssistsSum", "expected_goal_involvements", "expected_goal_involvements_per_90"],
        "Passing & distribution": [
            "passes", "passes_completed", "passes_final_third", "passes_into_box", "progressive_passes",
            "crosses", "crosses_completed", "long_balls", "long_balls_completed", "through_balls",
            "through_balls_completed", "headed_passes", "chipped_passes", "layoffs", "pass_pct",
            "successful_passes", "successful_passes_pct", "accurate_long_balls", "accurate_long_balls_pct",
            "line_breaking_passes", "successful_crosses", "successful_crosses_pct",
        ],
        "Possession & dribbling": [
            "touches", "touches_in_opposition_box", "dribbles", "dribbles_completed",
            "successful_dribbles", "successful_dribbles_pct", "miscontrols", "dispossessed",
            "fouls_won", "offsides",
        ],
        "High regains (not direct pressing)": ["ss_possessionWonAttThird", "possession_won_final_third"],
        "Defending & duels": [
            "tackles", "tackles_won", "interceptions", "clearances", "shot_blocks", "pass_blocks",
            "ball_recoveries", "recoveries", "aerials", "aerials_won", "duels_won", "duels_won_pct",
            "aerial_duels_won", "aerial_duels_won_pct", "dribbled_past", "blocked_shots",
            "defensive_contributions", "defensive_contribution", "clearances_blocks_interceptions",
            "errors", "errors_leading_to_shot", "errors_leading_to_goal", "errors_led_to_goal",
            "interceptions_p90", "tackles_won_p90", "fouls_p90", "fouls_committed", "own_goals", "ss_ownGoals",
        ],
        "Goalkeeping": [
            "saves", "save_percentage", "claims", "claims_failed", "punches", "keeper_sweeper",
            "smothers", "keeper_pickups", "acted_as_sweeper", "high_claims", "penalty_saves",
            "penalties_saved", "goals_prevented", "saves_per_90",
        ],
        "Playing time & availability": ["minutes", "minutes_played", "minutes_played_detail", "headline_minutes", "appearances", "starts", "starts_per_90"],
        "Discipline": ["yellow_cards", "yellow_cards_detail", "second_yellows", "red_cards", "red_cards_detail"],
        "Context & physical": ["age_years", "top_speed", "distance_covered", "running_distance", "sprinting_distance", "number_of_sprints"],
    };
    const fieldGroup = new Map(Object.entries(topicalFields).flatMap(([group, names]) => names.map((name) => [name, group])));
    const derivedGroups = {
        goals: "Shooting & finishing", shots: "Shooting & finishing", xg: "Shooting & finishing",
        assists: "Chance creation", xa: "Chance creation", "xg+xa": "Combined attacking production",
        "merged-npxg": "Shooting & finishing", "merged-np-goals": "Shooting & finishing",
        "merged-passes": "Passing & distribution", "merged-key-passes": "Chance creation",
        "merged-aerials-won": "Defending & duels", "merged-dispossessed": "Possession & dribbling",
        "openplay-goals": "Shooting & finishing", "openplay-xg": "Shooting & finishing",
        "openplay-np-goals": "Shooting & finishing", "openplay-npxg": "Shooting & finishing",
        "openplay-goals-minus-xg": "Shooting & finishing", "openplay-np-goals-minus-npxg": "Shooting & finishing",
        "openplay-assists": "Chance creation", "openplay-xa": "Chance creation",
        "openplay-assists-minus-xa": "Chance creation", "openplay-progressive-passes": "Passing & distribution",
    };
    const catalogueGroups = {
        "Identity and context": "Context & physical", Availability: "Playing time & availability",
        Finishing: "Shooting & finishing", "Chance creation": "Chance creation", Passing: "Passing & distribution",
        Possession: "Possession & dribbling", "Defending and duels": "Defending & duels", Discipline: "Discipline",
        Goalkeeping: "Goalkeeping", "FIFA/game-linked fields": "Fantasy / game-linked",
    };
    function metricGroup(entry) {
        if (entry.derived) return derivedGroups[entry.derived] || "Other / unclassified";
        if (entry.source === "FPL snapshot" && /^(?:bonus|bps|influence|creativity|threat|ict_index|total_points|form|now_cost)/.test(entry.field)) return "Fantasy / game-linked";
        return fieldGroup.get(entry.field) || catalogueGroups[entry.category] || "Other / unclassified";
    }

    // Built-in roles compare per-90 rates, not season totals: a total rewards players who
    // simply played more minutes. Percentages (already rates) keep their original field.
    const PER_90 = {
        fb_gls: "goals", fb_ast: "assists", fb_sh: "shots", fb_sot: "merged-shots-on-target",
        us_xg: "xg", us_np_xg: "merged-npxg", us_xa: "xa", ss_assists: "assists",
        ss_accurateCrosses: "merged-crosses", ss_accurateFinalThirdPasses: "merged-final-third",
        ss_accurateLongBalls: "merged-long-balls", ss_accuratePasses: "merged-passes", ss_aerialDuelsWon: "merged-aerials-won",
        ss_ballRecovery: "merged-recoveries", ss_bigChancesCreated: "merged-big-chances-created", ss_cleanSheet: "merged-clean-sheets",
        ss_clearances: "merged-clearances", ss_goalsPrevented: "merged-goals-prevented", ss_groundDuelsWon: "merged-ground-duels-won",
        ss_highClaims: "merged-high-claims", ss_interceptions: "merged-interceptions", ss_keyPasses: "merged-key-passes",
        ss_possessionWonAttThird: "merged-possession-won-final-third", ss_runsOut: "merged-sweeper-actions", ss_saves: "merged-saves",
        ss_successfulDribbles: "merged-dribbles", ss_successfulRunsOut: "merged-successful-sweeps", ss_tackles: "merged-tackles",
        ss_totalDuelsWon: "merged-duels-won", ss_totalPasses: "merged-total-passes",
    };
    const roleMetricId = (field) => PER_90[field] ? `advanced:${PER_90[field]}` : `${datasetId}:${field}`;

    const roles = [
        { id: "goalkeeper", label: "Goalkeeper", position: "GK", fields: ["ss_saves", "ss_goalsPrevented", "ss_highClaims", "ss_runsOut", "ss_accuratePasses", "ss_accurateLongBalls"] },
        { id: "centre-back", label: "Centre-back", position: "DF", fields: ["ss_accuratePasses", "ss_accurateFinalThirdPasses", "ss_accurateLongBalls", "ss_interceptions", "ss_aerialDuelsWon"] },
        { id: "fullback", label: "Fullback / wingback", position: "DF", fields: ["ss_accurateFinalThirdPasses", "ss_accurateCrosses", "ss_successfulDribbles", "ss_tackles", "ss_ballRecovery"] },
        { id: "defensive-midfielder", label: "Defensive midfielder / No. 6", position: "MF", fields: ["ss_accuratePasses", "ss_accurateFinalThirdPasses", "ss_ballRecovery", "ss_interceptions", "ss_totalDuelsWon"] },
        { id: "central-midfielder", label: "Central midfielder / No. 8", position: "MF", fields: ["ss_accuratePasses", "ss_keyPasses", "ss_successfulDribbles", "ss_ballRecovery", "us_xa"] },
        { id: "attacking-midfielder", label: "Attacking midfielder / No. 10", position: "MF", fields: ["ss_keyPasses", "ss_bigChancesCreated", "ss_successfulDribbles", "us_xa", "us_np_xg"] },
        { id: "winger", label: "Winger / inside forward", position: "FW", fields: ["ss_accurateCrosses", "ss_successfulDribbles", "ss_keyPasses", "us_xa", "us_np_xg"] },
        { id: "striker", label: "Striker", position: "FW", fields: ["fb_gls", "fb_sh", "us_np_xg", "ss_aerialDuelsWon", "ss_accuratePasses"] },
    ].map(({ fields: roleFields, ...role }) => ({
        ...role,
        metrics: roleFields.map(roleMetricId),
    }));

    const discoveryRoles = roles.concat([
        ["traditional-keeper", "Traditional Goalkeeper", "GK", ["ss_saves", "ss_highClaims", "ss_cleanSheet"]],
        ["sweeper-keeper", "Sweeper Keeper", "GK", ["ss_runsOut", "ss_successfulRunsOut", "ss_accuratePasses"]],
        ["ball-playing-keeper", "Ball-Playing Goalkeeper", "GK", ["ss_accuratePasses", "ss_accurateLongBalls", "ss_totalPasses"]],
        ["stopper", "Stopper", "DF", ["ss_tackles", "ss_interceptions", "ss_aerialDuelsWon", "ss_clearances"]],
        ["covering-centre-back", "Covering Centre Back", "DF", ["ss_interceptions", "ss_clearances", "ss_ballRecovery"]],
        ["ball-playing-centre-back", "Ball-Playing Centre Back", "DF", ["ss_accuratePasses", "ss_accurateLongBalls", "ss_accuratePassesPercentage"]],
        ["progressive-centre-back", "Progressive Centre Back", "DF", ["ss_accurateFinalThirdPasses", "ss_accurateLongBalls", "ss_successfulDribbles"]],
        ["defensive-fullback", "Defensive Fullback", "DF", ["ss_tackles", "ss_interceptions", "ss_groundDuelsWon"]],
        ["attacking-fullback", "Attacking Fullback", "DF", ["ss_accurateCrosses", "ss_keyPasses", "ss_accurateFinalThirdPasses"]],
        ["inverted-fullback", "Inverted Fullback", "DF", ["ss_accuratePasses", "ss_accurateFinalThirdPasses", "ss_ballRecovery"]],
        ["wingback", "Wingback", "DF", ["ss_accurateCrosses", "ss_successfulDribbles", "ss_tackles"]],
        ["holding-midfielder", "Holding Midfielder", "MF", ["ss_interceptions", "ss_ballRecovery", "ss_accuratePasses"]],
        ["anchor", "Anchor", "MF", ["ss_interceptions", "ss_tackles", "ss_accuratePasses"]],
        ["deep-lying-playmaker", "Deep-Lying Playmaker", "MF", ["ss_accurateLongBalls", "ss_accurateFinalThirdPasses", "ss_keyPasses"]],
        ["ball-winning-midfielder", "Ball-Winning Midfielder", "MF", ["ss_tackles", "ss_ballRecovery", "ss_groundDuelsWon"]],
        ["box-to-box", "Box-to-Box Midfielder", "MF", ["ss_ballRecovery", "ss_keyPasses", "ss_successfulDribbles"]],
        ["mezzala", "Mezzala", "MF", ["ss_accurateFinalThirdPasses", "ss_successfulDribbles", "ss_keyPasses"]],
        ["central-controller", "Central Controller", "MF", ["ss_accuratePasses", "ss_totalPasses", "ss_accuratePassesPercentage"]],
        ["advanced-playmaker", "Advanced Playmaker", "MF", ["ss_keyPasses", "ss_bigChancesCreated", "us_xa"]],
        ["shadow-striker", "Shadow Striker", "MF", ["fb_gls", "fb_sh", "us_np_xg"]],
        ["number-10", "Number 10", "MF", ["ss_keyPasses", "ss_bigChancesCreated", "ss_assists"]],
        ["half-space-creator", "Half-Space Creator", "MF", ["ss_keyPasses", "ss_accurateFinalThirdPasses", "us_xa"]],
        ["touchline-winger", "Touchline Winger", "FW", ["ss_accurateCrosses", "ss_successfulDribbles", "ss_keyPasses"]],
        ["inverted-winger", "Inverted Winger", "FW", ["ss_successfulDribbles", "fb_sh", "ss_keyPasses"]],
        ["inside-forward", "Inside Forward", "FW", ["fb_gls", "fb_sh", "us_np_xg"]],
        ["wide-playmaker", "Wide Playmaker", "FW", ["ss_keyPasses", "ss_bigChancesCreated", "us_xa"]],
        ["poacher", "Poacher", "FW", ["fb_gls", "fb_sh", "fb_sot", "us_xg"]],
        ["false-nine", "False Nine", "FW", ["fb_ast", "ss_keyPasses", "ss_accuratePassesPercentage", "us_xa"]],
        ["pressing-forward", "Pressing Forward", "FW", ["ss_possessionWonAttThird", "ss_tackles", "fb_sh"]],
        ["target-man", "Target Man", "FW", ["ss_aerialDuelsWon", "fb_ast", "fb_gls"]],
        ["advanced-forward", "Advanced Forward", "FW", ["fb_gls", "fb_sh", "us_np_xg"]],
        ["complete-forward", "Complete Forward", "FW", ["fb_gls", "fb_ast", "ss_aerialDuelsWon", "ss_keyPasses"]],
    ].map(([id, label, position, roleFields]) => ({
        id, label, position, metrics: roleFields.map(roleMetricId),
    })));
    // One full De Zerbi profile per position: every stat the squad review uses there, so the
    // Discovery fit score and the squad review measure players the same way. Players are
    // ranked, not filtered.
    const a = (id) => `advanced:${id}`, raw = (field) => `${datasetId}:${field}`;
    const deZerbiProfiles = [
        ["dz-goalkeeper", "De Zerbi goalkeeper (full profile)", "GK", [a("merged-goals-prevented"), a("merged-save-pct"), a("merged-high-claims"), a("merged-sweeper-actions"), a("merged-passes"), raw("ss_accuratePassesPercentage"), a("merged-long-balls"), raw("ss_accurateLongBallsPercentage")]],
        ["dz-centre-back", "De Zerbi centre-back (full profile)", "DF", [raw("ss_aerialDuelsWonPercentage"), a("merged-aerials-won"), a("merged-tackles-won"), a("merged-interceptions"), a("merged-clearances"), raw("ss_accuratePassesPercentage"), a("merged-long-balls"), a("merged-dribbled-past")]],
        ["dz-fullback", "De Zerbi full-back (full profile)", "DF", [a("merged-tackles-won"), a("merged-interceptions"), raw("ss_groundDuelsWonPercentage"), a("merged-dribbled-past"), a("merged-crosses"), a("merged-key-passes"), a("merged-final-third"), a("xa")]],
        ["dz-6", "De Zerbi No. 6 (full profile)", "MF", [a("merged-passes"), raw("ss_accuratePassesPercentage"), a("merged-final-third"), a("merged-interceptions"), a("merged-recoveries"), a("merged-tackles-won"), raw("ss_groundDuelsWonPercentage"), a("merged-dispossessed")]],
        ["dz-8", "De Zerbi No. 8 (full profile)", "MF", [a("merged-final-third"), a("merged-key-passes"), a("xa"), a("merged-dribbles"), a("merged-passes"), a("merged-tackles-won"), a("merged-interceptions"), a("merged-recoveries")]],
        ["dz-10", "De Zerbi No. 10 (full profile)", "MF", [a("merged-npxg"), a("xa"), a("merged-key-passes"), a("merged-dribbles"), a("merged-final-third"), a("shots")]],
        ["dz-winger", "De Zerbi winger (full profile)", "FW", [a("merged-npxg"), a("xa"), a("merged-key-passes"), a("merged-dribbles"), raw("ss_successfulDribblesPercentage"), a("merged-crosses")]],
        ["dz-striker", "De Zerbi striker (full profile)", "FW", [a("merged-npxg"), a("merged-np-goals"), a("shots"), a("xa"), a("merged-aerials-won"), raw("ss_aerialDuelsWonPercentage"), a("merged-key-passes"), a("merged-dispossessed")]],
    ];
    for (const [id, label, position, metrics] of deZerbiProfiles) discoveryRoles.push({ id, label, position, metrics });
    // Stats where a lower number is better; the fit score flips their percentile.
    const lowerIsBetter = new Set([a("merged-dribbled-past"), a("merged-dispossessed")]);
    discoveryRoles.push({
        id: "tottenham-complete-striker",
        label: "Tottenham Complete Striker",
        position: "FW",
        metrics: [
            "advanced:merged-npxg", "advanced:merged-np-goals",
            "advanced:merged-passes", "advanced:merged-key-passes", "advanced:xa",
            "advanced:merged-aerials-won", `${datasetId}:ss_aerialDuelsWonPercentage`,
            "advanced:merged-dispossessed",
        ],
    });
    const discoveryGroups = [
        { label: "Goalkeeper", ids: ["dz-goalkeeper", "goalkeeper", "traditional-keeper", "sweeper-keeper", "ball-playing-keeper"] },
        { label: "Centre back", ids: ["dz-centre-back", "centre-back", "stopper", "covering-centre-back", "ball-playing-centre-back", "progressive-centre-back"] },
        { label: "Fullback / wingback", ids: ["dz-fullback", "fullback", "defensive-fullback", "attacking-fullback", "inverted-fullback", "wingback"] },
        { label: "Defensive / central midfield", ids: ["dz-6", "dz-8", "defensive-midfielder", "central-midfielder", "holding-midfielder", "anchor", "deep-lying-playmaker", "ball-winning-midfielder", "box-to-box", "mezzala", "central-controller"] },
        { label: "Attacking midfield", ids: ["dz-10", "attacking-midfielder", "advanced-playmaker", "shadow-striker", "number-10", "half-space-creator"] },
        { label: "Winger", ids: ["dz-winger", "winger", "touchline-winger", "inverted-winger", "inside-forward", "wide-playmaker"] },
        { label: "Striker", ids: ["dz-striker", "striker", "poacher", "false-nine", "pressing-forward", "target-man", "advanced-forward", "complete-forward", "tottenham-complete-striker"] },
    ];

    const positionGroups = [
        { id: "goalkeeper", label: "Goalkeeper", position: "GK", ids: discoveryGroups[0].ids },
        { id: "centre-back", label: "Centre Back", position: "DF", ids: discoveryGroups[1].ids },
        { id: "fullback", label: "Fullback / Wingback", position: "DF", ids: discoveryGroups[2].ids },
        { id: "defensive-midfielder", label: "Defensive Midfielder", position: "MF", ids: ["dz-6", "defensive-midfielder", "holding-midfielder", "anchor", "deep-lying-playmaker", "ball-winning-midfielder"] },
        { id: "central-midfielder", label: "Central Midfielder", position: "MF", ids: ["dz-8", "central-midfielder", "deep-lying-playmaker", "box-to-box", "mezzala", "central-controller"] },
        { id: "attacking-midfielder", label: "Attacking Midfielder", position: "MF", ids: discoveryGroups[4].ids },
        { id: "winger", label: "Winger", position: "FW", ids: discoveryGroups[5].ids },
        { id: "striker", label: "Striker", position: "FW", ids: discoveryGroups[6].ids },
    ];
    const roleDescriptions = {
        ...Object.fromEntries(deZerbiProfiles.map(([id]) => [id, "Every stat the squad review uses for this position. Players are ranked by fit score (their average percentile across these stats) instead of being filtered out."])),
        "poacher": "Prioritizes penalty-area movement and finishing chances.",
        "false-nine": "Drops away from the defensive line to connect attacks.",
        "pressing-forward": "Leads pressure and disrupts opposition buildup.",
        "target-man": "Offers a focal point for direct passes and aerial contests.",
        "advanced-forward": "Attacks space behind the defensive line.",
        "complete-forward": "Combines finishing, link play and physical involvement.",
        "tottenham-complete-striker": "A Tottenham-focused starting profile for scoring threat, combination involvement, chance creation, aerial contests and ball security. Select Merged player seasons and an individual season; set your own thresholds. Lay-offs, miscontrols, pressing and runs behind are not measured by this profile. Verify source scope and use video to assess tactical fit.",
        "box-to-box": "Contributes across both defensive and attacking phases.",
        "deep-lying-playmaker": "Helps organize possession from deeper midfield areas.",
        "mezzala": "Operates in midfield half-spaces and supports forward movement.",
        "central-controller": "Helps circulate possession and organize central play.",
        "touchline-winger": "Provides width and creates from wide areas.",
        "inverted-winger": "Moves inward from a wide starting position.",
        "inside-forward": "Attacks central spaces from a wide starting position.",
        "wide-playmaker": "Creates opportunities while operating from wide areas.",
        "stopper": "Engages opponents and contests defensive actions.",
        "covering-centre-back": "Provides cover behind defensive engagements.",
        "ball-playing-centre-back": "Helps build possession through passing from defence.",
        "progressive-centre-back": "Looks to advance possession from the defensive line.",
        "traditional-keeper": "Focuses on goal protection and penalty-area actions.",
        "sweeper-keeper": "Supports defensive coverage beyond the goal line.",
        "ball-playing-keeper": "Contributes to buildup and distribution from goal.",
        "defensive-fullback": "Prioritizes defensive coverage in wide areas.",
        "attacking-fullback": "Supports wide attacks and delivery from deeper areas.",
        "inverted-fullback": "Moves into central areas during possession.",
        "wingback": "Covers the flank in defensive and attacking phases.",
        "holding-midfielder": "Occupies deeper midfield areas and supports possession.",
        "anchor": "Protects central defensive space from a deeper position.",
        "ball-winning-midfielder": "Contests possession and supports defensive recovery.",
        "advanced-playmaker": "Creates opportunities from advanced midfield areas.",
        "shadow-striker": "Makes attacking runs from behind the forward line.",
        "number-10": "Connects midfield and attack from an advanced central area.",
        "half-space-creator": "Creates from spaces between central and wide channels.",
    };
    const deZerbiRecommendations = {
        "ball-playing-keeper": "Distribution from the goalkeeper can invite pressure and initiate buildup.",
        "ball-playing-centre-back": "Passing from the defensive line can draw opponents out and connect buildup through pressure.",
        "progressive-centre-back": "Advancing possession from defence can break lines after opponents commit to the press.",
        "inverted-fullback": "Moving inside can create a central numerical advantage and support attacking rotations.",
        "holding-midfielder": "A deeper midfielder can offer a central passing outlet and help protect defensive transitions.",
        "deep-lying-playmaker": "Passing from deep can connect the buildup and progress through central pressing lines.",
        "central-controller": "Central circulation can attract pressure and find the next passing outlet.",
        "mezzala": "Movement through the half-spaces can support rotations and create local overloads.",
        "half-space-creator": "Creating between the lines supports central combinations and attacking rotations.",
        "touchline-winger": "Holding width stretches the defensive shape and creates space for central combinations.",
        "false-nine": "Dropping toward midfield can create an extra passing option and draw defenders out of position.",
        "pressing-forward": "Leading pressure can disrupt buildup and support counterpressing after possession is lost.",
        "tottenham-complete-striker": "A combination of scoring threat, link involvement and aerial competition can support a striker who both connects attacks and threatens the goal. The selected metrics do not measure pressing, runs or link-play quality.",
    };
    for (const role of discoveryRoles) role.description = roleDescriptions[role.id] || `A flexible ${role.label.toLowerCase()} research lens; tactical responsibilities depend on context.`;
    const api = { datasets, roles, discoveryRoles, discoveryGroups, positionGroups, deZerbiRecommendations, lowerIsBetter, metric, metricGroup, metricGroupOrder };
    if (typeof module !== "undefined" && module.exports) module.exports = api;
    else root.ScoutingCatalogue = api;
})(globalThis);
