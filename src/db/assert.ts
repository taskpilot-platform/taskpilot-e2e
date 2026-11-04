import { query } from './pool.js';
import { expect } from '@playwright/test';

export interface DbConditions {
  [column: string]: any;
}

function buildWhereClause(conditions: DbConditions, paramOffset = 1): { where: string; values: any[] } {
  const keys = Object.keys(conditions);
  if (keys.length === 0) return { where: '1=1', values: [] };

  const clauses: string[] = [];
  const values: any[] = [];

  keys.forEach((key, idx) => {
    const val = conditions[key];
    if (val === null) {
      clauses.push(`"${key}" IS NULL`);
    } else {
      clauses.push(`"${key}" = $${paramOffset + idx}`);
      values.push(val);
    }
  });

  return {
    where: clauses.join(' AND '),
    values,
  };
}

export async function expectRow(
  table: string,
  conditions: DbConditions,
  expectedValues: DbConditions = {}
): Promise<any> {
  const { where, values } = buildWhereClause(conditions);
  const sql = `SELECT * FROM "${table}" WHERE ${where} LIMIT 1`;
  const res = await query(sql, values);

  expect(res.rows.length, `Expected exactly 1 row in table "${table}" matching ${JSON.stringify(conditions)}`).toBe(1);

  const row = res.rows[0];
  for (const [key, val] of Object.entries(expectedValues)) {
    expect(row[key], `Column "${key}" in table "${table}" should match expected value`).toEqual(val);
  }

  return row;
}

export async function expectNoRow(table: string, conditions: DbConditions): Promise<void> {
  const { where, values } = buildWhereClause(conditions);
  const sql = `SELECT count(*) FROM "${table}" WHERE ${where}`;
  const res = await query(sql, values);
  const count = parseInt(res.rows[0].count, 10);
  expect(count, `Expected 0 rows in table "${table}" matching ${JSON.stringify(conditions)} but found ${count}`).toBe(0);
}

export async function expectCount(
  table: string,
  conditions: DbConditions = {},
  expectedCount: number
): Promise<void> {
  const { where, values } = buildWhereClause(conditions);
  const sql = `SELECT count(*) FROM "${table}" WHERE ${where}`;
  const res = await query(sql, values);
  const count = parseInt(res.rows[0].count, 10);
  expect(count, `Expected count for "${table}" matching ${JSON.stringify(conditions)}`).toBe(expectedCount);
}

export async function expectEventually<T>(
  assertionFn: () => Promise<T>,
  timeoutMs = 10000,
  intervalMs = 500
): Promise<T> {
  const startTime = Date.now();
  let lastError: any = null;

  while (Date.now() - startTime < timeoutMs) {
    try {
      return await assertionFn();
    } catch (err) {
      lastError = err;
      await new Promise((r) => setTimeout(r, intervalMs));
    }
  }

  throw new Error(`expectEventually timed out after ${timeoutMs}ms. Last error: ${lastError?.message || lastError}`);
}
