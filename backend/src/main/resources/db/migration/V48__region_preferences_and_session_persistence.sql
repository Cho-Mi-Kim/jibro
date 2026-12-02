-- Existing accounts keep their current onboarding state; only new accounts are prompted.
ALTER TABLE app_user ALTER COLUMN interest_region TYPE varchar(200);
ALTER TABLE app_user ADD COLUMN region_prompt_pending boolean NOT NULL DEFAULT false;
ALTER TABLE app_user ALTER COLUMN region_prompt_pending SET DEFAULT true;

-- Preserve existing sessions. New sessions explicitly carry the member's choice.
ALTER TABLE auth_session ADD COLUMN persistent boolean NOT NULL DEFAULT true;
