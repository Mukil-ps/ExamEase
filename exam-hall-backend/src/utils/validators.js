/**
 * At least 8 characters, 1 uppercase, 1 lowercase, 1 digit, 1 special character.
 * Used both here (server-side, the ONLY check that actually matters for security)
 * and mirrored on the frontend (for instant feedback -- never trust the frontend alone).
 */
export const PASSWORD_REGEX = /^(?=.*[A-Z])(?=.*[a-z])(?=.*\d)(?=.*[\W_]).{8,}$/;

export function isStrongPassword(password) {
  return typeof password === "string" && PASSWORD_REGEX.test(password);
}

export function isValidEmail(email) {
  return typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}
