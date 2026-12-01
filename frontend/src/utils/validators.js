// Shared Frontend Data Validation Utilities for TECHLA (PVT) LTD

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Accepts Sri Lankan mobile & landline formats:
// 0771234567, 077 123 4567, 077-123-4567, +94771234567, +94 77 123 4567, 94771234567, 0112345678
const SL_PHONE_REGEX = /^(?:\+?94|0)(?:7[0-9]|1[1]|2[1-7]|3[1-8]|4[1-7]|5[1-7]|6[3-7]|8[1]|9[1])[0-9]{7}$/;

export function cleanPhone(phone) {
  return String(phone || '').replace(/[\s\-().]/g, '').trim();
}

export function isValidEmail(email) {
  return EMAIL_REGEX.test(String(email || '').trim());
}

export function isValidSriLankanPhone(phone) {
  const cleaned = cleanPhone(phone);
  return SL_PHONE_REGEX.test(cleaned);
}

export function isValidName(name) {
  const trimmed = String(name || '').trim();
  // Must be 2–100 chars and contain at least 2 letters
  return trimmed.length >= 2 && trimmed.length <= 100 && /[a-zA-Z\u0D80-\u0DFF]{2,}/.test(trimmed);
}

export function isValidPassword(password) {
  const val = String(password || '');
  return val.length >= 6 && val.length <= 128;
}

export function isValidAddress(address) {
  const trimmed = String(address || '').trim();
  return trimmed.length >= 8 && trimmed.length <= 400;
}

export function isPositiveNumber(value) {
  const num = Number(value);
  return Number.isFinite(num) && num > 0;
}

export function isNonNegativeInt(value) {
  const num = Number(value);
  return Number.isInteger(num) && num >= 0;
}
