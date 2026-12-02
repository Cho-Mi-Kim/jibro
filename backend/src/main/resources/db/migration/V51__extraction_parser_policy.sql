-- Existing excerpts may predate structural PDF/HWPX parsing fixes. Keep their history,
-- but let eligible active notices be extracted once under the current parser policy.
ALTER TABLE notice_extraction ADD COLUMN parser_policy text NOT NULL DEFAULT 'legacy';
ALTER TABLE notice_extraction ALTER COLUMN parser_policy SET DEFAULT 'document-context-v1';
