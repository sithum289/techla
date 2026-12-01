// Shared Server-Side Data Validation Utilities for TECHLA API

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SL_PHONE_REGEX = /^(?:\+?94|0)(?:7[0-9]|1[1]|2[1-7]|3[1-8]|4[1-7]|5[1-7]|6[3-7]|8[1]|9[1])[0-9]{7}$/;

const VALID_PAYMENT_METHODS = ['cod', 'bank', 'koko', 'helapay'];
const VALID_ORDER_STATUSES = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'];

function cleanPhone(phone) {
  return String(phone || '').replace(/[\s\-().]/g, '').trim();
}

function isValidEmail(email) {
  return EMAIL_REGEX.test(String(email || '').trim());
}

function isValidSriLankanPhone(phone) {
  return SL_PHONE_REGEX.test(cleanPhone(phone));
}

function isValidName(name) {
  const trimmed = String(name || '').trim();
  return trimmed.length >= 2 && trimmed.length <= 100;
}

function isValidPassword(password) {
  const val = String(password || '');
  return val.length >= 6 && val.length <= 128;
}

function isValidAddress(address) {
  const trimmed = String(address || '').trim();
  return trimmed.length >= 8 && trimmed.length <= 400;
}

module.exports = {
  cleanPhone,
  isValidEmail,
  isValidSriLankanPhone,
  isValidName,
  isValidPassword,
  isValidAddress,
  VALID_PAYMENT_METHODS,
  VALID_ORDER_STATUSES,
};
