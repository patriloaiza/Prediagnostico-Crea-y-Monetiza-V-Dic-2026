-- Run once on an existing Hostinger database after the assessments table exists.
-- The outbox preserves each assessment-to-GHL synchronization task for retries.
CREATE TABLE IF NOT EXISTS ghl_sync_jobs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  assessment_id CHAR(36) NOT NULL,
  status ENUM('pending', 'processing', 'completed', 'failed') NOT NULL DEFAULT 'pending',
  attempts INT UNSIGNED NOT NULL DEFAULT 0,
  available_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_error VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  completed_at TIMESTAMP NULL DEFAULT NULL,
  UNIQUE KEY uq_ghl_sync_assessment (assessment_id),
  INDEX idx_ghl_sync_queue (status, available_at, created_at),
  CONSTRAINT fk_ghl_sync_assessment
    FOREIGN KEY (assessment_id) REFERENCES assessments(id)
    ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
