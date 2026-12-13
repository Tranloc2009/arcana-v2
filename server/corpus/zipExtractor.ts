import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const EOCD_SIGNATURE = 0x06054b50;
const CENTRAL_FILE_HEADER_SIG = 0x02014b50;
const LOCAL_FILE_HEADER_SIG = 0x04034b50;

const MAX_ZIP_ENTRIES = 600;
const MAX_TOTAL_UNCOMPRESSED_BYTES = 350 * 1024 * 1024; // 350 MB cap (manifest is ~183 MB)

export interface ZipExtractionResult {
  extractedFiles: number;
  totalBytes: number;
  skippedEntries: number;
}

/**
 * Pure Node.js safe ZIP archive extractor using node:zlib (zero shell execution).
 * Defends against:
 * - Command injection (no child_process / shell calls)
 * - Zip-Slip path traversal (strict path.resolve + targetDir + path.sep confinement)
 * - Zip-Bomb exhaustion (entry count & total uncompressed byte caps)
 */
export function extractZipBufferSafely(
  zipBuffer: Buffer,
  targetDir: string
): ZipExtractionResult {
  if (zipBuffer.length < 22) {
    throw new Error('Tệp ZIP không hợp lệ (kích thước quá nhỏ).');
  }
  if (
    zipBuffer[0] !== 0x50 ||
    zipBuffer[1] !== 0x4b ||
    (zipBuffer[2] !== 0x03 && zipBuffer[2] !== 0x05)
  ) {
    throw new Error('Định dạng tệp không phải ZIP hợp lệ (sai chữ ký PK).');
  }

  // Locate End of Central Directory (EOCD) scanning backwards up to 64KB + 22 bytes
  const minOffset = Math.max(0, zipBuffer.length - 65557);
  let eocdOffset = -1;
  for (let i = zipBuffer.length - 22; i >= minOffset; i -= 1) {
    if (zipBuffer.readUInt32LE(i) === EOCD_SIGNATURE) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error('Không tìm thấy mục lục trung tâm (EOCD) trong tệp ZIP.');
  }

  const totalEntries = zipBuffer.readUInt16LE(eocdOffset + 10);
  const centralDirSize = zipBuffer.readUInt32LE(eocdOffset + 12);
  const centralDirOffset = zipBuffer.readUInt32LE(eocdOffset + 16);

  if (totalEntries > MAX_ZIP_ENTRIES) {
    throw new Error(
      `Tệp ZIP chứa quá nhiều mục (${totalEntries} > giới hạn ${MAX_ZIP_ENTRIES}).`
    );
  }
  if (centralDirOffset + centralDirSize > zipBuffer.length) {
    throw new Error('Cấu trúc mục lục ZIP bị lỗi hoặc không đầy đủ.');
  }

  const resolvedBase = path.resolve(targetDir);
  fs.mkdirSync(resolvedBase, { recursive: true });

  // Detect optional single top-level wrapper folder (e.g. ARCANA-KNOWLEDGE-CORPUS-10K-V3.1-RC2-HOTFIX/)
  const rawNames: string[] = [];
  let scanPtr = centralDirOffset;
  for (let idx = 0; idx < totalEntries; idx += 1) {
    if (scanPtr + 46 > zipBuffer.length) break;
    if (zipBuffer.readUInt32LE(scanPtr) !== CENTRAL_FILE_HEADER_SIG) break;
    const nameLen = zipBuffer.readUInt16LE(scanPtr + 28);
    const extraLen = zipBuffer.readUInt16LE(scanPtr + 30);
    const commentLen = zipBuffer.readUInt16LE(scanPtr + 32);
    const entryName = zipBuffer
      .subarray(scanPtr + 46, scanPtr + 46 + nameLen)
      .toString('utf8');
    rawNames.push(entryName);
    scanPtr += 46 + nameLen + extraLen + commentLen;
  }

  let stripPrefix = '';
  const nonMacNames = rawNames.filter(
    (n) => !n.startsWith('__MACOSX/') && !n.endsWith('.DS_Store')
  );
  if (nonMacNames.length > 0) {
    const firstSlash = nonMacNames[0].indexOf('/');
    if (firstSlash > 0) {
      const candidatePrefix = nonMacNames[0].slice(0, firstSlash + 1);
      if (nonMacNames.every((n) => n.startsWith(candidatePrefix))) {
        stripPrefix = candidatePrefix;
      }
    }
  }

  let ptr = centralDirOffset;
  let extractedFiles = 0;
  let skippedEntries = 0;
  let totalBytes = 0;

  for (let idx = 0; idx < totalEntries; idx += 1) {
    if (ptr + 46 > zipBuffer.length) {
      throw new Error('Central Directory ZIP bị cắt cụt.');
    }
    if (zipBuffer.readUInt32LE(ptr) !== CENTRAL_FILE_HEADER_SIG) {
      throw new Error('Chữ ký mục Central Directory ZIP không khớp.');
    }

    const compressionMethod = zipBuffer.readUInt16LE(ptr + 10);
    const compressedSize = zipBuffer.readUInt32LE(ptr + 20);
    const uncompressedSize = zipBuffer.readUInt32LE(ptr + 24);
    const nameLen = zipBuffer.readUInt16LE(ptr + 28);
    const extraLen = zipBuffer.readUInt16LE(ptr + 30);
    const commentLen = zipBuffer.readUInt16LE(ptr + 32);
    const localHeaderOffset = zipBuffer.readUInt32LE(ptr + 42);

    const rawEntryName = zipBuffer
      .subarray(ptr + 46, ptr + 46 + nameLen)
      .toString('utf8');
    ptr += 46 + nameLen + extraLen + commentLen;

    if (
      rawEntryName.startsWith('__MACOSX/') ||
      rawEntryName.endsWith('.DS_Store') ||
      rawEntryName.endsWith('/')
    ) {
      skippedEntries += 1;
      continue;
    }

    const strippedName =
      stripPrefix && rawEntryName.startsWith(stripPrefix)
        ? rawEntryName.slice(stripPrefix.length)
        : rawEntryName;

    if (!strippedName || strippedName.includes('\0') || path.isAbsolute(strippedName)) {
      throw new Error(`Từ chối đường dẫn không an toàn trong ZIP: ${rawEntryName}`);
    }

    const normalizedRel = path.posix.normalize(strippedName.replace(/\\/g, '/'));
    if (normalizedRel.startsWith('..') || normalizedRel.includes('/../')) {
      throw new Error(`Phát hiện đường dẫn vượt thư mục (Zip-Slip): ${rawEntryName}`);
    }

    const destPath = path.resolve(resolvedBase, normalizedRel);
    if (!destPath.startsWith(resolvedBase + path.sep)) {
      throw new Error(`Từ chối ghi tệp ngoài thư mục đích: ${rawEntryName}`);
    }

    if (totalBytes + uncompressedSize > MAX_TOTAL_UNCOMPRESSED_BYTES) {
      throw new Error('Tổng dung lượng giải nén vượt quá giới hạn an toàn cho phép.');
    }

    if (localHeaderOffset + 30 > zipBuffer.length) {
      throw new Error('Local File Header ZIP không hợp lệ.');
    }
    if (zipBuffer.readUInt32LE(localHeaderOffset) !== LOCAL_FILE_HEADER_SIG) {
      throw new Error('Chữ ký Local File Header ZIP không khớp.');
    }

    const localNameLen = zipBuffer.readUInt16LE(localHeaderOffset + 26);
    const localExtraLen = zipBuffer.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const dataEnd = dataStart + compressedSize;

    if (dataEnd > zipBuffer.length) {
      throw new Error(`Dữ liệu nén bị cắt cụt cho tệp ${strippedName}.`);
    }

    const compressedSlice = zipBuffer.subarray(dataStart, dataEnd);
    let contentBuf: Buffer;
    if (compressionMethod === 0) {
      contentBuf = compressedSlice;
    } else if (compressionMethod === 8) {
      contentBuf = zlib.inflateRawSync(compressedSlice);
    } else {
      throw new Error(
        `Phương thức nén ZIP không được hỗ trợ (${compressionMethod}) ở tệp ${strippedName}.`
      );
    }

    totalBytes += contentBuf.length;
    if (totalBytes > MAX_TOTAL_UNCOMPRESSED_BYTES) {
      throw new Error('Dung lượng thực tế sau giải nén vượt giới hạn an toàn.');
    }

    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    fs.writeFileSync(destPath, contentBuf);
    extractedFiles += 1;
  }

  return {
    extractedFiles,
    totalBytes,
    skippedEntries,
  };
}
