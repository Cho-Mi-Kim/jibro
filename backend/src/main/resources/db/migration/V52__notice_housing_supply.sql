CREATE TABLE notice_housing_supply (
    notice_id uuid PRIMARY KEY REFERENCES notice(id) ON DELETE CASCADE,
    source_revision integer NOT NULL,
    source_fingerprint text NOT NULL,
    official_url text NOT NULL,
    extraction_fingerprint text NOT NULL DEFAULT '',
    source_sha256 varchar(64),
    results jsonb NOT NULL DEFAULT '[]',
    checked_at timestamptz,
    expires_at timestamptz,
    next_check_at timestamptz NOT NULL DEFAULT now(),
    token uuid,
    outcome varchar(40) NOT NULL DEFAULT 'PENDING'
);
CREATE INDEX notice_housing_supply_due ON notice_housing_supply(next_check_at);
