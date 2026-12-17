-- Run once on an existing database after migrations 001 and 002.
-- Adds a hashed bearer token so result pages are not accessible by UUID alone.
ALTER TABLE assessments
  ADD COLUMN result_token_hash CHAR(64) NULL AFTER context_json;
