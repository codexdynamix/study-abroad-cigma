CREATE TABLE IF NOT EXISTS inquiries (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  reference_code VARCHAR(32) NOT NULL,
  lead_name VARCHAR(120) NOT NULL DEFAULT '',
  country_of_origin VARCHAR(120) NOT NULL DEFAULT '',
  destination ENUM('Serbia', 'Georgia', 'Both') NOT NULL,
  program_id VARCHAR(120) NOT NULL DEFAULT '',
  program_title VARCHAR(240) NOT NULL DEFAULT '',
  intake_plan VARCHAR(80) NOT NULL,
  preferred_channel ENUM('email', 'whatsapp', 'phone') NOT NULL,
  contact_handle VARCHAR(160) NOT NULL DEFAULT '',
  visitor_session_id VARCHAR(80) NOT NULL DEFAULT '',
  questions TEXT NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'new',
  priority VARCHAR(20) NOT NULL DEFAULT 'normal',
  assigned_advisor VARCHAR(120) NOT NULL DEFAULT '',
  internal_notes TEXT NULL,
  next_followup_at DATETIME NULL,
  checklist JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_inquiries_reference_code (reference_code),
  KEY ix_inquiries_created_at (created_at),
  KEY ix_inquiries_status (status),
  KEY ix_inquiries_followup (next_followup_at),
  KEY ix_inquiries_visitor_session (visitor_session_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS lead_activities (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  inquiry_id BIGINT UNSIGNED NOT NULL,
  actor_name VARCHAR(160) NOT NULL DEFAULT 'Admin',
  activity_type VARCHAR(40) NOT NULL DEFAULT 'note',
  summary VARCHAR(500) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_lead_activities_inquiry_created (inquiry_id, created_at),
  CONSTRAINT fk_lead_activities_inquiry FOREIGN KEY (inquiry_id) REFERENCES inquiries (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS visitor_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  session_id VARCHAR(80) NOT NULL,
  path VARCHAR(180) NOT NULL DEFAULT '/',
  event_type VARCHAR(40) NOT NULL DEFAULT 'page_view',
  event_label VARCHAR(240) NOT NULL DEFAULT '',
  country_filter VARCHAR(40) NOT NULL DEFAULT '',
  referrer VARCHAR(240) NOT NULL DEFAULT '',
  viewport_width INT UNSIGNED NOT NULL DEFAULT 0,
  user_agent VARCHAR(260) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_visitor_logs_created (created_at),
  KEY ix_visitor_logs_event (event_type),
  KEY ix_visitor_logs_session (session_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS site_config (
  section_key VARCHAR(120) NOT NULL,
  payload JSON NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (section_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS admin_credentials (
  id TINYINT UNSIGNED NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  salt VARCHAR(64) NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS admin_sessions (
  token_hash CHAR(64) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at DATETIME NOT NULL,
  advisor_id BIGINT UNSIGNED NULL,
  advisor_name VARCHAR(160) NOT NULL DEFAULT 'Master Admin',
  advisor_role VARCHAR(40) NOT NULL DEFAULT 'admin',
  PRIMARY KEY (token_hash),
  KEY ix_admin_sessions_expiry (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS admin_advisors (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(160) NOT NULL,
  email VARCHAR(254) NOT NULL,
  role VARCHAR(40) NOT NULL DEFAULT 'advisor',
  password_hash VARCHAR(255) NOT NULL,
  salt VARCHAR(64) NOT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_admin_advisors_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  actor_name VARCHAR(160) NOT NULL,
  action VARCHAR(120) NOT NULL,
  target VARCHAR(160) NOT NULL DEFAULT '',
  detail VARCHAR(1000) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_audit_logs_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;