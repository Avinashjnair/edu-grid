-- ════════════════════════════════════════════════════════════════════
-- Edu-Grid LMS — PRODUCTION seed: initial GLOBAL_ADMIN account only.
--
--   Email:    superadmin@edugrid.app
--   Password: ChangeMe@2026   (must_change_password = TRUE → forced change on first login)
--
-- Change the email below before importing if you prefer a different login.
-- ════════════════════════════════════════════════════════════════════
INSERT INTO users (id, institution_id, email, password_hash, name, role, must_change_password)
VALUES ('00000000-0000-4000-8000-000000000001', NULL, 'superadmin@edugrid.app',
        '$2y$12$pBpLARXxCK6QX8K6QC0UN.WXxVxMy14PuCZwWy1bj/VYnIVw9Ny3G',
        'Platform Super Admin', 'GLOBAL_ADMIN', TRUE);
