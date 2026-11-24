-- RELINK: legacy MySQL users.id -> users.user_id
-- One-time upgrade for existing local databases created with an older schema.
-- Back up the relink database before using this file.
-- Requires MySQL 8.0+; no rows are deleted, and foreign-key references are updated by MySQL.
-- Safe to run again after a successful migration.
USE relink;

SET @relink_has_legacy_id = (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = 'relink' AND table_name = 'users' AND column_name = 'id'
);
SET @relink_has_user_id = (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = 'relink' AND table_name = 'users' AND column_name = 'user_id'
);

SET @relink_user_id_sql = CASE
  WHEN @relink_has_legacy_id = 1 AND @relink_has_user_id = 0 THEN
    'ALTER TABLE `relink`.`users` RENAME COLUMN `id` TO `user_id`'
  WHEN @relink_has_legacy_id = 0 AND @relink_has_user_id = 1 THEN
    'SELECT ''OK: users.user_id already exists'' AS migration_status'
  WHEN @relink_has_legacy_id = 0 AND @relink_has_user_id = 0 THEN
    'SELECT ''SKIP: users table not yet created'' AS migration_status'
  ELSE
    'SELECT ''REVIEW REQUIRED: both id and user_id exist'' AS migration_status'
END;

PREPARE relink_user_id_migration FROM @relink_user_id_sql;
EXECUTE relink_user_id_migration;
DEALLOCATE PREPARE relink_user_id_migration;

-- Expected after migration: user_id BIGINT, PRI, auto_increment.
SELECT column_name, column_type, column_key, extra
FROM information_schema.columns
WHERE table_schema = 'relink' AND table_name = 'users'
  AND column_name IN ('id', 'user_id');
