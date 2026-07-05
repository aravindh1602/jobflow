-- Sample data. Password for the demo user is: Password123!
USE jobflow;

INSERT INTO users (name, email, password_hash) VALUES
('Ada Admin', 'ada@example.com', '$2b$10$8K1p/a0dURXAmZgYnV1CuOFxJDN2Qwqz9c9GhbUqQIoOAV5DkzOJq');

INSERT INTO organizations (name, slug, owner_id) VALUES
('Acme Corp', 'acme-corp', 1);

INSERT INTO org_members (org_id, user_id, role) VALUES
(1, 1, 'admin');

INSERT INTO projects (org_id, name, description) VALUES
(1, 'Billing System', 'Handles invoices and payment reminders');

INSERT INTO queues (project_id, name, concurrency_limit) VALUES
(1, 'default', 3),
(1, 'emails', 5);

INSERT INTO jobs (queue_id, type, payload, priority, status, run_at, max_retries) VALUES
(2, 'send_email', JSON_OBJECT('to', 'customer@example.com', 'subject', 'Invoice due'), 'normal', 'pending', NOW(), 3);
