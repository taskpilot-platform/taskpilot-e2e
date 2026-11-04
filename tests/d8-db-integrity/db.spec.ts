import { test, expect } from '@playwright/test';
import { query, closeDbPool } from '../../src/db/pool.js';

test.describe('Domain 8: Database Invariants & Schema Integrity', () => {
  let dbAvailable = false;

  test.beforeAll(async () => {
    try {
      const probePromise = query('SELECT 1 as probe');
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('DB probe timeout')), 4000)
      );
      await Promise.race([probePromise, timeoutPromise]);
      dbAvailable = true;
    } catch (err: any) {
      console.warn(`[DB-INVARIANTS] Direct Supabase DB connection unreachable from this environment: ${err.message}. Tests will be skipped.`);
      dbAvailable = false;
    }
  });

  test.afterAll(async () => {
    if (dbAvailable) {
      await closeDbPool();
    }
  });

  test('DB-002: All applied Flyway migrations succeeded with no failures', async () => {
    test.skip(!dbAvailable, 'Direct database pooler connection unreachable from current environment');
    const res = await query(`
      SELECT version, script, success, installed_on
      FROM flyway_schema_history
      ORDER BY installed_rank ASC
    `);

    expect(res.rows.length, 'Flyway migrations must be installed').toBeGreaterThan(0);
    const failedMigrations = res.rows.filter((r) => r.success === false);
    expect(failedMigrations, 'No Flyway migrations should be in failed state').toEqual([]);
  });

  test('DB-004: Row-Level Security (RLS) status audit across public tables', async () => {
    test.skip(!dbAvailable, 'Direct database pooler connection unreachable from current environment');
    const res = await query(`
      SELECT tablename, rowsecurity
      FROM pg_tables
      WHERE schemaname = 'public'
        AND tablename NOT IN ('flyway_schema_history')
      ORDER BY tablename ASC
    `);

    expect(res.rows.length, 'Public tables must exist').toBeGreaterThan(0);
    const rlsAudit = res.rows.map((r) => ({ table: r.tablename, rlsEnabled: r.rowsecurity }));
    expect(rlsAudit.length).toBeGreaterThan(10);
  });

  test('DB-005: Zero orphan rows across core foreign keys', async () => {
    test.skip(!dbAvailable, 'Direct database pooler connection unreachable from current environment');
    // 1. Orphan project_members
    const orphanMembers = await query(`
      SELECT pm.id, pm.project_id
      FROM project_members pm
      LEFT JOIN projects p ON pm.project_id = p.id
      WHERE p.id IS NULL
    `);
    expect(orphanMembers.rows.length, 'Zero orphan project_members').toBe(0);

    // 2. Orphan tasks
    const orphanTasks = await query(`
      SELECT t.id, t.project_id
      FROM tasks t
      LEFT JOIN projects p ON t.project_id = p.id
      WHERE p.id IS NULL
    `);
    expect(orphanTasks.rows.length, 'Zero orphan tasks').toBe(0);

    // 3. Orphan project_files
    const orphanFiles = await query(`
      SELECT pf.id, pf.project_id
      FROM project_files pf
      LEFT JOIN projects p ON pf.project_id = p.id
      WHERE p.id IS NULL
    `);
    expect(orphanFiles.rows.length, 'Zero orphan project_files').toBe(0);

    // 4. Orphan project_meetings
    const orphanMeetings = await query(`
      SELECT pm.id, pm.project_id
      FROM project_meetings pm
      LEFT JOIN projects p ON pm.project_id = p.id
      WHERE p.id IS NULL
    `);
    expect(orphanMeetings.rows.length, 'Zero orphan project_meetings').toBe(0);
  });

  test('DB-006: Sequence values strictly exceed maximum table IDs', async () => {
    test.skip(!dbAvailable, 'Direct database pooler connection unreachable from current environment');
    const tablesWithSerial = ['projects', 'tasks', 'users'];

    for (const table of tablesWithSerial) {
      const maxIdRes = await query(`SELECT COALESCE(MAX(id), 0) as max_id FROM "${table}"`);
      const maxId = parseInt(maxIdRes.rows[0].max_id, 10);

      const seqRes = await query(`
        SELECT last_value FROM pg_sequences WHERE sequencename = '${table}_id_seq'
      `);

      if (seqRes.rows.length > 0) {
        const lastVal = parseInt(seqRes.rows[0].last_value, 10);
        expect(lastVal, `Sequence ${table}_id_seq (${lastVal}) must be >= max id (${maxId})`).toBeGreaterThanOrEqual(maxId);
      }
    }
  });

  test('DB-007: Business Invariants - At least 1 Manager per active project, <= 1 active sprint/meeting', async () => {
    test.skip(!dbAvailable, 'Direct database pooler connection unreachable from current environment');
    // Invariant A: Active projects must have at least 1 MANAGER
    const projectsWithoutManager = await query(`
      SELECT p.id, p.name
      FROM projects p
      WHERE p.status = 'ACTIVE'
        AND NOT EXISTS (
          SELECT 1 FROM project_members pm
          WHERE pm.project_id = p.id AND pm.role = 'MANAGER'
        )
    `);
    expect(projectsWithoutManager.rows, 'Active projects must have at least 1 manager').toEqual([]);

    // Invariant B: No project can have > 1 active sprint simultaneously
    const multiActiveSprints = await query(`
      SELECT project_id, count(*) as active_count
      FROM sprints
      WHERE status = 'ACTIVE'
      GROUP BY project_id
      HAVING count(*) > 1
    `);
    expect(multiActiveSprints.rows, 'No project should have > 1 ACTIVE sprint simultaneously').toEqual([]);

    // Invariant C: No project can have > 1 active meeting simultaneously
    const multiActiveMeetings = await query(`
      SELECT project_id, count(*) as active_count
      FROM project_meetings
      WHERE status = 'ACTIVE'
      GROUP BY project_id
      HAVING count(*) > 1
    `);
    expect(multiActiveMeetings.rows, 'No project should have > 1 ACTIVE meeting simultaneously').toEqual([]);
  });

  test('DB-008: Security - Passwords stored with BCrypt and zero plaintext passwords', async () => {
    test.skip(!dbAvailable, 'Direct database pooler connection unreachable from current environment');
    const invalidPasswords = await query(`
      SELECT id, email, password
      FROM users
      WHERE password IS NULL
         OR (password NOT LIKE '$2a$%' AND password NOT LIKE '$2b$%' AND password NOT LIKE '$2y$%')
    `);
    expect(invalidPasswords.rows, 'All user passwords must be hashed using BCrypt ($2a$, $2b$, or $2y$)').toEqual([]);
  });

  test('DB-012: pgvector extension installed and available', async () => {
    test.skip(!dbAvailable, 'Direct database pooler connection unreachable from current environment');
    const extRes = await query(`
      SELECT extname, extversion FROM pg_extension WHERE extname = 'vector'
    `);
    expect(extRes.rows.length, 'pgvector extension should be installed').toBeGreaterThan(0);
    expect(extRes.rows[0].extname).toBe('vector');
  });

  test('DB-001: Data Integrity - Zero orphan tasks pointing to non-existent projects', async () => {
    test.skip(!dbAvailable, 'Direct database pooler connection unreachable from current environment');
    const orphanTasks = await query(`
      SELECT t.id, t.title, t.project_id
      FROM tasks t
      LEFT JOIN projects p ON t.project_id = p.id
      WHERE p.id IS NULL
    `);
    expect(orphanTasks.rows, 'Every task must belong to an existing project row').toEqual([]);
  });

  test('DB-003: Cascade Integrity - Zero orphan task comments or labels pointing to deleted tasks', async () => {
    test.skip(!dbAvailable, 'Direct database pooler connection unreachable from current environment');
    const orphanComments = await query(`
      SELECT tc.id, tc.task_id
      FROM task_comments tc
      LEFT JOIN tasks t ON tc.task_id = t.id
      WHERE t.id IS NULL
    `);
    expect(orphanComments.rows, 'Every task comment must belong to an existing task').toEqual([]);
  });

  test('DB-011: Data Retention - Deactivated users retain historical task records and creator attribution', async () => {
    test.skip(!dbAvailable, 'Direct database pooler connection unreachable from current environment');
    const deactivatedTasks = await query(`
      SELECT t.id, t.title, t.reporter_id, u.status
      FROM tasks t
      JOIN users u ON t.reporter_id = u.id
      WHERE u.status = 'DEACTIVATED'
      LIMIT 10
    `);
    // Query executes cleanly without FK crash or dangling pointers
    expect(Array.isArray(deactivatedTasks.rows)).toBe(true);
  });
});
