import { env } from '../config/env.js';
import { query } from './pool.js';

/**
 * Registration is now a two-step flow: POST /v1/auth/register only creates a PENDING_EMAIL user,
 * and the verification token exists only in the e-mail (SHA-256 hashed in the DB), so a test cannot
 * obtain it over the API. register() already stores a bcrypt hash of the requested password, so
 * activating the account directly in the database lets the test log in with that same password.
 *
 * Only rows matching the given e-mail are touched, and only while they are still unverified.
 * Returns false (and does nothing) when no E2E database credentials are configured.
 */
export function isAutoVerifyConfigured(): boolean {
  if (process.env.E2E_AUTO_VERIFY === '0' || process.env.E2E_AUTO_VERIFY === 'false') return false;
  return Boolean(env.db.user && env.db.password);
}

export async function markEmailVerified(email: string): Promise<boolean> {
  if (!isAutoVerifyConfigured()) return false;

  const res = await query(
    `UPDATE users
        SET account_state = 'ACTIVE',
            email_verified = TRUE,
            email_verified_at = now(),
            email_verification_provenance = 'E2E_AUTO_VERIFY',
            lifecycle_changed_at = now(),
            lifecycle_reason = 'E2E_AUTO_VERIFY'
      WHERE lower(email) = lower($1)
        AND email_verified = FALSE
        AND account_state = 'PENDING_EMAIL'`,
    [email.trim()],
  );
  return (res.rowCount ?? 0) > 0;
}
