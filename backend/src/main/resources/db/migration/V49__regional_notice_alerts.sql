-- Existing publications are a baseline, never a deployment-time notification batch.
ALTER TABLE notice ADD COLUMN first_listed_at timestamptz;
UPDATE notice SET first_listed_at = transaction_timestamp()
WHERE basic_review = 'PASS'
   OR EXISTS (SELECT 1 FROM published_notice_version v WHERE v.notice_id = notice.id)
   OR EXISTS (SELECT 1 FROM review_audit a WHERE a.notice_id = notice.id AND a.basic_review = 'PASS');

CREATE FUNCTION remember_notice_first_listing() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'UPDATE' AND OLD.first_listed_at IS NOT NULL THEN
        NEW.first_listed_at := OLD.first_listed_at;
    ELSIF NEW.basic_review = 'PASS' AND NOT NEW.service_excluded
          AND (NEW.source_key IS NULL OR NEW.source_key NOT LIKE 'local-sample-%') THEN
        NEW.first_listed_at := clock_timestamp();
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER notice_first_listing BEFORE INSERT OR UPDATE ON notice
FOR EACH ROW EXECUTE FUNCTION remember_notice_first_listing();
CREATE INDEX notice_first_listing_idx ON notice(first_listed_at) WHERE first_listed_at IS NOT NULL;

ALTER TABLE app_user ADD COLUMN regions_changed_at timestamptz NOT NULL DEFAULT transaction_timestamp();
ALTER TABLE alert_preferences ADD COLUMN enabled_since timestamptz NOT NULL DEFAULT transaction_timestamp();
