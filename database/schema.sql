-- Study Abroad (Cigma Educational Consultants) — MySQL 8.0+ / MariaDB Schema
-- Charset: utf8mb4 for full Unicode support across student names, cities, and notes.

CREATE DATABASE IF NOT EXISTS `study_abroad_cigma`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `study_abroad_cigma`;

-- Live CMS section overrides (siteInfo, contactChannels, institutions, programs,
-- cityBudgets, places, mediaSlots, livingConditions)
CREATE TABLE IF NOT EXISTS `site_config` (
  `section_key` VARCHAR(64) NOT NULL,
  `payload` JSON NOT NULL,
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`section_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Student guidance inquiries & CRM pipeline records
CREATE TABLE IF NOT EXISTS `inquiries` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `reference_code` VARCHAR(32) NOT NULL,
  `lead_name` VARCHAR(120) NOT NULL DEFAULT '',
  `country_of_origin` VARCHAR(120) NOT NULL DEFAULT '',
  `destination` ENUM('Serbia', 'Georgia', 'Both') NOT NULL,
  `program_id` VARCHAR(120) NOT NULL DEFAULT '',
  `program_title` VARCHAR(240) NOT NULL DEFAULT '',
  `intake_plan` VARCHAR(80) NOT NULL,
  `preferred_channel` ENUM('email', 'whatsapp', 'phone') NOT NULL DEFAULT 'email',
  `contact_handle` VARCHAR(160) NOT NULL DEFAULT '',
  `questions` TEXT NOT NULL,
  `status` ENUM('new', 'contacted', 'qualified', 'applied', 'archived') NOT NULL DEFAULT 'new',
  `priority` ENUM('low', 'normal', 'high', 'urgent') NOT NULL DEFAULT 'normal',
  `assigned_advisor` VARCHAR(120) NOT NULL DEFAULT '',
  `internal_notes` TEXT NOT NULL,
  `visitor_session_id` VARCHAR(80) NOT NULL DEFAULT '',
  `next_followup_at` DATETIME(3) NULL DEFAULT NULL,
  `checklist` JSON NOT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_inquiries_reference_code` (`reference_code`),
  KEY `idx_inquiries_status` (`status`),
  KEY `idx_inquiries_followup` (`next_followup_at`),
  KEY `idx_inquiries_visitor_sid` (`visitor_session_id`),
  KEY `idx_inquiries_created_at` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Per-lead CRM activity timeline
CREATE TABLE IF NOT EXISTS `lead_activities` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `inquiry_id` BIGINT UNSIGNED NOT NULL,
  `actor_name` VARCHAR(120) NOT NULL DEFAULT 'Admin',
  `activity_type` VARCHAR(32) NOT NULL DEFAULT 'note',
  `summary` TEXT NOT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_lead_activities_inquiry` (`inquiry_id`, `created_at`),
  CONSTRAINT `fk_lead_activities_inquiry`
    FOREIGN KEY (`inquiry_id`) REFERENCES `inquiries` (`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Public site visitor funnel & analytics telemetry
CREATE TABLE IF NOT EXISTS `visitor_logs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `session_id` VARCHAR(80) NOT NULL,
  `path` VARCHAR(180) NOT NULL DEFAULT '/',
  `event_type` VARCHAR(40) NOT NULL DEFAULT 'page_view',
  `event_label` VARCHAR(240) NOT NULL DEFAULT '',
  `country_filter` VARCHAR(40) NOT NULL DEFAULT '',
  `referrer` VARCHAR(240) NOT NULL DEFAULT '',
  `viewport_width` INT UNSIGNED NOT NULL DEFAULT 0,
  `user_agent` VARCHAR(260) NOT NULL DEFAULT '',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_visitor_logs_created_at` (`created_at`),
  KEY `idx_visitor_logs_event_type` (`event_type`),
  KEY `idx_visitor_logs_session_id` (`session_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Master backoffice passcode (single row id = 1 when claimed via UI)
CREATE TABLE IF NOT EXISTS `admin_credentials` (
  `id` TINYINT UNSIGNED NOT NULL DEFAULT 1,
  `password_hash` VARCHAR(255) NOT NULL,
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Individual advisor / admin accounts
CREATE TABLE IF NOT EXISTS `admin_advisors` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(80) NOT NULL,
  `email` VARCHAR(160) NOT NULL,
  `role` ENUM('admin', 'advisor') NOT NULL DEFAULT 'advisor',
  `password_hash` VARCHAR(255) NOT NULL,
  `active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_admin_advisors_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Bearer session tokens (SHA-256 hex digest of raw token)
CREATE TABLE IF NOT EXISTS `admin_sessions` (
  `token_hash` CHAR(64) NOT NULL,
  `advisor_id` BIGINT UNSIGNED NULL DEFAULT NULL,
  `advisor_name` VARCHAR(120) NOT NULL DEFAULT 'Master Admin',
  `advisor_role` ENUM('admin', 'advisor') NOT NULL DEFAULT 'admin',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `expires_at` DATETIME(3) NOT NULL,
  PRIMARY KEY (`token_hash`),
  KEY `idx_admin_sessions_expires` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Backoffice security & CMS/CRM audit log
CREATE TABLE IF NOT EXISTS `audit_logs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `actor_name` VARCHAR(120) NOT NULL,
  `action` VARCHAR(64) NOT NULL,
  `target` VARCHAR(160) NOT NULL DEFAULT '',
  `detail` TEXT NOT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_audit_logs_created_at` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
