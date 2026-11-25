-- RELINK: add optional anonymity flag to lost_item for existing databases.
-- Additive only: this migration does not update or delete existing rows.
-- Existing rows receive FALSE; the column remains nullable for legacy ORM compatibility.
USE relink;

SET @relink_lost_item_table_exists = (
  SELECT COUNT(*) FROM information_schema.tables
  WHERE table_schema = 'relink' AND table_name = 'lost_item'
);
SET @relink_anonymous_column_exists = (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = 'relink' AND table_name = 'lost_item' AND column_name = 'anonymous'
);
SET @relink_anonymous_sql = CASE
  WHEN @relink_lost_item_table_exists = 0 THEN
    'SELECT ''SKIP: lost_item table not yet created'' AS migration_status'
  WHEN @relink_anonymous_column_exists = 1 THEN
    'SELECT ''OK: lost_item.anonymous already exists'' AS migration_status'
  ELSE
    'ALTER TABLE `relink`.`lost_item` ADD COLUMN `anonymous` BIT(1) NULL DEFAULT b''0'''
END;
PREPARE relink_anonymous_migration FROM @relink_anonymous_sql;
EXECUTE relink_anonymous_migration;
DEALLOCATE PREPARE relink_anonymous_migration;

SELECT column_name, column_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'relink' AND table_name = 'lost_item' AND column_name = 'anonymous';
