-- Seed 001: Fictional customers for local development & testing
-- Safe / idempotent: uses INSERT IGNORE based on unique email.

USE nexora_ai;

INSERT IGNORE INTO customers (full_name, email, phone, status)
VALUES
  ('Lucia Fernandez', 'lucia.fernandez@example.test', '+51-900-000-001', 'active'),
  ('Mateo Rojas', 'mateo.rojas@example.test', '+51-900-000-002', 'active'),
  ('Camila Silva', 'camila.silva@example.test', '+51-900-000-003', 'active'),
  ('Diego Paredes', 'diego.paredes@example.test', '+51-900-000-004', 'inactive');
