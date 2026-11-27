CREATE TABLE IF NOT EXISTS fpl_draft_current (
    entity_type VARCHAR(40) NOT NULL,
    entity_key VARCHAR(180) NOT NULL,
    payload JSON NOT NULL,
    refreshed_at DATETIME(6) NOT NULL,
    PRIMARY KEY (entity_type, entity_key),
    KEY idx_fpl_draft_current_refreshed (refreshed_at)
);

CREATE TABLE IF NOT EXISTS fpl_draft_snapshots (
    snapshot_id BIGINT NOT NULL AUTO_INCREMENT,
    endpoint VARCHAR(240) NOT NULL,
    fetched_at DATETIME(6) NOT NULL,
    payload_sha256 CHAR(64) NOT NULL,
    payload JSON NOT NULL,
    PRIMARY KEY (snapshot_id),
    KEY idx_fpl_draft_snapshots_endpoint_time (endpoint, fetched_at)
);

CREATE TABLE IF NOT EXISTS fpl_draft_sync_runs (
    run_id CHAR(36) NOT NULL,
    started_at DATETIME(6) NOT NULL,
    completed_at DATETIME(6) NOT NULL,
    outcome VARCHAR(20) NOT NULL,
    report JSON NOT NULL,
    PRIMARY KEY (run_id),
    KEY idx_fpl_draft_sync_runs_time (started_at)
);
