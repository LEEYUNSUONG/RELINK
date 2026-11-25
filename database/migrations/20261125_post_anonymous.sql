-- RELINK: add anonymous-post flags to marketplace products and team recruitment.
-- Additive and idempotent: existing records are preserved and receive FALSE.
USE relink;

-- Product posts
SET @relink_product_table_exists = (
  SELECT COUNT(*) FROM information_schema.tables
  WHERE table_schema = 'relink' AND table_name = 'product'
);
SET @relink_product_anonymous_exists = (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = 'relink' AND table_name = 'product' AND column_name = 'anonymous'
);
SET @relink_product_anonymous_sql = CASE
  WHEN @relink_product_table_exists = 0 THEN
    'SELECT ''SKIP: product table not yet created'' AS migration_status'
  WHEN @relink_product_anonymous_exists = 1 THEN
    'SELECT ''OK: product.anonymous already exists'' AS migration_status'
  ELSE
    'ALTER TABLE `relink`.`product` ADD COLUMN `anonymous` BIT(1) NULL DEFAULT b''0'''
END;
PREPARE relink_product_anonymous_migration FROM @relink_product_anonymous_sql;
EXECUTE relink_product_anonymous_migration;
DEALLOCATE PREPARE relink_product_anonymous_migration;

-- Team recruitment posts (ProjectTeam entity; physical table name uses snake_case)
SET @relink_team_table_exists = (
  SELECT COUNT(*) FROM information_schema.tables
  WHERE table_schema = 'relink' AND table_name = 'project_team'
);
SET @relink_team_anonymous_exists = (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = 'relink' AND table_name = 'project_team' AND column_name = 'anonymous'
);
SET @relink_team_anonymous_sql = CASE
  WHEN @relink_team_table_exists = 0 THEN
    'SELECT ''SKIP: project_team table not yet created'' AS migration_status'
  WHEN @relink_team_anonymous_exists = 1 THEN
    'SELECT ''OK: project_team.anonymous already exists'' AS migration_status'
  ELSE
    'ALTER TABLE `relink`.`project_team` ADD COLUMN `anonymous` BIT(1) NULL DEFAULT b''0'''
END;
PREPARE relink_team_anonymous_migration FROM @relink_team_anonymous_sql;
EXECUTE relink_team_anonymous_migration;
DEALLOCATE PREPARE relink_team_anonymous_migration;

SELECT table_name, column_name, column_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'relink'
  AND column_name = 'anonymous'
  AND table_name IN ('product', 'project_team')
ORDER BY table_name;
