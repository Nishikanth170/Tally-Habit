/** TOTP two-factor: enrol, verify, remove, and the assurance level Supabase reports. */
import { supabase } from './supabase.js'

const FRIENDLY = [
  [/invalid.*code|code.*invalid|invalid totp/i, 'That code didn’t match. Codes change every 30 seconds — try the current one.'],
  [/already.*enrolled|factor.*already/i, 'That authenticator is already set up. Remove it first to start again.'],
  [/too many|rate limit/i, 'Too many attempts. Wait a minute, then try again.'],
  [/not.*verified|unverified/i, 'That setup was never finished. Remove it and start again.'],
  [/session.*expired|jwt expired|refresh token/i, 'Your session expired. Sign in again to continue.'],
]

export function friendlyMfaError(error) {
  const text = String(error?.message || error || '')
  for (const [pattern, copy] of FRIENDLY) if (pattern.test(text)) return copy
  return text || 'Something went wrong. Please try again.'
}

/** Verified and pending TOTP factors on this account. */
export async function listTotpFactors() {
  const { data, error } = await supabase.auth.mfa.listFactors()
  if (error) throw error
  return data?.totp ?? []
}

/**
 * `{ currentLevel, nextLevel }`: when nextLevel is aal2 and currentLevel is not,
 * Supabase will refuse database calls until a code is entered.
 */
export async function assuranceLevels() {
  const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
  if (error) throw error
  return data ?? { currentLevel: 'aal1', nextLevel: 'aal1' }
}

/**
 * Start enrolment. Abandoned attempts are cleared first — Supabase keeps an
 * unverified factor behind and refuses to add another next to it.
 */
export async function enrollTotp(friendlyName = 'Authenticator app') {
  const existing = await listTotpFactors()
  for (const factor of existing) {
    if (factor.status === 'unverified') {
      await supabase.auth.mfa.unenroll({ factorId: factor.id })
    }
  }

  const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName })
  if (error) throw error

  return {
    factorId: data.id,
    // SVG data URI, ready for an <img src>.
    qrCode: data.totp?.qr_code ?? null,
    secret: data.totp?.secret ?? '',
    uri: data.totp?.uri ?? '',
  }
}

/** Challenge + verify in one step; on success the session is upgraded to AAL2. */
export async function verifyTotp({ factorId, code }) {
  const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId })
  if (challengeError) throw challengeError

  const { data, error } = await supabase.auth.mfa.verify({
    factorId,
    challengeId: challenge.id,
    code: String(code).trim(),
  })
  if (error) throw error
  return data
}

export async function removeTotpFactor(factorId) {
  const { error } = await supabase.auth.mfa.unenroll({ factorId })
  if (error) throw error
}
