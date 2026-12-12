/**
 * Auto-detects official Sri Lankan bank brand colors & short emblem code
 * so Bank of Ceylon (BOC), HNB, Commercial Bank, Sampath, People's Bank, Seylan, etc.
 * automatically display clean, recognizable bank brand badges even before a custom logo is uploaded!
 */
export function getBankBrandMeta(bankName = '') {
  const n = String(bankName || '').toLowerCase();

  if (n.includes('ceylon') || /\bboc\b/.test(n)) {
    return {
      short: 'BOC',
      label: 'Bank of Ceylon',
      defaultLogo: '/logos/boc.jpg',
      bg: 'bg-[#facc15]',
      text: 'text-[#111827]',
      border: 'border-[#eab308]',
    };
  }
  if (n.includes('hatton') || /\bhnb\b/.test(n)) {
    return {
      short: 'HNB',
      label: 'Hatton National Bank',
      defaultLogo: '/logos/hnb.png?v=2',
      bg: 'bg-[#003366]',
      text: 'text-[#fbbf24]',
      border: 'border-[#004c99]',
    };
  }
  if (n.includes('lankaqr') || n.includes('lanka qr')) {
    return {
      short: 'LANKAQR',
      label: 'LankaQR',
      defaultLogo: '/logos/lankaqr.png?v=2',
      bg: 'bg-[#1e1b4b]',
      text: 'text-white',
      border: 'border-[#312e81]',
    };
  }
  if (n.includes('commercial') || /\bcombank\b/.test(n)) {
    return {
      short: 'COM',
      label: 'Commercial Bank',
      bg: 'bg-[#0054a6]',
      text: 'text-white',
      border: 'border-[#0066cc]',
    };
  }
  if (n.includes('sampath')) {
    return {
      short: 'SAM',
      label: 'Sampath Bank',
      bg: 'bg-[#f97316]',
      text: 'text-white',
      border: 'border-[#ea580c]',
    };
  }
  if (n.includes('people')) {
    return {
      short: 'PB',
      label: "People's Bank",
      bg: 'bg-[#991b1b]',
      text: 'text-[#fde047]',
      border: 'border-[#7f1d1d]',
    };
  }
  if (n.includes('seylan')) {
    return {
      short: 'SEY',
      label: 'Seylan Bank',
      bg: 'bg-[#1d4ed8]',
      text: 'text-white',
      border: 'border-[#dc2626]',
    };
  }
  if (n.includes('nsb') || n.includes('national savings')) {
    return {
      short: 'NSB',
      label: 'National Savings Bank',
      bg: 'bg-[#fbbf24]',
      text: 'text-[#7c2d12]',
      border: 'border-[#d97706]',
    };
  }
  if (n.includes('ndb')) {
    return {
      short: 'NDB',
      label: 'NDB Bank',
      bg: 'bg-[#b91c1c]',
      text: 'text-white',
      border: 'border-[#991b1b]',
    };
  }
  if (n.includes('dfcc')) {
    return {
      short: 'DFCC',
      label: 'DFCC Bank',
      bg: 'bg-[#7e22ce]',
      text: 'text-white',
      border: 'border-[#6b21a8]',
    };
  }
  if (n.includes('ntb') || n.includes('nations trust')) {
    return {
      short: 'NTB',
      label: 'Nations Trust Bank',
      bg: 'bg-[#0f172a]',
      text: 'text-[#38bdf8]',
      border: 'border-[#1e293b]',
    };
  }
  if (n.includes('pan asia')) {
    return {
      short: 'PABC',
      label: 'Pan Asia Bank',
      bg: 'bg-[#dc2626]',
      text: 'text-white',
      border: 'border-[#b91c1c]',
    };
  }

  const initials = String(bankName || 'BANK')
    .trim()
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 4)
    .toUpperCase();

  return {
    short: initials || 'BANK',
    label: bankName || 'Bank Account',
    bg: 'bg-slate-800',
    text: 'text-white',
    border: 'border-slate-700',
  };
}
