-- Run once on an existing Hostinger database after the assessments table exists.
-- These fields let us measure bookings and email outcomes without losing the raw assessment.
ALTER TABLE assessments
  ADD COLUMN booking_status ENUM('pending', 'booked', 'not_booked') NOT NULL DEFAULT 'pending' AFTER context_json,
  ADD COLUMN booked_at DATETIME NULL DEFAULT NULL AFTER booking_status,
  ADD COLUMN booking_id VARCHAR(100) NULL AFTER booked_at,
  ADD COLUMN booking_source VARCHAR(50) NULL AFTER booking_id,
  ADD COLUMN email_outcome ENUM('pending', 'booking_confirmation', 'no_booking_result', 'failed') NOT NULL DEFAULT 'pending' AFTER booking_source,
  ADD COLUMN updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP AFTER created_at;

CREATE INDEX idx_assessments_booking_status ON assessments (booking_status);
