-- Migration 001: tracking fields for GHL sync.
-- Run once in phpMyAdmin after taking a database backup.
-- Safe for existing rows: new columns are nullable / have a default.
ALTER TABLE assessments
  ADD COLUMN ghl_contact_id VARCHAR(64) NULL AFTER context_json,
  ADD COLUMN ghl_sync_status VARCHAR(24) NOT NULL DEFAULT 'pending' AFTER ghl_contact_id,
  ADD COLUMN ghl_synced_at DATETIME NULL AFTER ghl_sync_status,
  ADD COLUMN ghl_error TEXT NULL AFTER ghl_synced_at;

CREATE INDEX idx_assessments_email_created ON assessments (email, created_at);
CREATE INDEX idx_assessments_ghl_status ON assessments (ghl_sync_status);
