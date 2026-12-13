/**
 * Shared Input Limits & Unicode Normalization (Single Source of Truth)
 * Synchronized across Frontend (ArcanaApp), Backend (server.ts), Intent Router, and Prompt Builders.
 *
 * Guarantee:
 * - Never silently truncates valid user input.
 * - Supports full Unicode Vietnamese diacritics (NFC normalized before counting).
 * - Initial Commercial V5 limit: 2,500 characters for questions and follow-ups.
 */

export const MIN_QUESTION_LENGTH = 4;
export const MAX_QUESTION_LENGTH = 2500;

export const MIN_FOLLOWUP_LENGTH = 2;
export const MAX_FOLLOWUP_LENGTH = 2500;

export interface InputValidationResult {
  valid: boolean;
  normalized: string;
  length: number;
  minLength: number;
  maxLength: number;
  overflow: number;
  errorCode?: 'TOO_SHORT' | 'TOO_LONG';
  errorVi?: string;
}

/**
 * Normalizes Vietnamese Unicode to NFC (canonical precomposed form) and removes
 * null bytes / non-printable control characters (preserving newlines & tabs).
 * NEVER truncates the string.
 */
export function normalizeUnicodeInput(raw: string): string {
  if (typeof raw !== 'string') return '';
  return raw
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
}

/**
 * Counts user-visible Unicode characters consistently after NFC normalization.
 * Uses Array.from (code points) so emoji / astral characters count as 1 character
 * and precomposed Vietnamese letters (e.g. "ệ", "ư", "ồ") count as 1 character.
 */
export function countUnicodeChars(raw: string): number {
  const normalized = normalizeUnicodeInput(raw);
  return Array.from(normalized).length;
}

export function validateQuestionInput(raw: string): InputValidationResult {
  const normalized = normalizeUnicodeInput(raw).trim();
  const length = Array.from(normalized).length;
  const overflow = Math.max(0, length - MAX_QUESTION_LENGTH);

  if (length < MIN_QUESTION_LENGTH) {
    return {
      valid: false,
      normalized,
      length,
      minLength: MIN_QUESTION_LENGTH,
      maxLength: MAX_QUESTION_LENGTH,
      overflow: 0,
      errorCode: 'TOO_SHORT',
      errorVi: `Câu hỏi cần có ít nhất ${MIN_QUESTION_LENGTH} ký tự để trải bài rõ ý.`,
    };
  }

  if (length > MAX_QUESTION_LENGTH) {
    return {
      valid: false,
      normalized,
      length,
      minLength: MIN_QUESTION_LENGTH,
      maxLength: MAX_QUESTION_LENGTH,
      overflow,
      errorCode: 'TOO_LONG',
      errorVi: `Câu hỏi đang dài ${length.toLocaleString('vi-VN')} ký tự, vượt giới hạn ${MAX_QUESTION_LENGTH.toLocaleString('vi-VN')} ký tự (${overflow.toLocaleString('vi-VN')} ký tự). Vui lòng rút gọn nhẹ để hệ thống giữ trọn ý mà không cắt xén.`,
    };
  }

  return {
    valid: true,
    normalized,
    length,
    minLength: MIN_QUESTION_LENGTH,
    maxLength: MAX_QUESTION_LENGTH,
    overflow: 0,
  };
}

export function validateFollowUpInput(raw: string): InputValidationResult {
  const normalized = normalizeUnicodeInput(raw).trim();
  const length = Array.from(normalized).length;
  const overflow = Math.max(0, length - MAX_FOLLOWUP_LENGTH);

  if (length < MIN_FOLLOWUP_LENGTH) {
    return {
      valid: false,
      normalized,
      length,
      minLength: MIN_FOLLOWUP_LENGTH,
      maxLength: MAX_FOLLOWUP_LENGTH,
      overflow: 0,
      errorCode: 'TOO_SHORT',
      errorVi: `Tin nhắn tiếp nối cần có ít nhất ${MIN_FOLLOWUP_LENGTH} ký tự.`,
    };
  }

  if (length > MAX_FOLLOWUP_LENGTH) {
    return {
      valid: false,
      normalized,
      length,
      minLength: MIN_FOLLOWUP_LENGTH,
      maxLength: MAX_FOLLOWUP_LENGTH,
      overflow,
      errorCode: 'TOO_LONG',
      errorVi: `Tin nhắn tiếp nối đang dài ${length.toLocaleString('vi-VN')} ký tự, vượt giới hạn ${MAX_FOLLOWUP_LENGTH.toLocaleString('vi-VN')} ký tự (${overflow.toLocaleString('vi-VN')} ký tự). Vui lòng rút gọn nhẹ trước khi gửi.`,
    };
  }

  return {
    valid: true,
    normalized,
    length,
    minLength: MIN_FOLLOWUP_LENGTH,
    maxLength: MAX_FOLLOWUP_LENGTH,
    overflow: 0,
  };
}
