-- Migration 003: Create conversations table

USE nexora_ai;

CREATE TABLE IF NOT EXISTS conversations (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  customer_id BIGINT UNSIGNED NULL,
  session_token CHAR(36) NOT NULL,
  title VARCHAR(160) NULL,
  channel ENUM('web', 'mobile') NOT NULL DEFAULT 'web',
  status ENUM('open', 'closed', 'archived') NOT NULL DEFAULT 'open',
  started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ended_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_conversations_session_token (session_token),
  KEY idx_conversations_customer_id (customer_id),
  KEY idx_conversations_status_created_at (status, created_at),
  CONSTRAINT fk_conversations_customer
    FOREIGN KEY (customer_id) REFERENCES customers (id)
    ON DELETE SET NULL
    ON UPDATE CASCADE,
  CONSTRAINT chk_conversations_ended_at
    CHECK (ended_at IS NULL OR ended_at >= started_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
