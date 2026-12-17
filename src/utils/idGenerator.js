/**
 * Generates unique reference numbers for admissions, fee receipts, and leave applications.
 */

function randomDigits(length = 4) {
  const min = Math.pow(10, length - 1);
  const max = Math.pow(10, length) - 1;
  return Math.floor(min + Math.random() * (max - min + 1));
}

function generateApplicationNumber() {
  const year = new Date().getFullYear();
  return `ADM-${year}-${randomDigits(4)}`;
}

function generateReceiptNumber() {
  const year = new Date().getFullYear();
  return `RCP-${year}-${randomDigits(4)}`;
}

function generateLeaveId() {
  const year = new Date().getFullYear();
  return `LVE-${year}-${randomDigits(4)}`;
}

module.exports = {
  generateApplicationNumber,
  generateReceiptNumber,
  generateLeaveId
};
