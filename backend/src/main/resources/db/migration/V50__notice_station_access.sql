CREATE TABLE notice_station_access (
    notice_id uuid PRIMARY KEY REFERENCES notice(id) ON DELETE CASCADE,
    source_fingerprint text NOT NULL,
    results jsonb NOT NULL DEFAULT '[]',
    checked_at timestamptz,
    expires_at timestamptz,
    next_check_at timestamptz NOT NULL DEFAULT now(),
    token uuid,
    outcome varchar(40) NOT NULL DEFAULT 'PENDING'
);
CREATE INDEX notice_station_access_due ON notice_station_access(next_check_at);
CREATE TABLE station_api_usage (
    usage_day date NOT NULL,
    api_group varchar(16) NOT NULL,
    requests integer NOT NULL CHECK (requests > 0),
    PRIMARY KEY(usage_day, api_group)
);
