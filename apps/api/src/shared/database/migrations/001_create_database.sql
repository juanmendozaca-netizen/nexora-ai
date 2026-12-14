-- Migration 001: Create NEXORA AI database
-- Safe / non-destructive: creates database only if it does not exist.

CREATE DATABASE IF NOT EXISTS nexora_ai
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE nexora_ai;
