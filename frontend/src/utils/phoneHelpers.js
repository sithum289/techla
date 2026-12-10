/**
 * Helpers for storing & displaying multiple hotline numbers (e.g. "+94 75 640 4100 / +94 77 123 4567")
 * cleanly in a single database field without schema migrations.
 */

export function parsePhoneNumbers(raw) {
  if (!raw) return [];
  return String(raw)
    .split(/[\/|,\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function joinPhoneList(list) {
  return (Array.isArray(list) ? list : [])
    .map((s) => String(s || '').trim())
    .filter(Boolean)
    .join(' / ');
}

export function joinPhoneNumbers(primary, secondary) {
  return joinPhoneList([primary, secondary]);
}

export function toTelHref(phone) {
  const cleaned = String(phone || '').replace(/[^0-9+]/g, '');
  return cleaned ? `tel:${cleaned}` : '#';
}
