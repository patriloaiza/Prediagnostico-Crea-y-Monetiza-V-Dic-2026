CREATE TABLE IF NOT EXISTS assessments (
  id CHAR(36) NOT NULL PRIMARY KEY,
  email VARCHAR(254) NOT NULL,
  contact_json JSON NOT NULL,
  answers_json JSON NOT NULL,
  result_json JSON NOT NULL,
  context_json JSON NULL,
  result_token_hash CHAR(64) NULL,
  booking_status ENUM('pending', 'booked', 'not_booked') NOT NULL DEFAULT 'pending',
  booked_at DATETIME NULL DEFAULT NULL,
  booking_id VARCHAR(100) NULL,
  booking_source VARCHAR(50) NULL,
  email_outcome ENUM('pending', 'booking_confirmation', 'no_booking_result', 'failed') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_assessments_email (email),
  INDEX idx_assessments_created_at (created_at),
  INDEX idx_assessments_booking_status (booking_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- Durable integration outbox: an assessment is committed before any CRM request.
-- Failed or interrupted sync attempts remain queued for automatic retry.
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
