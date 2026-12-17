/**
 * Input sanitization and server-side validation utilities.
 */

const COURSE_FEES = {
  'B.Tech Computer Science': 120000,
  'B.Tech Electronics & Comm.': 110000,
  'BCA (Computer Applications)': 75000,
  'MCA (Master of Computer App.)': 95000,
  'B.Sc Information Technology': 68000,
  'MBA (Tech Management)': 135000
};

function sanitizeString(value, maxLength = 500) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[<>]/g, (ch) => (ch === '<' ? '&lt;' : '&gt;'))
    .replace(/javascript:/gi, '')
    .replace(/on\w+=/gi, '')
    .trim()
    .slice(0, maxLength);
}

function sanitizeObject(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return {};
  const clean = {};
  for (const [k, v] of Object.entries(obj)) {
    const key = sanitizeString(String(k), 60);
    if (!key) continue;
    clean[key] = typeof v === 'string' ? sanitizeString(v, 250) : v;
  }
  return clean;
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function isValidMobile(mobile) {
  return /^[6-9]\d{9}$/.test(mobile) || /^\d{10}$/.test(mobile);
}

function isValidScore(scoreStr) {
  const num = parseFloat(String(scoreStr).replace('%', '').trim());
  if (Number.isNaN(num)) return false;
  return num >= 0 && num <= 100;
}

function calculateDaysInclusive(startDateStr, endDateStr) {
  const start = new Date(startDateStr);
  const end = new Date(endDateStr);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return -1;
  const diffMs = end.getTime() - start.getTime();
  return Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1;
}

module.exports = {
  COURSE_FEES,
  sanitizeString,
  sanitizeObject,
  isValidEmail,
  isValidMobile,
  isValidScore,
  calculateDaysInclusive
};
