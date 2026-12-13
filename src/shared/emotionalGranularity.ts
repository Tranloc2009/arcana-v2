import { normalizeVietnameseText } from './contextEngine';
import type {
  EmotionalGranularityBlockedItem,
  EmotionalGranularityPipelineTrace,
  EmotionalGranularitySelectedItem,
  SchemaValidationIssue,
} from './types';

export interface EmotionalGranularityRuntimeRecord {
  id: string;
  vietnameseName: string;
  nuances: string[];
  mirroringCue: string;
  /** Adapted compatibility fields mapped strictly from real source keys (never fabricated) */
  principle: string;
  primaryInterpretation: string;
  guidanceVi: string;
  triggers: string[];
  counterEvidence: string[];
  sourceFile: string;
  sourceSchema: 'emotional_granularity.schema';
  sourceFieldMap: Record<string, string>;
  adapted: boolean;
}

export interface EmotionalGranularityAdaptResult {
  record: EmotionalGranularityRuntimeRecord | null;
  issue: SchemaValidationIssue | null;
  adapted: boolean;
}

function asNonEmptyString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((entry) => (typeof entry === 'string' ? entry.trim() : ''))
    .filter((entry) => entry.length > 0);
}

function describeType(value: unknown): string {
  if (value === null) return 'null';
  if (value === undefined) return 'undefined';
  if (Array.isArray(value)) return `array(len=${value.length})`;
  return typeof value;
}

/**
 * Compatibility adapter & strict schema validator for `psychology/emotional_granularity.json`.
 *
 * Canonical source schema (v1.0.0):
 *   families[]: { id, vietnameseName, nuances: string[], mirroringCue: string }
 *
 * Backward-compatible legacy pair format (unit fixtures):
 *   pairs[]: { id, title, difference }
 *
 * Strict guarantees:
 * - Preserves exact source Record ID.
 * - Never fabricates default interpretation/guidance text when source content is absent.
 * - Records exact field-level provenance (`sourceFieldMap`) back to source JSON keys.
 * - Emits explicit `SchemaValidationIssue` if required source fields are genuinely missing.
 */
export function adaptEmotionalGranularityRecord(
  item: Record<string, unknown>,
  filePath: string,
  index: number
): EmotionalGranularityAdaptResult {
  const id = asNonEmptyString(item.id ?? item.ruleId ?? item._mapKey);
  if (!id) {
    return {
      record: null,
      adapted: false,
      issue: {
        filePath,
        recordId: `gran_${index + 1}`,
        schemaUsed: 'emotional_granularity.schema',
        field: 'id',
        actualType: describeType(item.id),
        expectedType: 'non-empty string',
        reason: 'Bản ghi emotional_granularity thiếu trường định danh id.',
        resolution: 'Kiểm tra bản ghi trong tệp nguồn emotional_granularity.json.',
      },
    };
  }

  const vietnameseName = asNonEmptyString(item.vietnameseName);
  const mirroringCue = asNonEmptyString(item.mirroringCue);
  const nuances = asStringArray(item.nuances);

  // Path A: Native `families[]` schema (`vietnameseName` + `nuances[]` + `mirroringCue`)
  const hasAnyNativeField =
    Object.prototype.hasOwnProperty.call(item, 'vietnameseName') ||
    Object.prototype.hasOwnProperty.call(item, 'mirroringCue') ||
    Object.prototype.hasOwnProperty.call(item, 'nuances');

  if (hasAnyNativeField) {
    if (!vietnameseName) {
      return {
        record: null,
        adapted: false,
        issue: {
          filePath,
          recordId: id,
          schemaUsed: 'emotional_granularity.schema',
          field: 'vietnameseName',
          actualType: describeType(item.vietnameseName),
          expectedType: 'non-empty string',
          reason: 'Bản ghi emotional_granularity thiếu trường vietnameseName trong nguồn JSON.',
          resolution: 'Đảm bảo bản ghi nguồn cung cấp vietnameseName hợp lệ.',
        },
      };
    }
    if (!mirroringCue) {
      return {
        record: null,
        adapted: false,
        issue: {
          filePath,
          recordId: id,
          schemaUsed: 'emotional_granularity.schema',
          field: 'mirroringCue',
          actualType: describeType(item.mirroringCue),
          expectedType: 'non-empty string',
          reason: 'Bản ghi emotional_granularity thiếu trường mirroringCue trong nguồn JSON.',
          resolution: 'Nguồn dữ liệu thực sự thiếu mirroringCue — không điền chuỗi mặc định giả.',
        },
      };
    }
    if (nuances.length === 0) {
      return {
        record: null,
        adapted: false,
        issue: {
          filePath,
          recordId: id,
          schemaUsed: 'emotional_granularity.schema',
          field: 'nuances',
          actualType: describeType(item.nuances),
          expectedType: 'non-empty string[]',
          reason: 'Bản ghi emotional_granularity thiếu mảng sắc thái nuances hợp lệ.',
          resolution: 'Nguồn dữ liệu cần tối thiểu 1 sắc thái trong mảng nuances.',
        },
      };
    }

    const counterEvidence = Array.from(
      new Set([
        ...asStringArray(item.counterEvidence),
        ...asStringArray(item.excludedContext),
        ...asStringArray(item.doNotUseWhen),
      ])
    );

    const sourceFieldMap: Record<string, string> = {
      id: 'families[].id',
      principle: 'families[].vietnameseName',
      vietnameseName: 'families[].vietnameseName',
      primaryInterpretation: 'families[].mirroringCue',
      guidanceVi: 'families[].mirroringCue',
      mirroringCue: 'families[].mirroringCue',
      nuances: 'families[].nuances',
      triggers: 'families[].nuances',
    };

    return {
      adapted: true,
      issue: null,
      record: {
        id,
        vietnameseName,
        nuances,
        mirroringCue,
        principle: vietnameseName,
        primaryInterpretation: mirroringCue,
        guidanceVi: mirroringCue,
        triggers: [...nuances],
        counterEvidence,
        sourceFile: filePath,
        sourceSchema: 'emotional_granularity.schema',
        sourceFieldMap,
        adapted: true,
      },
    };
  }

  // Path B: Legacy `pairs[]` compatibility format (used in older fixtures)
  const legacyKeyOrder: Array<keyof Record<string, unknown>> = [
    'primaryInterpretation',
    'difference',
    'distinctionVi',
    'guidanceVi',
    'guidance',
    'nuanceDescription',
  ];
  let matchedContentKey: string | null = null;
  let matchedContent = '';
  for (const key of legacyKeyOrder) {
    const candidate = asNonEmptyString(item[key]);
    if (candidate) {
      matchedContentKey = String(key);
      matchedContent = candidate;
      break;
    }
  }

  if (!matchedContent || !matchedContentKey) {
    return {
      record: null,
      adapted: false,
      issue: {
        filePath,
        recordId: id,
        schemaUsed: 'emotional_granularity.schema',
        field: 'mirroringCue / primaryInterpretation / guidance',
        actualType: describeType(
          item.mirroringCue ?? item.primaryInterpretation ?? item.guidance ?? item.difference
        ),
        expectedType: 'non-empty string',
        reason:
          'Bản ghi emotional_granularity không chứa mirroringCue cũng như nội dung diễn giải tương đương.',
        resolution:
          'Báo lỗi dữ liệu nguồn thiếu nội dung thay vì điền chuỗi mặc định giả.',
      },
    };
  }

  const legacyTitleKey = asNonEmptyString(item.titleVi)
    ? 'titleVi'
    : asNonEmptyString(item.title)
      ? 'title'
      : asNonEmptyString(item.principle)
        ? 'principle'
        : 'id';
  const legacyTitle = asNonEmptyString(item[legacyTitleKey]) || id;
  const legacyTriggers = Array.from(
    new Set([
      ...asStringArray(item.supportingSignals),
      ...asStringArray(item.triggers),
      ...asStringArray(item.keywords),
    ])
  );
  const counterEvidence = Array.from(
    new Set([
      ...asStringArray(item.counterEvidence),
      ...asStringArray(item.excludedContext),
      ...asStringArray(item.doNotUseWhen),
    ])
  );

  return {
    adapted: true,
    issue: null,
    record: {
      id,
      vietnameseName: legacyTitle,
      nuances: legacyTriggers,
      mirroringCue: matchedContent,
      principle: legacyTitle,
      primaryInterpretation: matchedContent,
      guidanceVi: matchedContent,
      triggers: legacyTriggers,
      counterEvidence,
      sourceFile: filePath,
      sourceSchema: 'emotional_granularity.schema',
      sourceFieldMap: {
        id: 'id',
        principle: legacyTitleKey,
        vietnameseName: legacyTitleKey,
        primaryInterpretation: matchedContentKey,
        guidanceVi: matchedContentKey,
        mirroringCue: matchedContentKey,
      },
      adapted: true,
    },
  };
}

interface FamilyMatcherSpec {
  /** Positive contextual phrases (normalized Vietnamese without diacritics) */
  positivePatterns: RegExp[];
  /** Explicit negation or contradiction patterns that MUST block this family */
  negationPatterns: RegExp[];
  /** Keywords used for third-party attribution checks */
  coreSignalRegex: RegExp;
}

const FAMILY_MATCHERS: Record<string, FamilyMatcherSpec> = {
  ambivalence: {
    positivePatterns: [
      /\bvua muon\b.{0,40}\bvua (so|ngai|lo|met|chan)\b/,
      /\bvua tiec\b.{0,25}\bvua met\b/,
      /\bnua muon\b.{0,30}\bnua (khong|ngai|so)\b/,
      /\bmuon (doi|di|buong|tiep tuc|tien|dung lai)\b.{0,35}\bnhung (lai )?(so|ngai|khong no|van thuong|van tiec|ngai rui ro)\b/,
      /\bluong lu\b.{0,35}\b(hai chieu|giua|khong biet nen|vua muon|so ton thuong)\b/,
      /\btien thoai luong nan\b/,
      /\bgiang co giua hai\b/,
      /\bdi cung do ma o cung khong xong\b/,
    ],
    negationPatterns: [
      /\b(khong he|khong con|chang|khong) (con )?(luong lu|do du|giang co|phan van)\b/,
      /\bda (chot|quyet dinh) dut khoat\b/,
      /\bkhong phai (luong lu|do du)\b/,
    ],
    coreSignalRegex: /\b(vua muon|vua tiec|nua muon|luong lu|tien thoai luong nan|giang co)\b/,
  },
  fear_of_loss: {
    positivePatterns: [
      /\b(so|lo) (se )?(mat|danh mat|mat di|vuot mat|roi xa)\b/,
      /\bso bi (thay the|bo lai|bo roi|lang quen)\b/,
      /\bso nguoi (ay|ta|yeu) (roi di|bo di|thay doi|xa minh)\b/,
      /\bniu giu vi so\b/,
      /\bso khong giu duoc\b/,
      /\bnoi so mat mat\b/,
    ],
    negationPatterns: [
      /\b(khong he|khong con|chang|khong) (so|lo) (mat|bi thay the|bi bo lai|roi xa|mat di)\b/,
      /\bkhong phai (vi )?so mat\b/,
      /\bmat cung khong sao\b/,
    ],
    coreSignalRegex: /\b(so mat|lo mat|so danh mat|so bi thay the|so bi bo lai|so vuot mat|so mat mat)\b/,
  },
  unspoken_hurt: {
    positivePatterns: [
      /\b(ton thuong|dau long|chanh long|tui than|am uc)\b.{0,35}\b(khong noi|giu trong long|nen lai|im lang|giau|gia vo on|khong dam noi)\b/,
      /\b(giu trong long|nen lai|de trong long|im lang chiu dung)\b.{0,35}\b(ton thuong|dau|buon|chanh long|vet thuong|khong noi ra)\b/,
      /\bcham vao vet thuong cu\b/,
      /\bdau ma (van|phai) gia vo (on|khong sao)\b/,
      /\btu ai nhung khong noi\b/,
      /\bton thuong nen lai\b/,
    ],
    negationPatterns: [
      /\b(khong he|khong bi|chang|khong) (bi )?(ton thuong|dau long|chanh long|am uc|tui than)\b/,
      /\bkhong phai (bi )?(ton thuong|nen lai)\b/,
      /\bda noi thang het (roi|ra roi)\b/,
    ],
    coreSignalRegex: /\b(ton thuong|chanh long|vet thuong cu|gia vo on|nen lai|giu trong long)\b/,
  },
  need_for_validation: {
    positivePatterns: [
      /\b(muon|can|khao khat|mong) duoc (cong nhan|ghi nhan|lang nghe|thau hieu|xac nhan)\b/,
      /\bco gang (rat )?nhieu nhung (khong ai|chang ai|khong duoc) (cong nhan|ghi nhan|thay)\b/,
      /\b(chi can|chi mong) (mot loi|duoc) (xac nhan|cong nhan|ghi nhan|khen)\b/,
      /\bcan nguoi khac (khang dinh|cong nhan|ghi nhan)\b/,
      /\bmuon chung minh (minh|ban than) xung dang\b/,
      /\bkhong duoc (cong nhan|ghi nhan)\b/,
    ],
    negationPatterns: [
      /\b(khong can|chang can|khong muon|khong he can) (ai |duoc )?(cong nhan|ghi nhan|xac nhan|khen)\b/,
      /\bkhong phai (can|muon) duoc cong nhan\b/,
    ],
    coreSignalRegex: /\b(cong nhan|ghi nhan|xac nhan gia tri|chung minh minh xung dang)\b/,
  },
  exhaustion_and_burnout: {
    positivePatterns: [
      /\bkiet suc\b/,
      /\bburnout\b/,
      /\bcan (kiet )?nang luong\b/,
      /\bqua tai tinh than\b/,
      /\b(met nhoai|met ra roi|kiet que)\b/,
      /\bgong ganh (qua lau|mai|suot)\b/,
      /\b(khong con|het) (hoi suc|suc luc|nang luong) (de )?(co|co gang|tiep tuc|gong)\b/,
      /\bmet moi (keo dai|qua roi|den muc)\b/,
    ],
    negationPatterns: [
      /\b(khong he|khong bi|khong phai|chang) (bi )?(kiet suc|burnout|can nang luong|qua tai|met moi|met nhoai)\b/,
      /\bvan con (du |rat nhieu )?(suc|nang luong)\b/,
      /\bkhong phai (vi )?met\b/,
    ],
    coreSignalRegex: /\b(kiet suc|burnout|can nang luong|qua tai tinh than|met nhoai|kiet que|gong ganh|met moi)\b/,
  },
  regret_and_self_blame: {
    positivePatterns: [
      /\btu trach\b/,
      /\bday dut\b/,
      /\b(hoi han|an han)\b.{0,30}\b(vi da|chuyen|qua khu|luc do|minh)\b/,
      /\b(gia nhu|uoc gi) (luc do|truoc day|minh da)\b/,
      /\btiec nuoi\b.{0,30}\b(chuyen da qua|qua khu|ban than|khong lam|da bo lo)\b/,
      /\bdo loi cho (ban than|chinh minh)\b/,
      /\btrach ban than\b/,
    ],
    negationPatterns: [
      /\b(khong he|khong con|chang|khong) (co )?(tiec nuoi|hoi han|an han|tu trach|day dut|do loi)\b/,
      /\bkhong phai (tiec nuoi|tu trach|hoi han)\b/,
      /\bkhong trach ban than\b/,
    ],
    coreSignalRegex: /\b(tu trach|day dut|hoi han|an han|tiec nuoi|gia nhu|do loi cho ban than)\b/,
  },
  hope_vs_doubt: {
    positivePatterns: [
      /\bvua hy vong\b.{0,25}\bvua (nghi ngo|nghi ngai|lo|so|bat an)\b/,
      /\bmuon tin\b.{0,25}\bnhung (lai )?(so that vong|nghi ngo|khong dam tin|so bi lua)\b/,
      /\bso mung hut\b/,
      /\bnua tin nua ngo\b/,
      /\bso dat (ky vong|hy vong)\b.{0,25}\b(roi|lai) (hut hang|that vong)\b/,
      /\bhy vong\b.{0,30}\b(nhung van nghi|xen nghi ngo|nhung so that vong|nhung bat an)\b/,
    ],
    negationPatterns: [
      /\b(khong con|khong he|chang) (hy vong|ky vong|nghi ngo|nghi ngai)\b/,
      /\bkhong phai (vua hy vong|nghi ngo|so mung hut)\b/,
      /\btin tuong hoan toan\b/,
    ],
    coreSignalRegex: /\b(hy vong|nghi ngo|mung hut|nua tin nua ngo|muon tin nhung)\b/,
  },
  feeling_unseen_or_disconnected: {
    positivePatterns: [
      /\b(o canh nhau|o ben nhau|trong moi quan he)\b.{0,30}\b(van thay co don|co don|xa cach)\b/,
      /\bco don (ngay )?trong (moi quan he|chinh|cuoc tinh|gia dinh)\b/,
      /\blac nhip\b/,
      /\bkhong ai (thuc su |that su )?(hieu|nhin thay) (minh|toi|em)\b/,
      /\bcam giac (vo hinh|nhu nguoi ngoai cuoc|bi bo quen|xa cach)\b/,
      /\bnoi chuyen nhung khong (cham toi nhau|ket noi|hieu nhau)\b/,
      /\bmat ket noi (cam xuc|voi nhau)\b/,
    ],
    negationPatterns: [
      /\b(khong he|khong thay|chang thay|khong) (bi )?(co don|lac nhip|vo hinh|xa cach|mat ket noi)\b/,
      /\bkhong phai (co don|lac nhip|mat ket noi)\b/,
      /\bvan (rat )?(gan gui|ket noi tot|hieu nhau)\b/,
    ],
    coreSignalRegex: /\b(co don|lac nhip|vo hinh|ngoai cuoc|xa cach|mat ket noi|khong ai hieu)\b/,
  },
  decision_fatigue: {
    positivePatterns: [
      /\bmet moi vi phai (lua chon|chon|quyet dinh|can nhac)\b/,
      /\bnghi di nghi lai (mai )?(khong chot duoc|den met|roi tung)\b/,
      /\bqua tai (quyet dinh|vi phai chon|lua chon)\b/,
      /\bcan nhac (qua nhieu|mai) (den met|khong quyet duoc)\b/,
      /\bquay cuong giua (qua nhieu|nhieu) (phuong an|lua chon|nga re)\b/,
      /\b(met|kiet suc|dau dau|roi) vi (cu phai )?(suy tinh|chon di chon lai|can do dong dem)\b/,
    ],
    negationPatterns: [
      /\b(khong he|khong) (met|qua tai|roi) (vi phai )?(lua chon|chon|quyet dinh)\b/,
      /\bkhong phai (met moi vi|qua tai) (lua chon|quyet dinh)\b/,
      /\bda quyet dinh xong (roi|tu lau)\b/,
    ],
    coreSignalRegex: /\b(lua chon|quyet dinh|nghi di nghi lai|can nhac|phuong an)\b/,
  },
  quiet_clarity: {
    positivePatterns: [
      /\b(binh tinh hon|da binh tinh)\b.{0,35}\b(thay ro|nhin ro|hieu ro|sang ro)\b/,
      /\blong da lang xuong\b/,
      /\b(da|bat dau) (hieu ro|thay ro|nhin ro) (minh can gi|dieu gi|dieu khong con phu hop)\b/,
      /\bsang ro noi tam\b/,
      /\bkhong con hoang loan nua\b/,
      /\btinh tao nhin thang\b/,
      /\bnhe long vi da (thong suot|hieu ro|chap nhan)\b/,
      /\btinh tao va ro rang\b/,
    ],
    negationPatterns: [
      /\b(chua|khong|chang he|khong he) (thay ro|binh tinh|tinh tao|sang ro|lang xuong|thong suot)\b/,
      /\bdang (rat )?(roi boi|hoang loan|mat phuong huong|mu mo)\b/,
      /\bkhong phai (binh tinh|tinh tao|ro rang)\b/,
    ],
    coreSignalRegex: /\b(binh tinh|lang xuong|thay ro|sang ro|tinh tao|thong suot|nhe long)\b/,
  },
};

const EXPLICIT_PSYCH_OPTOUT_REGEX =
  /\b(khong can chua lanh|dung noi chuyen chua lanh|khong hoi ve tam ly|chi giai (nghia )?la bai|dung phan tich tam ly|khong can phan tich cam xuc|dung giang dao)\b/;

const PURE_CARD_LOOKUP_REGEX =
  /^(la |la bai )?[a-z0-9\s-]{2,40}(nghia la gi|co y nghia gi|la gi|xuoi va nguoc|nguoc nghia la gi)\??$/;

const FIRST_PERSON_REGEX = /\b(minh|toi|em|long minh|trong long minh)\b/;
const THIRD_PARTY_SUBJECT_REGEX =
  /\b(ban minh|ban than minh|dong nghiep|sep minh|me minh|bo minh|anh trai|chi gai|em trai|em gai|nguoi yeu cu cua minh|ban trai minh|ban gai minh|anh ay|co ay|nguoi ay|nguoi ta|ho dang)\b/;

function isThirdPartyOnlyAttribution(normalizedText: string, signalRegex: RegExp): boolean {
  if (!THIRD_PARTY_SUBJECT_REGEX.test(normalizedText)) return false;

  // Split ONLY on sentence/clause boundaries and contrast conjunctions (NOT "va", which shares the same subject!)
  const clauses = normalizedText
    .split(/[,.;!?]|\b(?:nhung|con|ma)\b/)
    .map((c) => c.trim())
    .filter(Boolean);

  let signalClauseCount = 0;
  let thirdPartySignalClauses = 0;

  for (const clause of clauses) {
    if (!signalRegex.test(clause)) continue;
    signalClauseCount += 1;
    // Remove possessive "cua minh" / "ban than minh" / "me minh" / "dong nghiep minh" before testing first-person ownership
    const strippedPossessive = clause.replace(
      /\b(ban|ban than|dong nghiep|sep|me|bo|anh trai|chi gai|em trai|em gai|nguoi yeu cu|ban trai|ban gai|nhom|team|gia dinh)\s+(cua\s+)?(minh|toi|em)\b/g,
      '$1'
    );
    const hasThirdParty = THIRD_PARTY_SUBJECT_REGEX.test(clause);
    const hasOwnFirstPerson = FIRST_PERSON_REGEX.test(strippedPossessive);
    if (hasThirdParty && !hasOwnFirstPerson) {
      thirdPartySignalClauses += 1;
    }
  }

  return signalClauseCount > 0 && thirdPartySignalClauses === signalClauseCount;
}

export interface EvaluateEmotionalGranularityInput {
  question: string;
  followUpMessage?: string;
  normalizedQuery?: string;
  negatedEvents?: string[];
  suppressUnsolicitedHealing?: boolean;
  records: EmotionalGranularityRuntimeRecord[];
  maxSelected?: number;
}

export interface EvaluateEmotionalGranularityOutput {
  selectedRecords: EmotionalGranularityRuntimeRecord[];
  trace: EmotionalGranularityPipelineTrace;
}

/**
 * Context-gated Emotional Granularity evaluator shared by BOTH:
 * - Hybrid Intelligence (`HybridKnowledgeRetriever` -> DeepSeek prompt)
 * - Offline Symbolic Intelligence (`src/arcana/narrative/composer.ts`)
 *
 * Strictly enforces:
 * 1. Never triggers solely from Tarot cards or bare generic keywords.
 * 2. Requires authentic user situational phrasing matching the record's nuances / family.
 * 3. Blocks on explicit negation, counter-evidence, third-party-only attribution, or psych opt-out.
 */
export function evaluateEmotionalGranularity(
  input: EvaluateEmotionalGranularityInput
): EvaluateEmotionalGranularityOutput {
  const combinedRaw = [input.question, input.followUpMessage ?? ''].filter(Boolean).join(' ').trim();
  const normText = normalizeVietnameseText(combinedRaw || input.normalizedQuery || '');
  const normNegatedEvents = (input.negatedEvents ?? []).map((e) => normalizeVietnameseText(e));
  const maxSelected = Math.max(1, Math.min(input.maxSelected ?? 2, 2));

  const candidateIds: string[] = [];
  const eligibleIds: string[] = [];
  const blocked: EmotionalGranularityBlockedItem[] = [];

  if (input.records.length === 0 || !normText) {
    return {
      selectedRecords: [],
      trace: {
        indexedCount: input.records.length,
        candidateIds: [],
        eligibleIds: [],
        selected: [],
        blocked: [],
        usedInFinalResponseIds: [],
      },
    };
  }

  // Hard guard 1: Explicit healing / psychology opt-out
  if (input.suppressUnsolicitedHealing || EXPLICIT_PSYCH_OPTOUT_REGEX.test(normText)) {
    return {
      selectedRecords: [],
      trace: {
        indexedCount: input.records.length,
        candidateIds: [],
        eligibleIds: [],
        selected: [],
        blocked: [
          {
            id: '(global)',
            reason: 'Người dùng từ chối phân tích tâm lý/chữa lành hoặc chỉ yêu cầu giải nghĩa lá bài.',
          },
        ],
        usedInFinalResponseIds: [],
      },
    };
  }

  // Hard guard 2: Pure card-meaning lookup (never infer emotion from card name alone)
  if (PURE_CARD_LOOKUP_REGEX.test(normText)) {
    return {
      selectedRecords: [],
      trace: {
        indexedCount: input.records.length,
        candidateIds: [],
        eligibleIds: [],
        selected: [],
        blocked: [
          {
            id: '(global)',
            reason: 'Câu hỏi tra cứu ý nghĩa lá bài thuần túy — không tự suy diễn cảm xúc từ lá bài.',
          },
        ],
        usedInFinalResponseIds: [],
      },
    };
  }

  const scored: Array<{
    record: EmotionalGranularityRuntimeRecord;
    score: number;
    matchedNuances: string[];
  }> = [];

  for (const record of input.records) {
    const spec = FAMILY_MATCHERS[record.id];
    const matchedNuances: string[] = [];
    let rawSignalScore = 0;

    // 1. Direct match against real source `nuances[]` phrases (multi-word exact substring)
    for (const nuance of record.nuances) {
      const normNuance = normalizeVietnameseText(nuance);
      if (normNuance.length >= 8 && normText.includes(normNuance)) {
        matchedNuances.push(nuance);
        rawSignalScore += 3.2;
      }
    }

    // 2. Contextual Vietnamese situational patterns for known family IDs
    if (spec) {
      for (const rx of spec.positivePatterns) {
        if (rx.test(normText)) {
          rawSignalScore += 2.6;
        }
      }
    }

    // Also check if negation matched even when positive pattern matched (so negated queries show clearly in `blocked`)
    const specNegated = spec ? spec.negationPatterns.some((rx) => rx.test(normText)) : false;
    const isCandidate = rawSignalScore > 0 || specNegated;

    if (!isCandidate) continue;
    candidateIds.push(record.id);

    // Guard A: Explicit negation or contradiction in user text
    if (specNegated) {
      blocked.push({
        id: record.id,
        reason: `Người dùng phủ định trực tiếp hoặc mâu thuẫn với trạng thái "${record.vietnameseName}".`,
      });
      continue;
    }

    // Guard B: Record-level counter-evidence
    const matchedCounter = record.counterEvidence.find((ce) => {
      const normCe = normalizeVietnameseText(ce).replace(/_/g, ' ');
      return normCe.length >= 4 && normText.includes(normCe);
    });
    if (matchedCounter) {
      blocked.push({
        id: record.id,
        reason: `Bị chặn bởi counterEvidence ("${matchedCounter}").`,
      });
      continue;
    }

    // Guard C: Negated events extracted by context engine contradict this family
    // Only block when the negated event ACTUALLY negates this family (never when an unrelated "khong con..." appears in the same sentence)
    const normFamilyName = normalizeVietnameseText(record.vietnameseName);
    const negatedEventHit = normNegatedEvents.find((ne) => {
      if (spec && spec.negationPatterns.some((rx) => rx.test(ne))) return true;
      const explicitNegOfFamily = new RegExp(
        `\\b(khong|chang|chua)\\s+(he|con|bi|phai|co)?\\s*${normFamilyName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`
      );
      return normFamilyName.length >= 5 && explicitNegOfFamily.test(ne);
    });
    if (negatedEventHit) {
      blocked.push({
        id: record.id,
        reason: `Mâu thuẫn với sự kiện người dùng đã phủ định ("${negatedEventHit}").`,
      });
      continue;
    }

    // Guard D: Third-party attribution (emotion belongs to someone else, not querent)
    if (spec && isThirdPartyOnlyAttribution(normText, spec.coreSignalRegex)) {
      blocked.push({
        id: record.id,
        reason: 'Cảm xúc trong câu hỏi thuộc về người thứ ba — không tự quy chụp cho người xem.',
      });
      continue;
    }

    // Guard E: Minimum contextual confidence threshold
    if (rawSignalScore < 2.5) {
      blocked.push({
        id: record.id,
        reason: 'Tín hiệu ngữ cảnh quá yếu, không đủ căn cứ kích hoạt.',
      });
      continue;
    }

    eligibleIds.push(record.id);
    scored.push({
      record,
      score: Number(rawSignalScore.toFixed(2)),
      matchedNuances:
        matchedNuances.length > 0 ? matchedNuances : record.nuances.slice(0, 2),
    });
  }

  scored.sort((a, b) => b.score - a.score);

  // Select top 1 (or up to 2 only if second is genuinely strong and distinct)
  const chosen: typeof scored = [];
  if (scored.length > 0) {
    chosen.push(scored[0]);
    if (maxSelected >= 2 && scored.length > 1 && scored[1].score >= 2.6) {
      chosen.push(scored[1]);
    }
  }

  const selectedItems: EmotionalGranularitySelectedItem[] = chosen.map((c) => ({
    id: c.record.id,
    vietnameseName: c.record.vietnameseName,
    mirroringCue: c.record.mirroringCue,
    matchedNuances: c.matchedNuances,
    score: c.score,
    sourceFile: c.record.sourceFile,
    sourceFieldMap: c.record.sourceFieldMap,
  }));

  return {
    selectedRecords: chosen.map((c) => c.record),
    trace: {
      indexedCount: input.records.length,
      candidateIds,
      eligibleIds,
      selected: selectedItems,
      blocked,
      usedInFinalResponseIds: [],
    },
  };
}

const STOPWORDS_VI = new Set([
  'cua',
  'trong',
  'mot',
  'nhung',
  'khong',
  'nhieu',
  'khi',
  'ban',
  'minh',
  'dang',
  'cho',
  'voi',
  'nhu',
  'nay',
  'nhung',
  'nhieu',
  'cung',
  'rat',
  'hon',
  'nen',
  'hay',
  'nhung',
  'van',
  'duoc',
  'nguoi',
  'chuyen',
  'dieu',
  'that',
  'nhau',
  'roi',
  'thi',
  'lai',
]);

function extractContentTokens(text: string): string[] {
  return normalizeVietnameseText(text)
    .split(/\s+/)
    .filter((tok) => tok.length >= 3 && !STOPWORDS_VI.has(tok));
}

/**
 * Honestly verifies whether each selected Emotional Granularity item was ACTUALLY reflected
 * in the final response text (never assumes SELECTED === USED).
 */
export function detectUsedEmotionalGranularityIds(
  finalResponseText: string,
  selected: EmotionalGranularitySelectedItem[]
): string[] {
  if (!finalResponseText.trim() || selected.length === 0) return [];
  const normResponse = normalizeVietnameseText(finalResponseText);
  const responseTokenSet = new Set(extractContentTokens(finalResponseText));
  const used: string[] = [];

  for (const item of selected) {
    const normCue = normalizeVietnameseText(item.mirroringCue);
    if (normCue.length >= 12 && normResponse.includes(normCue)) {
      used.push(item.id);
      continue;
    }

    const cueTokens = Array.from(
      new Set([
        ...extractContentTokens(item.mirroringCue),
        ...extractContentTokens(item.vietnameseName),
        ...item.matchedNuances.flatMap((n) => extractContentTokens(n)),
      ])
    );
    let overlap = 0;
    for (const tok of cueTokens) {
      if (responseTokenSet.has(tok)) overlap += 1;
    }
    if (overlap >= 3) {
      used.push(item.id);
    }
  }

  return used;
}

/**
 * Read-only Offline Symbolic Intelligence catalog of the 10 verified Emotional Granularity
 * families (matching `psychology/emotional_granularity.json` v1.0.0 schema).
 *
 * NOTE: Used STRICTLY by Offline Symbolic Intelligence (`src/arcana/narrative/composer.ts`)
 * when running locally in the browser/Web Worker with zero server or corpus disk access.
 * Server-side Corpus 10K (`server/corpus/corpusLoader.ts`) NEVER reads this constant — it
 * always reads and validates `data/corpus/psychology/emotional_granularity.json` dynamically
 * from disk so `CORPUS_NOT_AVAILABLE` vs `CORPUS_READY` reporting remains 100% honest.
 */
export const OFFLINE_EMOTIONAL_GRANULARITY_CATALOG: ReadonlyArray<Record<string, unknown>> = [
  {
    id: 'ambivalence',
    vietnameseName: 'Lưỡng lự hai chiều',
    nuances: [
      'vừa muốn tiến vừa sợ tổn thương',
      'vừa tiếc vừa mệt',
      'muốn đổi nhưng ngại rủi ro',
    ],
    mirroringCue: 'Trong cùng một chuyện lại có hai cảm giác kéo về hai phía khác nhau.',
  },
  {
    id: 'fear_of_loss',
    vietnameseName: 'Nỗi sợ mất mát',
    nuances: [
      'sợ đánh mất điều đang có',
      'sợ bị thay thế hoặc bỏ lại',
      'níu giữ vì sợ trống trải',
    ],
    mirroringCue: 'Cảm giác lo mất đi điều mình trân trọng đang làm bạn khó thả lỏng để nhìn rộng hơn.',
  },
  {
    id: 'unspoken_hurt',
    vietnameseName: 'Tổn thương nén lại',
    nuances: [
      'tổn thương nhưng không nói ra',
      'giữ trong lòng và giả vờ ổn',
      'chạm vào vết thương cũ',
    ],
    mirroringCue: 'Có phần chạnh lòng hoặc tổn thương bạn giữ kín trong lòng thay vì nói thẳng ra.',
  },
  {
    id: 'need_for_validation',
    vietnameseName: 'Khao khát được công nhận',
    nuances: [
      'muốn được công nhận công sức',
      'cố gắng nhiều nhưng không ai ghi nhận',
      'mong một lời xác nhận giá trị',
    ],
    mirroringCue: 'Điều bạn đang tìm không chỉ là kết quả, mà còn là cảm giác nỗ lực của mình được nhìn thấy và công nhận.',
  },
  {
    id: 'exhaustion_and_burnout',
    vietnameseName: 'Kiệt sức tinh thần',
    nuances: [
      'kiệt sức vì gồng gánh quá lâu',
      'cạn năng lượng và quá tải tinh thần',
      'không còn hơi sức để cố thêm',
    ],
    mirroringCue: 'Sự mệt mỏi lúc này không chỉ là thiếu động lực, mà là dấu hiệu năng lượng tinh thần đã bị kéo căng quá lâu.',
  },
  {
    id: 'regret_and_self_blame',
    vietnameseName: 'Tiếc nuối & Tự trách',
    nuances: [
      'day dứt và tự trách bản thân',
      'giá như lúc đó làm khác đi',
      'tiếc nuối chuyện đã qua',
    ],
    mirroringCue: 'Bạn đang nhìn lại lựa chọn cũ bằng con mắt khắt khe với chính mình nhiều hơn mức cần thiết.',
  },
  {
    id: 'hope_vs_doubt',
    vietnameseName: 'Hy vọng xen nghi ngờ',
    nuances: [
      'vừa hy vọng vừa nghi ngờ',
      'muốn tin nhưng sợ thất vọng',
      'sợ mừng hụt',
    ],
    mirroringCue: 'Một phần trong bạn muốn tin vào tín hiệu tích cực, nhưng phần còn lại vẫn dè chừng vì sợ hụt hẫng.',
  },
  {
    id: 'feeling_unseen_or_disconnected',
    vietnameseName: 'Cảm giác lạc nhịp / Cô đơn trong kết nối',
    nuances: [
      'ở cạnh nhau nhưng vẫn thấy cô đơn',
      'lạc nhịp và không ai thực sự hiểu',
      'cảm giác vô hình trong mối quan hệ',
    ],
    mirroringCue: 'Điều khiến bạn chùng xuống là cảm giác dù vẫn có kết nối bề ngoài nhưng lại thiếu sự chạm tới thật sự.',
  },
  {
    id: 'decision_fatigue',
    vietnameseName: 'Mệt mỏi vì phải lựa chọn',
    nuances: [
      'mệt mỏi vì phải lựa chọn quá nhiều',
      'nghĩ đi nghĩ lại mãi không chốt được',
      'quá tải quyết định',
    ],
    mirroringCue: 'Sự rối bời hiện tại đến nhiều từ việc phải cân nhắc quá lâu hơn là vì bạn thiếu khả năng quyết định.',
  },
  {
    id: 'quiet_clarity',
    vietnameseName: 'Tỉnh táo & Rõ ràng nội tâm',
    nuances: [
      'bình tĩnh hơn và thấy rõ mình cần gì',
      'lòng đã lắng xuống',
      'thấy rõ điều gì không còn phù hợp',
    ],
    mirroringCue: 'Trạng thái hiện tại cho thấy cảm xúc đã lắng lại đủ để bạn nhìn tình huống bằng sự tỉnh táo và rõ ràng hơn.',
  },
];

let cachedOfflineRecords: EmotionalGranularityRuntimeRecord[] | null = null;

/**
 * Read-only adapter loader for Offline Symbolic Intelligence (runs in browser / Web Worker
 * with zero filesystem dependency so cold starts without `data/corpus/` never crash).
 */
export function getOfflineEmotionalGranularityRecords(): EmotionalGranularityRuntimeRecord[] {
  if (cachedOfflineRecords) return cachedOfflineRecords;
  const adapted: EmotionalGranularityRuntimeRecord[] = [];
  for (let i = 0; i < OFFLINE_EMOTIONAL_GRANULARITY_CATALOG.length; i += 1) {
    const res = adaptEmotionalGranularityRecord(
      OFFLINE_EMOTIONAL_GRANULARITY_CATALOG[i],
      'psychology/emotional_granularity.json',
      i
    );
    if (res.record) adapted.push(res.record);
  }
  cachedOfflineRecords = adapted;
  return adapted;
}
