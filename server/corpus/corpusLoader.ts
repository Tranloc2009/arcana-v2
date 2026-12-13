import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {
  normalizeCardIdToHyphen,
  normalizeVietnameseText,
} from '../../src/shared/contextEngine';
import {
  adaptEmotionalGranularityRecord,
  type EmotionalGranularityRuntimeRecord,
} from '../../src/shared/emotionalGranularity';
import type {
  CardOrientation,
  CorpusImportReport,
  CorpusModuleAudit,
  EmotionalGranularityAuditSummary,
  KnowledgeGraphEdge,
  SchemaValidationIssue,
} from '../../src/shared/types';
import { extractZipBufferSafely } from './zipExtractor';

export interface CorpusKnowledgeEntry {
  id: string;
  cardIds: string[]; // Normalized hyphenated card IDs (e.g. major-00, cups-02)
  originalCardIds: string[]; // Preserved original corpus card IDs (e.g. major_00)
  orientation?: CardOrientation | 'any';
  topic: string;
  position?: string;
  layer: string;
  content: string;
  requiredFacts: string[];
  excludedContexts: string[];
  counterEvidence: string[];
  keywords: string[];
  metadata: Record<string, unknown>;
}

export interface CorpusSignatureInsight {
  id: string;
  cardIds: string[];
  orientation?: CardOrientation | 'any';
  topic: string;
  text: string;
  requiredFacts: string[];
  excludedContexts: string[];
  counterEvidence: string[];
  emotionalTone?: string;
}

export interface CorpusWowPattern {
  id: string;
  category: string;
  titleVi?: string;
  cardIds: string[];
  topic: string;
  patternText: string;
  expressionTemplates: string[];
  requiredFacts: string[];
  minFacts: number;
  excludedContexts: string[];
  counterEvidence: string[];
  targetEntity?: string;
  detailTokens: string[];
}

export interface CorpusPsychologyRule {
  id: string;
  principle: string;
  topic: string;
  tensionCategory: string;
  guidanceVi: string;
  cognitiveReframeVi?: string;
  naturalExpressionGuide?: string;
  triggers: string[];
  counterEvidence: string[];
  sourceModule: 'psychological_insight_rules' | 'emotional_granularity';
  /** Present on adapted emotional_granularity records */
  nuances?: string[];
  mirroringCue?: string;
  sourceFile?: string;
  sourceFieldMap?: Record<string, string>;
  adapted?: boolean;
}

export interface CorpusPsychologicalMechanism {
  id: string;
  name: string;
  kind: 'constructive' | 'falsification_guardrail' | 'resonance_rule' | 'grounding_rule' | 'memory_rule';
  descriptionVi: string;
  guidanceVi: string;
  triggers: string[];
  sourceFile: string;
}

export interface CorpusEmotionalExpression {
  id: string;
  emotion: string;
  nuancePair?: string;
  expressions: string[];
  avoidCliches: string[];
}

export interface CorpusSymbolicConnection {
  cardId: string;
  originalCardId: string;
  visualBridgeVi: string;
  metaphorVi: string;
  reflectionQuestionsVi: string[];
  archetypeVi?: string;
}

export interface CorpusReasoningRule {
  id: string;
  category: string;
  title: string;
  guidanceVi: string;
  triggers: string[];
  counterEvidence: string[];
  sourceFile: string;
}

export interface CorpusNarrativeStrategy {
  id: string;
  category: string;
  title: string;
  guidanceVi: string;
  examplesVi: string[];
  sourceFile: string;
}

export interface CorpusRelationshipState {
  id: string;
  stateName: string;
  descriptionVi: string;
  behavioralSignals: string[];
  guidanceVi: string;
}

export interface CorpusConversationExample {
  id: string;
  topic: string;
  turnCount: number;
  isHoldout: boolean;
}

export interface LoadedCorpusStore {
  report: CorpusImportReport;
  entries: CorpusKnowledgeEntry[];
  signatureInsights: CorpusSignatureInsight[];
  wowPatterns: CorpusWowPattern[];
  psychologyRules: CorpusPsychologyRule[];
  emotionalGranularity: EmotionalGranularityRuntimeRecord[];
  psychologicalMechanisms: CorpusPsychologicalMechanism[];
  emotionalExpressions: CorpusEmotionalExpression[];
  symbolicConnections: Map<string, CorpusSymbolicConnection>;
  contextualReasoningRules: CorpusReasoningRule[];
  narrativeStrategies: CorpusNarrativeStrategy[];
  relationshipStates: CorpusRelationshipState[];
  conversationExamples: CorpusConversationExample[];
  knowledgeGraphEdges: KnowledgeGraphEdge[];
  genZNlpLexicon: Record<string, string>;
}

interface ManifestFileSpec {
  path: string;
  sizeBytes: number;
  sha256: string;
}

interface AuthoritativeManifest {
  name: string;
  version: string;
  generatedAt: string;
  totalFiles: number;
  totalSizeBytes: number;
  coreEntries: number;
  files: ManifestFileSpec[];
}

const CORE_AUTHORING_DIRS = new Set([
  'interpretations',
  'positions',
  'combinations',
  'multi_card',
  'deep_interpretations',
  'situations',
]);

// Concrete behavioral detail tokens that MUST be explicitly confirmed by the user before appearing in WOW text
const CONCRETE_WOW_DETAIL_TOKENS = [
  'tha tim',
  'xem story',
  'nhieu tuan',
  'block',
  'unfollow',
  'tan suat nhan tin',
  'seen khong rep',
  'an story',
];

function computeFileSha256(filePath: string): string {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

function getActualType(val: unknown): string {
  if (val === null) return 'null';
  if (Array.isArray(val)) return 'array';
  return typeof val;
}

function toStringArray(val: unknown): string[] {
  if (!val) return [];
  if (Array.isArray(val)) {
    const out: string[] = [];
    for (const item of val) {
      if (typeof item === 'string' && item.trim()) {
        out.push(item.trim());
      } else if (item && typeof item === 'object') {
        const o = item as Record<string, unknown>;
        const picked =
          o.fact ??
          o.factType ??
          o.factId ??
          o.context ??
          o.tag ??
          o.signal ??
          o.text ??
          o.label ??
          o.name ??
          o.id;
        if (typeof picked === 'string' && picked.trim()) {
          out.push(picked.trim());
        }
      }
    }
    return out;
  }
  if (typeof val === 'string' && val.trim()) {
    return [val.trim()];
  }
  if (val && typeof val === 'object') {
    const o = val as Record<string, unknown>;
    const collected: string[] = [];
    for (const key of ['required', 'confirmed', 'mustHave', 'allOf', 'anyOf', 'facts', 'items', 'tags']) {
      if (o[key]) collected.push(...toStringArray(o[key]));
    }
    return collected;
  }
  return [];
}

function firstNonEmptyString(values: unknown[]): string {
  for (const val of values) {
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.trim();
    }
    if (Array.isArray(val)) {
      for (const item of val) {
        if (typeof item === 'string' && item.trim().length > 0) {
          return item.trim();
        }
        if (item && typeof item === 'object') {
          const nested = firstNonEmptyString([
            (item as Record<string, unknown>).text,
            (item as Record<string, unknown>).template,
            (item as Record<string, unknown>).vi,
            (item as Record<string, unknown>).content,
            (item as Record<string, unknown>).expression,
          ]);
          if (nested) return nested;
        }
      }
    }
    if (val && typeof val === 'object') {
      const o = val as Record<string, unknown>;
      const nested = firstNonEmptyString([
        o.vi,
        o.text,
        o.template,
        o.default,
        o.primary,
        o.gentle,
        o.direct,
        o.summary,
        o.description,
      ]);
      if (nested) return nested;
    }
  }
  return '';
}

function extractEntryCardIds(raw: Record<string, unknown>): {
  original: string[];
  normalized: string[];
} {
  const rawList: string[] = [];
  const singleKeys = ['cardId', 'card_id', 'primaryCard', 'primaryCardId'];
  for (const k of singleKeys) {
    if (typeof raw[k] === 'string' && raw[k].trim()) rawList.push(raw[k].trim());
  }

  const arrayKeys = [
    'cardIds',
    'card_ids',
    'linkedCards',
    'linked_cards',
    'relatedCards',
    'related_cards',
    'triggerCards',
    'trigger_cards',
    'associatedCards',
    'cards',
    'cardConditions',
  ];
  for (const k of arrayKeys) {
    const arr = raw[k];
    if (!Array.isArray(arr)) continue;
    for (const c of arr) {
      if (typeof c === 'string' && c.trim()) {
        rawList.push(c.trim());
      } else if (c && typeof c === 'object') {
        const obj = c as Record<string, unknown>;
        const cid = obj.card_id ?? obj.cardId ?? obj.id;
        if (typeof cid === 'string' && cid.trim()) {
          rawList.push(cid.trim());
        }
      }
    }
  }

  const uniqueOrig = Array.from(new Set(rawList.filter(Boolean)));
  const uniqueNorm = Array.from(new Set(uniqueOrig.map(normalizeCardIdToHyphen)));
  return { original: uniqueOrig, normalized: uniqueNorm };
}

function normalizeOrientation(val: unknown): CardOrientation | 'any' {
  const s = String(val ?? '').toLowerCase();
  if (s === 'upright' || s === 'xuoi') return 'upright';
  if (s === 'reversed' || s === 'nguoc') return 'reversed';
  return 'any';
}

function extractEntryContent(raw: Record<string, unknown>): string {
  return firstNonEmptyString([
    raw.content,
    raw.text,
    raw.interpretation,
    raw.meaning,
    raw.insight,
    raw.synthesis,
    raw.summary,
    raw.narrative,
    raw.coreProposition,
    raw.response,
    raw.reply,
  ]);
}

/**
 * Structure-aware recursive JSON record extractor.
 * Never assumes a single hardcoded wrapper key: handles top-level arrays,
 * named wrapper arrays, nested category/group containers (propagating parent
 * category/topic/tension metadata), and ID-keyed object maps.
 */
function extractStructuredRecords(
  raw: unknown,
  preferredArrayKeys: string[],
  inheritedMeta: Record<string, unknown> = {},
  depth = 0
): Record<string, unknown>[] {
  if (!raw || depth > 5) return [];

  if (Array.isArray(raw)) {
    const out: Record<string, unknown>[] = [];
    for (const item of raw) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      const obj = item as Record<string, unknown>;
      // Check if this array element is a category/group container holding child records
      const childContainerKey = preferredArrayKeys.find(
        (k) => Array.isArray(obj[k]) && (obj[k] as unknown[]).some((x) => x && typeof x === 'object')
      );
      if (childContainerKey && !obj.coreProposition && !obj.text && !obj.primaryInterpretation && !obj.naturalExpressionTemplate) {
        const parentContext: Record<string, unknown> = {
          ...inheritedMeta,
          ...(typeof obj.category === 'string' ? { category: obj.category } : {}),
          ...(typeof obj.topic === 'string' ? { topic: obj.topic } : {}),
          ...(typeof obj.tensionCategory === 'string' ? { tensionCategory: obj.tensionCategory } : {}),
          ...(typeof obj.tension === 'string' ? { tensionCategory: obj.tension } : {}),
          ...(typeof obj.name === 'string' ? { parentGroupName: obj.name } : {}),
          ...(typeof obj.title === 'string' ? { parentGroupTitle: obj.title } : {}),
        };
        out.push(
          ...extractStructuredRecords(obj[childContainerKey], preferredArrayKeys, parentContext, depth + 1)
        );
      } else {
        out.push({ ...inheritedMeta, ...obj });
      }
    }
    return out;
  }

  if (typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;

    // 1. Check preferred array keys first
    for (const key of preferredArrayKeys) {
      if (Array.isArray(obj[key])) {
        const extracted = extractStructuredRecords(obj[key], preferredArrayKeys, inheritedMeta, depth + 1);
        if (extracted.length > 0) return extracted;
      }
    }

    // 2. Check ANY array property whose elements are objects (handles unforeseen wrapper key names)
    const objectArrayCandidates: Record<string, unknown>[] = [];
    for (const [k, v] of Object.entries(obj)) {
      if (['metadata', 'meta', 'schema', 'version', 'stats', 'summary', 'changelog', 'bannedCliches'].includes(k)) {
        continue;
      }
      if (Array.isArray(v) && v.some((x) => x && typeof x === 'object' && !Array.isArray(x))) {
        const nested = extractStructuredRecords(
          v,
          preferredArrayKeys,
          { ...inheritedMeta, _containerKey: k },
          depth + 1
        );
        objectArrayCandidates.push(...nested);
      }
    }
    if (objectArrayCandidates.length > 0) {
      return objectArrayCandidates;
    }

    // 3. Check keyed object maps (e.g. { "WOW-001": {...} }, { "major_00": {...} }, { "byCategory": { ... } })
    const mapEntries: Record<string, unknown>[] = [];
    for (const [k, v] of Object.entries(obj)) {
      if (
        !v ||
        typeof v !== 'object' ||
        Array.isArray(v) ||
        ['metadata', 'meta', 'schema', 'stats', 'summary', 'config'].includes(k)
      ) {
        continue;
      }
      const childObj = v as Record<string, unknown>;
      // Does childObj itself hold a nested array or map?
      const hasNestedArray = Object.values(childObj).some(
        (val) => Array.isArray(val) && val.some((x) => x && typeof x === 'object')
      );
      if (hasNestedArray && !childObj.id && !childObj.text && !childObj.coreProposition && !childObj.primaryInterpretation) {
        mapEntries.push(
          ...extractStructuredRecords(
            childObj,
            preferredArrayKeys,
            { ...inheritedMeta, category: inheritedMeta.category ?? k, _parentKey: k },
            depth + 1
          )
        );
      } else {
        mapEntries.push({
          ...inheritedMeta,
          _mapKey: k,
          id: childObj.id ?? k,
          ...childObj,
        });
      }
    }
    if (mapEntries.length > 0) {
      return mapEntries;
    }
  }

  return [];
}

function normalizeCorpusTopic(raw: unknown): string {
  const norm = normalizeVietnameseText(String(raw ?? 'general'))
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_|_$/g, '');
  if (!norm || norm === 'all' || norm === 'any' || norm === 'general' || norm === 'universal') {
    return 'general';
  }
  if (
    norm.includes('love') ||
    norm.includes('relation') ||
    norm.includes('romant') ||
    norm.includes('tinh') ||
    norm.includes('ex') ||
    norm.includes('crush') ||
    norm.includes('situationship')
  ) {
    return 'love';
  }
  if (norm.includes('career') || norm.includes('work') || norm.includes('job') || norm.includes('cong_viec')) {
    return 'career';
  }
  if (norm.includes('study') || norm.includes('edu') || norm.includes('hoc')) {
    return 'study';
  }
  if (norm.includes('family') || norm.includes('gia_dinh')) {
    return 'family';
  }
  if (norm.includes('friend') || norm.includes('ban_be')) {
    return 'friendship';
  }
  if (norm.includes('finance') || norm.includes('money') || norm.includes('tai_chinh')) {
    return 'finance';
  }
  return 'general';
}

function mapRawToCorpusEntry(
  raw: Record<string, unknown>,
  fallbackLayer: string,
  filePath: string
): { entry: CorpusKnowledgeEntry | null; issue?: SchemaValidationIssue } {
  const id = String(raw.id ?? raw.entry_id ?? raw.entryId ?? '').trim();
  const content = extractEntryContent(raw);

  if (!id) {
    return {
      entry: null,
      issue: {
        filePath,
        recordId: '(missing-id)',
        schemaUsed: 'corpus_entry.schema.json',
        field: 'id',
        actualType: getActualType(raw.id),
        expectedType: 'non-empty string',
        reason: 'Bản ghi thiếu trường định danh id/entry_id.',
        resolution: 'Kiểm tra lại bản ghi nguồn hoặc ánh xạ khóa định danh trong adapter.',
      },
    };
  }

  if (!content) {
    return {
      entry: null,
      issue: {
        filePath,
        recordId: id,
        schemaUsed: 'corpus_entry.schema.json',
        field: 'text / content',
        actualType: getActualType(raw.text ?? raw.content),
        expectedType: 'non-empty string',
        reason: 'Bản ghi không có nội dung văn bản ở trường text/content/interpretation.',
        resolution: 'Nếu đây là dữ liệu phụ trợ (ví dụ hội thoại đa lượt), cần định tuyến sang schema chuyên biệt thay vì corpus_entry.',
      },
    };
  }

  const { original, normalized } = extractEntryCardIds(raw);
  const topic = String(raw.topic ?? raw.domain ?? raw.category ?? 'general')
    .trim()
    .toLowerCase();
  const position =
    typeof raw.position === 'string'
      ? raw.position
      : typeof raw.spread_position === 'string'
        ? raw.spread_position
        : undefined;

  const requiredFacts = [
    ...toStringArray(raw.requiredFacts),
    ...toStringArray(raw.required_facts),
    ...toStringArray(raw.factRequirements),
    ...toStringArray(raw.requiredContext),
    ...toStringArray(raw.contextRequirements),
    ...toStringArray(raw.context_requirements),
  ];
  const excludedContexts = [
    ...toStringArray(raw.excludedContexts),
    ...toStringArray(raw.excluded_contexts),
    ...toStringArray(raw.excludedContext),
    ...toStringArray(raw.ineligible_contexts),
  ];
  const counterEvidence = [
    ...toStringArray(raw.counterEvidence),
    ...toStringArray(raw.counter_evidence),
  ];
  const keywords = [
    ...toStringArray(raw.keywords),
    ...toStringArray(raw.tags),
    ...toStringArray(raw.themes),
  ];

  return {
    entry: {
      id,
      cardIds: normalized,
      originalCardIds: original,
      orientation: normalizeOrientation(raw.orientation),
      topic: topic || 'general',
      position,
      layer: String(raw.layer ?? raw.entry_type ?? fallbackLayer),
      content,
      requiredFacts: Array.from(new Set(requiredFacts)),
      excludedContexts: Array.from(new Set(excludedContexts)),
      counterEvidence: Array.from(new Set(counterEvidence)),
      keywords: Array.from(new Set(keywords)),
      metadata: (raw.metadata as Record<string, unknown>) ?? {},
    },
  };
}

function resolveAuthoritativeManifest(
  workspaceRoot: string,
  corpusDir: string
): AuthoritativeManifest | null {
  const candidatePaths = [
    path.join(corpusDir, 'manifest.json'),
    path.join(workspaceRoot, 'public', 'assets', 'aistudio', 'manifest_61b09f2b.json'),
  ];
  for (const p of candidatePaths) {
    if (fs.existsSync(p)) {
      try {
        return JSON.parse(fs.readFileSync(p, 'utf8')) as AuthoritativeManifest;
      } catch {
        // continue
      }
    }
  }
  return null;
}

function findManifestFileOnDisk(
  manifestFile: ManifestFileSpec,
  corpusDir: string,
  attachmentsDir: string
): string | null {
  const directPath = path.join(corpusDir, manifestFile.path);
  if (fs.existsSync(directPath)) {
    return directPath;
  }

  if (!manifestFile.path.includes('/') && fs.existsSync(attachmentsDir)) {
    const ext = path.extname(manifestFile.path);
    const base = path.basename(manifestFile.path, ext);
    const sha8 = manifestFile.sha256.slice(0, 8);
    const hashedCandidate = path.join(attachmentsDir, `${base}_${sha8}${ext}`);
    if (fs.existsSync(hashedCandidate)) {
      return hashedCandidate;
    }
  }

  return null;
}

function loadJsonWithStatus(filePath: string): {
  exists: boolean;
  readable: boolean;
  data: unknown | null;
  error?: string;
} {
  if (!fs.existsSync(filePath)) {
    return { exists: false, readable: false, data: null };
  }
  try {
    const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return { exists: true, readable: true, data };
  } catch (err) {
    return {
      exists: true,
      readable: false,
      data: null,
      error: err instanceof Error ? err.message : 'JSON parse error',
    };
  }
}

function walkCorpusRelativeFiles(corpusDir: string, rel = ''): string[] {
  if (!fs.existsSync(corpusDir)) return [];
  const fullDir = rel ? path.join(corpusDir, rel) : corpusDir;
  let out: string[] = [];
  for (const ent of fs.readdirSync(fullDir, { withFileTypes: true })) {
    const nextRel = rel ? `${rel}/${ent.name}` : ent.name;
    if (ent.isDirectory()) {
      out = out.concat(walkCorpusRelativeFiles(corpusDir, nextRel));
    } else {
      out.push(nextRel);
    }
  }
  return out.sort();
}

/**
 * Discovers files matching a predicate from the authoritative manifest (with fallback
 * to actual directory walk so isolated test fixtures work seamlessly without hardcoded paths).
 */
function discoverFiles(
  corpusDir: string,
  manifestPaths: string[],
  diskFiles: string[],
  matcher: (relPath: string) => boolean
): { expectedPaths: string[]; existingPaths: string[] } {
  const fromManifest = manifestPaths.filter(matcher);
  const fromDisk = diskFiles.filter(matcher);
  const expectedSet = new Set(fromManifest.length > 0 ? fromManifest : fromDisk);
  const existingPaths = Array.from(new Set([...fromDisk, ...fromManifest])).filter((rel) =>
    fs.existsSync(path.join(corpusDir, rel))
  );
  return {
    expectedPaths: Array.from(expectedSet).sort(),
    existingPaths: existingPaths.sort(),
  };
}

function loadRuntimeShards(
  corpusDir: string,
  shardRelPaths: string[],
  stringTablesRelPath: string | undefined
): {
  entries: CorpusKnowledgeEntry[];
  readableFiles: number;
  issues: SchemaValidationIssue[];
} {
  const entries: CorpusKnowledgeEntry[] = [];
  const issues: SchemaValidationIssue[] = [];
  let readableFiles = 0;

  const stringTablesPath = stringTablesRelPath
    ? path.join(corpusDir, stringTablesRelPath)
    : path.join(corpusDir, 'runtime_dataset', 'string_tables.json');
  const stRes = loadJsonWithStatus(stringTablesPath);
  const stringTables = (stRes.data as Record<string, string[]> | null) ?? null;

  for (const relPath of shardRelPaths) {
    const fullPath = path.join(corpusDir, relPath);
    const topicFallback = path.basename(relPath, '.json');
    const shardRes = loadJsonWithStatus(fullPath);
    if (!shardRes.exists) continue;
    if (!shardRes.readable || !shardRes.data) {
      issues.push({
        filePath: relPath,
        recordId: '(file-level)',
        schemaUsed: 'runtime_shard.json',
        field: '(json)',
        actualType: 'invalid_json',
        expectedType: 'object | array',
        reason: shardRes.error ?? 'Không thể đọc tệp shard JSON.',
        resolution: 'Kiểm tra lại tính toàn vẹn tệp shard trong gói ZIP.',
      });
      continue;
    }
    readableFiles += 1;

    const rawShard = shardRes.data;
    const records: unknown[] = Array.isArray(rawShard)
      ? rawShard
      : Array.isArray((rawShard as { entries?: unknown[] }).entries)
        ? (rawShard as { entries: unknown[] }).entries
        : Array.isArray((rawShard as { records?: unknown[] }).records)
          ? (rawShard as { records: unknown[] }).records
          : Array.isArray((rawShard as { items?: unknown[] }).items)
            ? (rawShard as { items: unknown[] }).items
            : [];

    for (let idx = 0; idx < records.length; idx += 1) {
      const rec = records[idx];
      if (!rec || typeof rec !== 'object') {
        issues.push({
          filePath: relPath,
          recordId: `row_${idx}`,
          schemaUsed: 'runtime_shard_entry',
          field: '(record)',
          actualType: getActualType(rec),
          expectedType: 'object',
          reason: 'Phần tử trong runtime shard không phải JSON object.',
          resolution: 'Kiểm tra cấu trúc mảng entries trong shard.',
        });
        continue;
      }

      const obj = { ...(rec as Record<string, unknown>) };

      if (stringTables) {
        if (typeof obj.i === 'string' && !obj.id) obj.id = obj.i;
        if (typeof obj.tx === 'string' && !obj.content) obj.content = obj.tx;
        if (typeof obj.txt === 'string' && !obj.content) obj.content = obj.txt;

        if (typeof obj.c === 'number' && stringTables.category?.[obj.c]) {
          obj.layer = stringTables.category[obj.c];
        } else if (typeof obj.c === 'number' && stringTables.cards?.[obj.c]) {
          obj.cardId = stringTables.cards[obj.c];
        }

        if (Array.isArray(obj.cc) && stringTables.card) {
          const decodedCardIds: string[] = [];
          const decodedOrients: string[] = [];
          for (const pair of obj.cc) {
            if (Array.isArray(pair) && typeof pair[0] === 'number') {
              const cardCode = stringTables.card[pair[0]];
              if (cardCode) decodedCardIds.push(cardCode);
              if (typeof pair[1] === 'number') {
                decodedOrients.push(pair[1] === 0 ? 'upright' : pair[1] === 1 ? 'reversed' : 'any');
              }
            }
          }
          if (decodedCardIds.length > 0) obj.cardIds = decodedCardIds;
          if (decodedOrients.length === 1) {
            obj.orientation = decodedOrients[0];
          } else if (decodedOrients.length > 1) {
            const uniqueOrients = new Set(decodedOrients);
            obj.orientation = uniqueOrients.size === 1 ? decodedOrients[0] : 'any';
          }
        }

        if (Array.isArray(obj.t) && typeof obj.t[0] === 'number' && stringTables.topic?.[obj.t[0]]) {
          obj.topic = stringTables.topic[obj.t[0]];
        } else if (typeof obj.t === 'number' && stringTables.topics?.[obj.t]) {
          obj.topic = stringTables.topics[obj.t];
        } else if (typeof obj.topic === 'number' && stringTables.topics?.[obj.topic]) {
          obj.topic = stringTables.topics[obj.topic];
        }

        if (Array.isArray(obj.pr) && typeof obj.pr[0] === 'number' && stringTables.position?.[obj.pr[0]]) {
          obj.position = stringTables.position[obj.pr[0]];
        } else if (typeof obj.p === 'number' && stringTables.positions?.[obj.p]) {
          obj.position = stringTables.positions[obj.p];
        }

        if (Array.isArray(obj.th) && stringTables.theme) {
          obj.keywords = (obj.th as unknown[])
            .filter((n): n is number => typeof n === 'number')
            .map((n) => stringTables.theme[n])
            .filter((s): s is string => Boolean(s));
        }
        if (Array.isArray(obj.rc) && stringTables.context) {
          obj.requiredFacts = (obj.rc as unknown[])
            .filter((n): n is number => typeof n === 'number')
            .map((n) => stringTables.context[n])
            .filter((s): s is string => Boolean(s));
        }
        if (Array.isArray(obj.fr) && stringTables.context) {
          const decodedFr = (obj.fr as unknown[])
            .filter((n): n is number => typeof n === 'number')
            .map((n) => stringTables.context[n])
            .filter((s): s is string => Boolean(s));
          obj.requiredFacts = [...toStringArray(obj.requiredFacts), ...decodedFr];
        }
        if (Array.isArray(obj.ec) && stringTables.context) {
          obj.excludedContexts = (obj.ec as unknown[])
            .filter((n): n is number => typeof n === 'number')
            .map((n) => stringTables.context[n])
            .filter((s): s is string => Boolean(s));
        }
        if (typeof obj.o === 'number' && stringTables.orientations?.[obj.o]) {
          obj.orientation = stringTables.orientations[obj.o];
        }
      }

      if (!obj.topic) obj.topic = topicFallback;
      const { entry, issue } = mapRawToCorpusEntry(obj, 'runtime_shard', relPath);
      if (entry) {
        entries.push(entry);
      } else if (issue) {
        issues.push(issue);
      }
    }
  }

  return { entries, readableFiles, issues };
}

/**
 * Loads core 10K authoring JSONL entries ONLY from true core-entry files.
 * Strictly excludes `conversation/conversation_examples.jsonl` (420 multi-turn examples)
 * and `conversation/clarification_rules.json` so they are validated by their own schemas
 * instead of triggering 420 false schema errors.
 */
function loadAuthoringCoreJsonlEntries(
  corpusDir: string,
  coreAuthoringRelPaths: string[]
): {
  entries: CorpusKnowledgeEntry[];
  readableFiles: number;
  issues: SchemaValidationIssue[];
} {
  const entries: CorpusKnowledgeEntry[] = [];
  const issues: SchemaValidationIssue[] = [];
  let readableFiles = 0;

  for (const relPath of coreAuthoringRelPaths) {
    const fullPath = path.join(corpusDir, relPath);
    if (!fs.existsSync(fullPath)) continue;
    const dirName = relPath.split('/')[0] ?? 'core';
    let rawText = '';
    try {
      rawText = fs.readFileSync(fullPath, 'utf8');
      readableFiles += 1;
    } catch (err) {
      issues.push({
        filePath: relPath,
        recordId: '(file-level)',
        schemaUsed: 'corpus_entry.schema.json',
        field: '(io)',
        actualType: 'io_error',
        expectedType: 'utf8_text',
        reason: err instanceof Error ? err.message : 'Lỗi đọc tệp.',
        resolution: 'Kiểm tra quyền đọc và tính toàn vẹn tệp.',
      });
      continue;
    }

    const lines = rawText.split(/\r?\n/).filter((l) => l.trim().length > 0);
    for (let lineIdx = 0; lineIdx < lines.length; lineIdx += 1) {
      try {
        const parsed = JSON.parse(lines[lineIdx]) as Record<string, unknown>;
        const { entry, issue } = mapRawToCorpusEntry(parsed, dirName, relPath);
        if (entry) entries.push(entry);
        else if (issue) issues.push(issue);
      } catch (err) {
        issues.push({
          filePath: relPath,
          recordId: `line_${lineIdx + 1}`,
          schemaUsed: 'corpus_entry.schema.json',
          field: '(jsonl)',
          actualType: 'invalid_json',
          expectedType: 'json_object',
          reason: err instanceof Error ? err.message : 'JSONL parse error',
          resolution: 'Kiểm tra cú pháp JSON tại dòng bị lỗi.',
        });
      }
    }
  }

  return { entries, readableFiles, issues };
}

/**
 * Validates and indexes `conversation/conversation_examples.jsonl` (420 multi-turn examples:
 * dev + holdout) with its OWN ConversationExample schema — preserving all records with
 * zero data loss and zero false corpus_entry schema errors.
 */
function loadConversationExamples(
  corpusDir: string,
  relPaths: string[]
): {
  examples: CorpusConversationExample[];
  readableFiles: number;
  issues: SchemaValidationIssue[];
} {
  const examples: CorpusConversationExample[] = [];
  const issues: SchemaValidationIssue[] = [];
  let readableFiles = 0;

  for (const relPath of relPaths) {
    const fullPath = path.join(corpusDir, relPath);
    if (!fs.existsSync(fullPath)) continue;
    let rawText = '';
    try {
      rawText = fs.readFileSync(fullPath, 'utf8');
      readableFiles += 1;
    } catch (err) {
      issues.push({
        filePath: relPath,
        recordId: '(file-level)',
        schemaUsed: 'conversation_example.schema',
        field: '(io)',
        actualType: 'io_error',
        expectedType: 'utf8_jsonl',
        reason: err instanceof Error ? err.message : 'Lỗi đọc tệp hội thoại mẫu.',
        resolution: 'Kiểm tra lại tệp conversation_examples.jsonl trong gói ZIP.',
      });
      continue;
    }

    const lines = rawText.split(/\r?\n/).filter((l) => l.trim().length > 0);
    for (let idx = 0; idx < lines.length; idx += 1) {
      try {
        const obj = JSON.parse(lines[idx]) as Record<string, unknown>;
        const id = String(
          obj.id ?? obj.conversationId ?? obj.conversation_id ?? obj.exampleId ?? `conv_${idx + 1}`
        ).trim();
        const turnsRaw = obj.turns ?? obj.messages ?? obj.dialogue ?? obj.exchanges ?? obj.conversation;
        const turns = Array.isArray(turnsRaw) ? turnsRaw : [];
        if (turns.length === 0) {
          issues.push({
            filePath: relPath,
            recordId: id,
            schemaUsed: 'conversation_example.schema',
            field: 'turns / messages',
            actualType: getActualType(turnsRaw),
            expectedType: 'non-empty array',
            reason: 'Bản ghi hội thoại mẫu thiếu mảng turns/messages.',
            resolution: 'Kiểm tra cấu trúc mảng lượt hội thoại của bản ghi.',
          });
          continue;
        }
        const splitStr = String(obj.split ?? obj.usage ?? obj.usagePolicy ?? obj.tag ?? '').toLowerCase();
        const isHoldout =
          Boolean(obj.isHoldout ?? obj.holdout ?? obj.evaluationOnly) ||
          splitStr.includes('holdout') ||
          splitStr.includes('evaluation_only') ||
          JSON.stringify(obj).toLowerCase().includes('evaluation_only_do_not_serve_verbatim');
        examples.push({
          id,
          topic: String(obj.topic ?? obj.domain ?? obj.archetype ?? 'general').toLowerCase(),
          turnCount: turns.length,
          isHoldout,
        });
      } catch (err) {
        issues.push({
          filePath: relPath,
          recordId: `line_${idx + 1}`,
          schemaUsed: 'conversation_example.schema',
          field: '(jsonl)',
          actualType: 'invalid_json',
          expectedType: 'json_object',
          reason: err instanceof Error ? err.message : 'JSONL parse error',
          resolution: 'Kiểm tra cú pháp JSON tại dòng bị lỗi.',
        });
      }
    }
  }

  return { examples, readableFiles, issues };
}

/**
 * Extracts structured Vietnamese Gen Z NLP lexicon terms from both flat string maps
 * AND V3.1 structured entries (`originalTerm`, `normalizedVariants`,
 * `possibleMeanings[].normalizedForm`, `slang`, `abbreviation`, `typo`, `canonical`).
 */
function extractNlpTermsIntoMap(raw: unknown, out: Record<string, string>): number {
  let added = 0;

  const put = (key: unknown, val: unknown) => {
    if (typeof key !== 'string' || typeof val !== 'string') return;
    const k = key.trim().toLowerCase();
    const v = val.trim();
    if (!k || !v || k.length > 80) return;
    if (!(k in out)) added += 1;
    out[k] = v;
  };

  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (!item || typeof item !== 'object') continue;
      const o = item as Record<string, unknown>;
      const canonical = firstNonEmptyString([
        o.normalizedForm,
        o.canonical,
        o.standardForm,
        o.standard,
        o.meaning,
        o.expansion,
        o.normalized,
        o.replacement,
        Array.isArray(o.possibleMeanings)
          ? (o.possibleMeanings as Array<Record<string, unknown>>)
              .map((m) => m?.normalizedForm ?? m?.meaning ?? m?.standardForm)
              .find((x) => typeof x === 'string' && x.trim().length > 0)
          : undefined,
      ]);
      const termKeys = [
        o.originalTerm,
        o.term,
        o.slang,
        o.abbreviation,
        o.typo,
        o.word,
        o.phrase,
        o.raw,
        o.token,
        ...toStringArray(o.normalizedVariants),
        ...toStringArray(o.variants),
        ...toStringArray(o.aliases),
        ...toStringArray(o.examples),
      ];
      if (canonical) {
        for (const tk of termKeys) {
          if (typeof tk === 'string') put(tk, canonical);
        }
      }
    }
    return added;
  }

  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    for (const [k, v] of Object.entries(obj)) {
      if (['version', 'schemaVersion', 'description', 'generatedAt', 'metadata', 'notes', 'name'].includes(k)) {
        continue;
      }
      if (typeof v === 'string') {
        put(k, v);
      } else if (Array.isArray(v)) {
        added += extractNlpTermsIntoMap(v, out);
      } else if (v && typeof v === 'object') {
        const sub = v as Record<string, unknown>;
        const canonical = firstNonEmptyString([
          sub.normalizedForm,
          sub.canonical,
          sub.meaning,
          sub.standard,
        ]);
        if (canonical && (sub.originalTerm || sub.variants || sub.normalizedVariants)) {
          added += extractNlpTermsIntoMap([sub], out);
        } else {
          added += extractNlpTermsIntoMap(sub, out);
        }
      }
    }
  }

  return added;
}

/**
 * Real Manifest-Verified ARCANA Knowledge Corpus 10K Manager.
 * - Discovers files from the authoritative manifest (no hardcoded guesswork).
 * - Preserves all 10,000 core entries + 420 conversation examples + 960 Signature Insights
 *   + 64 WOW Patterns + all Neon Psychological Resonance, Emotional Vocabulary, Symbolic
 *   Reflection, Reasoning, Narrative, Relationship, Knowledge Graph, and Gen Z NLP assets.
 * - NEVER fabricates corpus data and NEVER disables schema validation.
 */
export class ArcanaCorpusManager {
  private readonly workspaceRoot: string;
  private readonly corpusDir: string;
  private readonly customCorpusDir?: string;
  private readonly attachmentsDir: string;
  private store: LoadedCorpusStore;

  constructor(workspaceRoot = process.cwd(), customCorpusDir?: string) {
    this.workspaceRoot = path.resolve(workspaceRoot);
    this.customCorpusDir = customCorpusDir;
    this.corpusDir = this.resolveEffectiveCorpusDir(customCorpusDir);
    this.attachmentsDir = path.join(this.workspaceRoot, 'public', 'assets', 'aistudio');
    this.store = this.loadAndVerify();
  }

  private resolveEffectiveCorpusDir(customCorpusDir?: string): string {
    if (customCorpusDir) return path.resolve(customCorpusDir);
    if (process.env.ARCANA_CORPUS_DIR) return path.resolve(process.env.ARCANA_CORPUS_DIR);
    const sourceV31 = path.join(this.workspaceRoot, 'knowledge', 'source-v3.1');
    if (fs.existsSync(path.join(sourceV31, 'manifest.json'))) {
      return sourceV31;
    }
    return path.join(this.workspaceRoot, 'data', 'corpus');
  }

  private tryLoadCompiledRuntimeBundle(): LoadedCorpusStore | null {
    // Only fall back to compiled production bundle when no explicit customCorpusDir was requested
    if (this.customCorpusDir || process.env.ARCANA_CORPUS_DIR) return null;
    const manifestPath = path.join(
      this.workspaceRoot,
      'knowledge',
      'manifests',
      'corpus-v5-manifest.json'
    );
    const bundlePath = path.join(
      this.workspaceRoot,
      'knowledge',
      'runtime',
      'corpus-v5-runtime.json.gz'
    );
    if (!fs.existsSync(manifestPath) || !fs.existsSync(bundlePath)) return null;
    try {
      const manifestRaw = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
        runtimeBundleSha256?: string;
        schemaVersion?: string;
      };
      const gzBuffer = fs.readFileSync(bundlePath);
      const actualSha = crypto.createHash('sha256').update(gzBuffer).digest('hex');
      if (manifestRaw.runtimeBundleSha256 && actualSha !== manifestRaw.runtimeBundleSha256) {
        return null;
      }
      const parsed = JSON.parse(zlib.gunzipSync(gzBuffer).toString('utf8')) as Omit<
        LoadedCorpusStore,
        'symbolicConnections'
      > & {
        symbolicConnections: Array<[string, CorpusSymbolicConnection]>;
      };
      return {
        ...parsed,
        symbolicConnections: new Map(parsed.symbolicConnections ?? []),
      };
    } catch {
      return null;
    }
  }

  private mergeDerivedV5IfPresent(store: LoadedCorpusStore): LoadedCorpusStore {
    // Do not merge external derived files into explicit isolated test fixtures unless the corpus is full 10K
    if (store.report.status !== 'CORPUS_READY' || store.entries.length < 10000) {
      return store;
    }
    const derivedPath = path.join(
      this.workspaceRoot,
      'knowledge',
      'derived-v5',
      'derived_knowledge_v5.json'
    );
    if (!fs.existsSync(derivedPath)) return store;
    try {
      const raw = JSON.parse(fs.readFileSync(derivedPath, 'utf8')) as {
        version?: string;
        records?: Array<{
          id: string;
          sourceType: string;
          category: string;
          cardIds: string[];
          orientation: CardOrientation | 'mixed';
          spreadCompatibility: string[];
          intent: string;
          relationshipState?: string;
          coreProposition: string;
          requiredFacts: string[];
          excludedContexts: string[];
          counterEvidence: string[];
          epistemicLimitations: string;
          recommendedExpression: string;
          provenance: Record<string, unknown>;
        }>;
      };
      if (!Array.isArray(raw.records) || raw.records.length === 0) return store;
      const existingIds = new Set(store.entries.map((e) => e.id));
      const added: CorpusKnowledgeEntry[] = [];
      for (const rec of raw.records) {
        if (!rec.id || existingIds.has(rec.id)) continue;
        existingIds.add(rec.id);
        added.push({
          id: rec.id,
          cardIds: rec.cardIds.map(normalizeCardIdToHyphen),
          originalCardIds: rec.cardIds,
          orientation: rec.orientation === 'mixed' ? 'any' : rec.orientation,
          topic: rec.category,
          layer: 'derived_v5',
          content: `${rec.coreProposition} ${rec.recommendedExpression}`.trim(),
          requiredFacts: rec.requiredFacts ?? [],
          excludedContexts: rec.excludedContexts ?? [],
          counterEvidence: rec.counterEvidence ?? [],
          keywords: [
            rec.category,
            rec.intent,
            ...(rec.relationshipState ? [rec.relationshipState] : []),
            ...(rec.requiredFacts ?? []),
          ],
          metadata: {
            sourceType: rec.sourceType,
            spreadCompatibility: rec.spreadCompatibility,
            intent: rec.intent,
            relationshipState: rec.relationshipState,
            epistemicLimitations: rec.epistemicLimitations,
            recommendedExpression: rec.recommendedExpression,
            provenance: rec.provenance,
            derivedLayerVersion: raw.version ?? '5.0.0',
          },
        });
      }
      if (added.length === 0) return store;
      return {
        ...store,
        entries: [...store.entries, ...added],
        report: {
          ...store.report,
          honestNoticeVi: `${store.report.honestNoticeVi} + ${added.length} bản ghi tri thức dẫn xuất V5 (nguồn gốc 10.000 bản ghi giữ nguyên vẹn).`,
        },
      };
    } catch {
      return store;
    }
  }

  getStore(): LoadedCorpusStore {
    return this.store;
  }

  getReport(): CorpusImportReport {
    return this.store.report;
  }

  reload(): LoadedCorpusStore {
    this.store = this.loadAndVerify();
    return this.store;
  }

  importFromZipBuffer(zipBuffer: Buffer): {
    extractedFiles: number;
    totalBytes: number;
    report: CorpusImportReport;
  } {
    const extraction = extractZipBufferSafely(zipBuffer, this.corpusDir);
    this.store = this.loadAndVerify();
    return {
      extractedFiles: extraction.extractedFiles,
      totalBytes: extraction.totalBytes,
      report: this.store.report,
    };
  }

  private loadAndVerify(): LoadedCorpusStore {
    const manifest = resolveAuthoritativeManifest(this.workspaceRoot, this.corpusDir);
    const loadedAt = new Date().toISOString();

    if (!manifest) {
      const compiledBundle = this.tryLoadCompiledRuntimeBundle();
      if (compiledBundle) {
        return compiledBundle;
      }
      const emptyReport: CorpusImportReport = {
        manifestName: 'ARCANA-KNOWLEDGE-CORPUS-10K-V3.1-RC2-HOTFIX',
        manifestVersion: 'unknown',
        status: 'CORPUS_NOT_AVAILABLE',
        corpusDir: this.corpusDir,
        totalManifestFiles: 0,
        verifiedManifestFiles: 0,
        checksumMismatchFiles: 0,
        missingManifestFilesCount: 0,
        expectedCoreEntries: 10000,
        loadedCoreEntries: 0,
        duplicateIdsCount: 0,
        schemaErrorsCount: 0,
        schemaDiagnostics: [],
        modules: [],
        missingDirectories: ['manifest.json'],
        verifiedFilesSample: [],
        missingFilesSample: [],
        loadedAt,
        honestNoticeVi:
          'CORPUS_NOT_AVAILABLE: Không tìm thấy manifest.json hoặc bộ dữ liệu Corpus 10K trên server.',
      };
      return {
        report: emptyReport,
        entries: [],
        signatureInsights: [],
        wowPatterns: [],
        psychologyRules: [],
        emotionalGranularity: [],
        psychologicalMechanisms: [],
        emotionalExpressions: [],
        symbolicConnections: new Map(),
        contextualReasoningRules: [],
        narrativeStrategies: [],
        relationshipStates: [],
        conversationExamples: [],
        knowledgeGraphEdges: [],
        genZNlpLexicon: {},
      };
    }

    const manifestPaths = manifest.files.map((f) => f.path);
    const diskFiles = walkCorpusRelativeFiles(this.corpusDir);
    const allSchemaIssues: SchemaValidationIssue[] = [];

    // 1. Verify all 240 manifest files & SHA-256 checksums
    let verifiedManifestFiles = 0;
    let checksumMismatchFiles = 0;
    const missingFiles: string[] = [];
    const verifiedFiles: string[] = [];
    const missingDirSet = new Set<string>();

    for (const spec of manifest.files) {
      const located = findManifestFileOnDisk(spec, this.corpusDir, this.attachmentsDir);
      if (!located) {
        missingFiles.push(spec.path);
        const topDir = spec.path.includes('/') ? spec.path.split('/')[0] : '(root)';
        missingDirSet.add(topDir);
        continue;
      }
      const actualSha = computeFileSha256(located);
      if (actualSha === spec.sha256) {
        verifiedManifestFiles += 1;
        verifiedFiles.push(spec.path);
      } else {
        checksumMismatchFiles += 1;
      }
    }

    // 2. Load Core 10,000 Tarot Knowledge Entries (prefer runtime_dataset/shards/*.json,
    //    fallback to authoring *.jsonl STRICTLY excluding conversation_examples.jsonl & clarification_rules.json)
    const runtimeShardFiles = discoverFiles(
      this.corpusDir,
      manifestPaths,
      diskFiles,
      (p) => p.startsWith('runtime_dataset/shards/') && p.endsWith('.json')
    );
    const stringTablesFile = discoverFiles(
      this.corpusDir,
      manifestPaths,
      diskFiles,
      (p) => p === 'runtime_dataset/string_tables.json'
    ).existingPaths[0];

    const authoringCoreFiles = discoverFiles(
      this.corpusDir,
      manifestPaths,
      diskFiles,
      (p) => {
        if (!p.endsWith('.jsonl')) return false;
        const top = p.split('/')[0];
        if (CORE_AUTHORING_DIRS.has(top)) return true;
        // Include ONLY follow_up_responses.jsonl from conversation/ as core entries;
        // conversation_examples.jsonl is validated separately by ConversationExample schema.
        return p === 'conversation/follow_up_responses.jsonl';
      }
    );

    const runtimeLoaded = loadRuntimeShards(
      this.corpusDir,
      runtimeShardFiles.existingPaths,
      stringTablesFile
    );
    const useRuntimeShards = runtimeLoaded.entries.length > 0;
    const rawCore = useRuntimeShards
      ? runtimeLoaded
      : loadAuthoringCoreJsonlEntries(this.corpusDir, authoringCoreFiles.existingPaths);

    allSchemaIssues.push(...rawCore.issues);

    const seenIds = new Set<string>();
    const dedupedEntries: CorpusKnowledgeEntry[] = [];
    let duplicateIdsCount = 0;

    for (const entry of rawCore.entries) {
      if (seenIds.has(entry.id)) {
        duplicateIdsCount += 1;
        continue;
      }
      seenIds.add(entry.id);
      dedupedEntries.push(entry);
    }

    // 2b. Validate Conversation Library (420 multi-turn examples) + Clarification Rules separately
    const convExampleFiles = discoverFiles(
      this.corpusDir,
      manifestPaths,
      diskFiles,
      (p) => p === 'conversation/conversation_examples.jsonl'
    );
    const convLoaded = loadConversationExamples(this.corpusDir, convExampleFiles.existingPaths);
    allSchemaIssues.push(...convLoaded.issues);

    const clarificationFiles = discoverFiles(
      this.corpusDir,
      manifestPaths,
      diskFiles,
      (p) => p === 'conversation/clarification_rules.json'
    );
    let clarificationRulesCount = 0;
    for (const rel of clarificationFiles.existingPaths) {
      const res = loadJsonWithStatus(path.join(this.corpusDir, rel));
      if (res.readable && res.data) {
        clarificationRulesCount += extractStructuredRecords(res.data, ['rules', 'clarificationRules', 'items']).length;
      }
    }

    // 3. Load Signature Insights (expected 960) — check psychological_resonance/signature_insights.json
    //    AND fallback to signature_insights/signature_insights.jsonl dynamically
    const sigFiles = discoverFiles(
      this.corpusDir,
      manifestPaths,
      diskFiles,
      (p) => p === 'psychological_resonance/signature_insights.json'
    );
    let sigReadableFiles = 0;
    const sigIssues: SchemaValidationIssue[] = [];
    const signatureInsights: CorpusSignatureInsight[] = [];

    for (const rel of sigFiles.existingPaths) {
      const res = loadJsonWithStatus(path.join(this.corpusDir, rel));
      if (!res.readable || !res.data) {
        sigIssues.push({
          filePath: rel,
          recordId: '(file-level)',
          schemaUsed: 'signature_insight.schema.json',
          field: '(json)',
          actualType: 'invalid_json',
          expectedType: 'object | array',
          reason: res.error ?? 'Không thể đọc tệp signature_insights.json.',
          resolution: 'Kiểm tra tính toàn vẹn tệp trong gói ZIP.',
        });
        continue;
      }
      sigReadableFiles += 1;
      const rawItems = extractStructuredRecords(res.data, [
        'signature_insights',
        'signatureInsights',
        'insights',
        'entries',
        'items',
        'records',
      ]);
      for (let idx = 0; idx < rawItems.length; idx += 1) {
        const item = rawItems[idx];
        const { normalized } = extractEntryCardIds({
          ...item,
          cardIds: item.cardIds ?? item.relatedCards ?? item.linkedCards,
        });
        const text = firstNonEmptyString([
          item.text,
          item.insight,
          item.insightText,
          item.content,
          item.statement,
          item.coreLine,
        ]);
        const id = String(item.id ?? item.insightId ?? `sig_${idx + 1}`).trim();
        if (!text) {
          sigIssues.push({
            filePath: rel,
            recordId: id,
            schemaUsed: 'signature_insight.schema.json',
            field: 'text / insight',
            actualType: getActualType(item.text ?? item.insight),
            expectedType: 'non-empty string',
            reason: 'Bản ghi Signature Insight thiếu nội dung văn bản.',
            resolution: 'Kiểm tra khóa văn bản trong psychological_resonance/signature_insights.json.',
          });
          continue;
        }
        signatureInsights.push({
          id,
          cardIds: normalized,
          orientation: normalizeOrientation(item.orientation ?? item.relatedOrientations),
          topic: String(item.topic ?? item.category ?? 'general').toLowerCase(),
          text,
          requiredFacts: Array.from(
            new Set([
              ...toStringArray(item.requiredFacts),
              ...toStringArray(item.required_facts),
              ...toStringArray(item.requiredContext),
              ...toStringArray(item.factRequirements),
              ...toStringArray(item.context_requirements),
            ])
          ),
          excludedContexts: Array.from(
            new Set([
              ...toStringArray(item.excludedContexts),
              ...toStringArray(item.excluded_contexts),
              ...toStringArray(item.excludedContext),
              ...toStringArray(item.doNotUseWhen),
            ])
          ),
          counterEvidence: Array.from(
            new Set([...toStringArray(item.counterEvidence), ...toStringArray(item.counter_evidence)])
          ),
          emotionalTone: typeof item.tone === 'string' ? item.tone : undefined,
        });
      }
    }
    allSchemaIssues.push(...sigIssues);

    // 4. Load WOW Insight Patterns (expected 64) — structure-aware across ALL possible wrappers/categories
    const wowFiles = discoverFiles(
      this.corpusDir,
      manifestPaths,
      diskFiles,
      (p) => p.endsWith('wow_insight_patterns.json')
    );
    let wowReadableFiles = 0;
    const wowIssues: SchemaValidationIssue[] = [];
    const wowPatterns: CorpusWowPattern[] = [];

    for (const rel of wowFiles.existingPaths) {
      const res = loadJsonWithStatus(path.join(this.corpusDir, rel));
      if (!res.readable || !res.data) {
        wowIssues.push({
          filePath: rel,
          recordId: '(file-level)',
          schemaUsed: 'psychological_resonance.schema.json#wowPattern',
          field: '(json)',
          actualType: 'invalid_json',
          expectedType: 'object | array',
          reason: res.error ?? 'Không thể đọc tệp wow_insight_patterns.json.',
          resolution: 'Kiểm tra tính toàn vẹn tệp trong gói ZIP.',
        });
        continue;
      }
      wowReadableFiles += 1;
      const rawItems = extractStructuredRecords(res.data, [
        'wow_insight_patterns',
        'wowPatterns',
        'wowInsights',
        'patterns',
        'categories',
        'groups',
        'entries',
        'items',
        'data',
      ]);

      for (let idx = 0; idx < rawItems.length; idx += 1) {
        const item = rawItems[idx];
        const id = String(item.id ?? item.patternId ?? item.wowId ?? `WOW-${String(idx + 1).padStart(3, '0')}`).trim();
        const { normalized } = extractEntryCardIds({
          ...item,
          cardIds: item.cardIds ?? item.linkedCards ?? item.relatedCards ?? item.triggerCards,
        });

        const templates = [
          ...toStringArray(item.naturalExpressionTemplate),
          ...toStringArray(item.naturalExpressionTemplates),
          ...toStringArray(item.expressionTemplates),
          ...toStringArray(item.expressionTemplate),
          ...toStringArray(item.templates),
        ];

        const patternText = firstNonEmptyString([
          item.naturalExpressionTemplate,
          item.coreProposition,
          item.coreInsight,
          item.insightStatement,
          item.insight,
          item.naturalExpressionTemplates,
          item.expressionTemplate,
          item.titleVi,
          item.pattern,
          item.template,
          item.text,
          item.content,
          item.descriptionVi,
          item.description,
        ]);

        if (!patternText) {
          wowIssues.push({
            filePath: rel,
            recordId: id,
            schemaUsed: 'psychological_resonance.schema.json#wowPattern',
            field: 'coreProposition / naturalExpressionTemplate',
            actualType: getActualType(item.coreProposition ?? item.naturalExpressionTemplate),
            expectedType: 'non-empty string | string[]',
            reason: 'WOW pattern thiếu nội dung coreProposition hoặc naturalExpressionTemplate.',
            resolution: 'Bổ sung khóa trích xuất tương ứng trong compatibility adapter.',
          });
          continue;
        }

        const combinedTextForAudit = normalizeVietnameseText([patternText, ...templates].join(' '));
        const detailTokens: string[] = [];
        for (const token of CONCRETE_WOW_DETAIL_TOKENS) {
          if (combinedTextForAudit.includes(token)) detailTokens.push(token);
        }

        const requiredFacts = Array.from(
          new Set([
            ...toStringArray(item.requiredFacts),
            ...toStringArray(item.required_facts),
            ...toStringArray(item.requiredContext),
            ...toStringArray(item.requiredFactTypes),
            ...toStringArray(item.factRequirements),
            ...toStringArray(item.triggerFacts),
            ...toStringArray(item.requiredSignals),
          ])
        );

        const excludedContexts = Array.from(
          new Set([
            ...toStringArray(item.excludedContexts),
            ...toStringArray(item.excluded_contexts),
            ...toStringArray(item.excludedContext),
            ...toStringArray(item.doNotUseWhen),
            ...toStringArray(item.exclusions),
          ])
        );

        const counterEvidence = Array.from(
          new Set([
            ...toStringArray(item.counterEvidence),
            ...toStringArray(item.counter_evidence),
            ...toStringArray(item.disqualifyingSignals),
            ...toStringArray(item.falsifiers),
          ])
        );

        const minFactsRaw = Number(item.minFacts ?? item.minRequiredFacts ?? item.minConfirmedFacts);
        const minFacts =
          Number.isFinite(minFactsRaw) && minFactsRaw > 0
            ? minFactsRaw
            : requiredFacts.length;

        wowPatterns.push({
          id,
          category: String(item.category ?? item.insightCategory ?? item.parentGroupName ?? 'general'),
          titleVi: typeof item.titleVi === 'string' ? item.titleVi : typeof item.title === 'string' ? item.title : undefined,
          cardIds: normalized,
          topic: normalizeCorpusTopic(item.topic ?? item.domain ?? 'general'),
          patternText,
          expressionTemplates: templates.length > 0 ? templates : [patternText],
          requiredFacts,
          minFacts,
          excludedContexts,
          counterEvidence,
          targetEntity:
            typeof item.targetEntity === 'string'
              ? item.targetEntity
              : typeof item.target_entity === 'string'
                ? item.target_entity
                : undefined,
          detailTokens,
        });
      }
    }
    allSchemaIssues.push(...wowIssues);

    // 5. Load Psychology Rules (`psychology/psychological_insight_rules.json` + `psychology/emotional_granularity.json`)
    const psychFiles = discoverFiles(
      this.corpusDir,
      manifestPaths,
      diskFiles,
      (p) => p.startsWith('psychology/') && p.endsWith('.json')
    );
    let psychCoreReadableFiles = 0;
    let granularityReadableFiles = 0;
    let psychCoreSourceCount = 0;
    let granularitySourceCount = 0;
    let granularityAdaptedCount = 0;
    let granularitySourceFile = 'psychology/emotional_granularity.json';
    const psychCoreIssues: SchemaValidationIssue[] = [];
    const granularityIssues: SchemaValidationIssue[] = [];
    const psychologyRules: CorpusPsychologyRule[] = [];
    const emotionalGranularity: EmotionalGranularityRuntimeRecord[] = [];

    for (const rel of psychFiles.existingPaths) {
      const isGranularity = rel.includes('emotional_granularity');
      if (isGranularity) granularitySourceFile = rel;
      const res = loadJsonWithStatus(path.join(this.corpusDir, rel));
      if (!res.readable || !res.data) {
        const fileIssue: SchemaValidationIssue = {
          filePath: rel,
          recordId: '(file-level)',
          schemaUsed: isGranularity ? 'emotional_granularity.schema' : 'psychology_insight_rule.schema',
          field: '(json)',
          actualType: 'invalid_json',
          expectedType: 'object | array',
          reason: res.error ?? 'Không thể đọc tệp tâm lý.',
          resolution: 'Kiểm tra tính toàn vẹn tệp trong gói ZIP.',
        };
        if (isGranularity) granularityIssues.push(fileIssue);
        else psychCoreIssues.push(fileIssue);
        continue;
      }

      if (isGranularity) {
        granularityReadableFiles += 1;
        const rawItems = extractStructuredRecords(res.data, [
          'families',
          'pairs',
          'emotions',
          'nuances',
          'distinctions',
          'levels',
          'granularity',
          'items',
          'entries',
        ]);
        granularitySourceCount += rawItems.length;

        for (let idx = 0; idx < rawItems.length; idx += 1) {
          const adaptedRes = adaptEmotionalGranularityRecord(rawItems[idx], rel, idx);
          if (adaptedRes.issue) {
            granularityIssues.push(adaptedRes.issue);
            continue;
          }
          if (!adaptedRes.record) continue;
          if (adaptedRes.adapted) granularityAdaptedCount += 1;
          const gran = adaptedRes.record;
          emotionalGranularity.push(gran);
          // Also index in psychologyRules with explicit sourceModule + provenance for full auditability
          psychologyRules.push({
            id: gran.id,
            principle: gran.principle,
            topic: 'general',
            tensionCategory: gran.id,
            guidanceVi: gran.guidanceVi,
            triggers: [...gran.triggers],
            counterEvidence: [...gran.counterEvidence],
            sourceModule: 'emotional_granularity',
            nuances: [...gran.nuances],
            mirroringCue: gran.mirroringCue,
            sourceFile: gran.sourceFile,
            sourceFieldMap: { ...gran.sourceFieldMap },
            adapted: gran.adapted,
          });
        }
        continue;
      }

      psychCoreReadableFiles += 1;
      const rawItems = extractStructuredRecords(res.data, [
        'psychological_insight_rules',
        'psychologicalInsightRules',
        'insightRules',
        'rules',
        'tensions',
        'items',
        'entries',
      ]);
      psychCoreSourceCount += rawItems.length;

      for (let idx = 0; idx < rawItems.length; idx += 1) {
        const item = rawItems[idx];
        const id = String(
          item.id ?? item.ruleId ?? item._mapKey ?? `psy_${idx + 1}`
        ).trim();
        const guidanceVi = firstNonEmptyString([
          item.primaryInterpretation,
          item.applicableSituation,
          item.naturalExpressionGuide,
          item.cognitiveReframe,
          item.reframing,
          item.reframe,
          item.guidanceVi,
          item.guidance,
          item.difference,
          item.distinctionVi,
          item.nuanceDescription,
          item.emotionalShift,
          item.descriptionVi,
          item.description,
          item.interpretation,
          item.rule,
          item.nuance,
          item.distinction,
          item.text,
          item.expressions,
        ]);
        if (!guidanceVi) {
          psychCoreIssues.push({
            filePath: rel,
            recordId: id,
            schemaUsed: 'psychology_insight_rule.schema',
            field: 'primaryInterpretation / guidance',
            actualType: getActualType(item.primaryInterpretation ?? item.guidance),
            expectedType: 'non-empty string',
            reason: 'Quy tắc tâm lý thiếu nội dung diễn giải hoặc hướng dẫn.',
            resolution: 'Kiểm tra trường nội dung của bản ghi trong psychological_insight_rules.json.',
          });
          continue;
        }
        const cognitiveReframeVi = firstNonEmptyString([
          item.cognitiveReframe,
          item.reframing,
          item.reframe,
          item.alternativeReframe,
          item.healthyShift,
          item.balancedPerspective,
        ]);
        const naturalExpressionGuide = firstNonEmptyString([
          item.naturalExpressionGuide,
          item.expressionGuide,
          item.readerGuidance,
        ]);
        const tensionCategory = String(
          item.tensionCategory ?? item.tension ?? item.category ?? item.emotion ?? item.topic ?? 'general'
        );
        psychologyRules.push({
          id,
          principle: String(
            item.titleVi ?? item.title ?? item.principle ?? item.name ?? item.label ?? tensionCategory
          ),
          topic: normalizeCorpusTopic(item.topic ?? item.domain ?? 'general'),
          tensionCategory,
          guidanceVi,
          cognitiveReframeVi: cognitiveReframeVi || undefined,
          naturalExpressionGuide: naturalExpressionGuide || undefined,
          triggers: Array.from(
            new Set([
              ...toStringArray(item.supportingSignals),
              ...toStringArray(item.requiredFacts),
              ...toStringArray(item.requiredContext),
              ...toStringArray(item.triggers),
              ...toStringArray(item.keywords),
              ...toStringArray(item.signals),
            ])
          ),
          counterEvidence: Array.from(
            new Set([
              ...toStringArray(item.counterEvidence),
              ...toStringArray(item.excludedContext),
              ...toStringArray(item.doNotUseWhen),
            ])
          ),
          sourceModule: 'psychological_insight_rules',
          sourceFile: rel,
          adapted: false,
        });
      }
    }
    const psychIssues: SchemaValidationIssue[] = [...psychCoreIssues, ...granularityIssues];
    allSchemaIssues.push(...psychIssues);

    // 6. Load Psychological Resonance Core Mechanisms & Guardrails
    //    (human_needs.json, resonance_rules.json, grounding_rules.json, memory_context_rules.json, shareable_content.json)
    const resonanceFiles = discoverFiles(
      this.corpusDir,
      manifestPaths,
      diskFiles,
      (p) =>
        p.startsWith('psychological_resonance/') &&
        p.endsWith('.json') &&
        !p.endsWith('signature_insights.json') &&
        !p.endsWith('wow_insight_patterns.json') &&
        !p.endsWith('emotional_vocabulary.json') &&
        !p.endsWith('symbolic_connections.json') &&
        !p.endsWith('narrative_strategies.json') &&
        !p.endsWith('human_evaluation_protocol.json')
    );
    let resonanceReadableFiles = 0;
    const psychologicalMechanisms: CorpusPsychologicalMechanism[] = [];

    for (const rel of resonanceFiles.existingPaths) {
      const res = loadJsonWithStatus(path.join(this.corpusDir, rel));
      if (!res.readable || !res.data) continue;
      resonanceReadableFiles += 1;

      // Special handling for grounding_rules.json pillars / prohibited tactics / reassurance protocol
      if (rel.includes('grounding_rules') && res.data && typeof res.data === 'object' && !Array.isArray(res.data)) {
        const gObj = res.data as Record<string, unknown>;
        const pillars = toStringArray(gObj.healthyAttractionPillars);
        pillars.forEach((p, idx) => {
          psychologicalMechanisms.push({
            id: `grounding_pillar_${idx + 1}`,
            name: `Nguyên tắc thu hút lành mạnh #${idx + 1}`,
            kind: 'grounding_rule',
            descriptionVi: p,
            guidanceVi: p,
            triggers: ['grounding', 'ethics', 'healthy_attraction'],
            sourceFile: rel,
          });
        });
        const prohibited = toStringArray(gObj.prohibitedGrowthTactics);
        prohibited.forEach((p, idx) => {
          psychologicalMechanisms.push({
            id: `grounding_prohibited_${idx + 1}`,
            name: `Cấm khai thác bất an #${idx + 1}`,
            kind: 'falsification_guardrail',
            descriptionVi: p,
            guidanceVi: `Tuyệt đối tránh: ${p}`,
            triggers: ['anti_manipulation', 'ethics'],
            sourceFile: rel,
          });
        });
        if (gObj.reassuranceLoopProtocol && typeof gObj.reassuranceLoopProtocol === 'object') {
          const proto = gObj.reassuranceLoopProtocol as Record<string, unknown>;
          const ruleText = firstNonEmptyString([
            proto.distinctionRule,
            proto.whenReassuranceLoopDetected,
          ]);
          if (ruleText) {
            psychologicalMechanisms.push({
              id: 'grounding_reassurance_loop',
              name: 'Giao thức nhận diện vòng lặp tìm trấn an',
              kind: 'grounding_rule',
              descriptionVi: ruleText,
              guidanceVi:
                firstNonEmptyString([proto.whenReassuranceLoopDetected, ruleText]) || ruleText,
              triggers: toStringArray(proto.detectionSignals),
              sourceFile: rel,
            });
          }
        }
      }

      const rawItems = extractStructuredRecords(res.data, [
        'mechanisms',
        'humanNeeds',
        'human_needs',
        'constructiveMechanisms',
        'falsificationDetectors',
        'rules',
        'resonanceRules',
        'groundingRules',
        'memoryRules',
        'continuityPatterns',
        'formats',
        'templates',
        'items',
      ]);
      for (let idx = 0; idx < rawItems.length; idx += 1) {
        const item = rawItems[idx];
        const desc = firstNonEmptyString([
          item.descriptionVi,
          item.description,
          item.psychologicalBasis,
          item.roleInTarotExperience,
          item.thesisShift,
          item.integrationStyle,
          item.mechanism,
          item.principle,
          item.rule,
          item.guidanceVi,
          item.guidance,
          item.template,
          item.text,
          item.labelVi,
          item.titleVi,
          item.nameVi,
          item.name,
        ]);
        if (!desc) continue;
        const kind: CorpusPsychologicalMechanism['kind'] = rel.includes('grounding')
          ? 'grounding_rule'
          : rel.includes('memory')
            ? 'memory_rule'
            : rel.includes('resonance_rules')
              ? 'resonance_rule'
              : String(item.type ?? item.category ?? item._containerKey ?? '')
                    .toLowerCase()
                    .match(/falsif|guardrail|qa_/) ||
                  String(item.name ?? item.nameEn ?? item.id ?? '')
                    .toLowerCase()
                    .match(/barnum|forer|bias/)
                ? 'falsification_guardrail'
                : 'constructive';
        psychologicalMechanisms.push({
          id: String(item.id ?? item.ruleId ?? `${path.basename(rel, '.json')}_${idx + 1}`),
          name: String(
            item.nameVi ??
              item.labelVi ??
              item.titleVi ??
              item.scenario ??
              item.name ??
              item.title ??
              item.id ??
              'Resonance Mechanism'
          ),
          kind,
          descriptionVi: desc,
          guidanceVi:
            firstNonEmptyString([
              item.ethicalDesignApplication,
              item.conclusionDirection,
              item.integrationStyle,
              item.thesisShift,
              item.applicationGuide,
              item.howToApply,
              item.readerGuidance,
              item.guidanceVi,
              item.guidance,
              item.guardrail,
              desc,
            ]) || desc,
          triggers: Array.from(
            new Set([
              ...toStringArray(item.triggers),
              ...toStringArray(item.trigger ? [item.trigger] : []),
              ...toStringArray(item.emergenceConditions),
              ...toStringArray(item.signals),
              ...toStringArray(item.keywords),
              ...toStringArray(item.requiredFacts),
            ])
          ),
          sourceFile: rel,
        });
      }
    }

    // 7. Load Emotional Expression Library (`psychological_resonance/emotional_vocabulary.json` — 526 expressions + 8 nuance pairs)
    const emotionFiles = discoverFiles(
      this.corpusDir,
      manifestPaths,
      diskFiles,
      (p) => p.endsWith('emotional_vocabulary.json')
    );
    let emotionReadableFiles = 0;
    const emotionalExpressions: CorpusEmotionalExpression[] = [];
    let totalEmotionalExpressionLines = 0;

    for (const rel of emotionFiles.existingPaths) {
      const res = loadJsonWithStatus(path.join(this.corpusDir, rel));
      if (!res.readable || !res.data) continue;
      emotionReadableFiles += 1;

      const rawObj =
        res.data && typeof res.data === 'object' && !Array.isArray(res.data)
          ? (res.data as Record<string, unknown>)
          : null;
      const explicitLists: Array<Record<string, unknown>> = [];
      if (rawObj) {
        if (Array.isArray(rawObj.expressions)) {
          for (const e of rawObj.expressions) {
            if (e && typeof e === 'object') explicitLists.push(e as Record<string, unknown>);
          }
        }
        if (Array.isArray(rawObj.nuancePairs)) {
          for (const p of rawObj.nuancePairs) {
            if (p && typeof p === 'object') explicitLists.push(p as Record<string, unknown>);
          }
        }
      }
      const rawItems =
        explicitLists.length > 0
          ? explicitLists
          : extractStructuredRecords(res.data, [
              'expressions',
              'nuancePairs',
              'vocabulary',
              'emotions',
              'emotionGroups',
              'pairs',
              'categories',
              'entries',
              'items',
            ]);
      for (let idx = 0; idx < rawItems.length; idx += 1) {
        const item = rawItems[idx];
        const exprs = Array.from(
          new Set([
            ...toStringArray(item.expressions),
            ...toStringArray(item.naturalExpressions),
            ...toStringArray(item.phrases),
            ...toStringArray(item.examples),
            ...toStringArray(item.vietnameseExpressions),
            ...(typeof item.vietnameseExpression === 'string' ? [item.vietnameseExpression] : []),
            ...(typeof item.keyDistinctionVi === 'string' ? [item.keyDistinctionVi] : []),
            ...(typeof item.expression === 'string' ? [item.expression] : []),
            ...(typeof item.text === 'string' ? [item.text] : []),
          ])
        );
        if (exprs.length === 0) continue;
        totalEmotionalExpressionLines += exprs.length;
        const pairLabel =
          typeof item.stateA === 'string' && typeof item.stateB === 'string'
            ? `${item.stateA} ↔ ${item.stateB}`
            : typeof item.nuancePair === 'string'
              ? item.nuancePair
              : typeof item.contrastWith === 'string'
                ? item.contrastWith
                : undefined;
        emotionalExpressions.push({
          id: String(item.id ?? item.pairId ?? item._mapKey ?? `emo_${idx + 1}`),
          emotion: String(
            item.emotion ??
              item.emotionVi ??
              item.emotionGroup ??
              item.nuanceTag ??
              item.stateA ??
              item.name ??
              item.category ??
              item.label ??
              item._mapKey ??
              'general'
          ),
          nuancePair: pairLabel,
          expressions: exprs,
          avoidCliches: toStringArray(item.avoidCliches ?? item.clichesToAvoid ?? item.bannedPhrases),
        });
      }
    }

    // 8. Load Symbolic Reflection Library (`psychological_resonance/symbolic_connections.json` — 78 cards)
    const symbolicFiles = discoverFiles(
      this.corpusDir,
      manifestPaths,
      diskFiles,
      (p) => p.endsWith('symbolic_connections.json')
    );
    let symbolicReadableFiles = 0;
    const symbolicConnections = new Map<string, CorpusSymbolicConnection>();

    for (const rel of symbolicFiles.existingPaths) {
      const res = loadJsonWithStatus(path.join(this.corpusDir, rel));
      if (!res.readable || !res.data) continue;
      symbolicReadableFiles += 1;
      const rawItems = extractStructuredRecords(res.data, [
        'cards',
        'symbolicConnections',
        'symbolic_connections',
        'connections',
        'entries',
        'items',
      ]);
      for (const item of rawItems) {
        const rawCard = String(item.cardId ?? item.card_id ?? item._mapKey ?? item.id ?? '').trim();
        if (!rawCard) continue;
        const normCard = normalizeCardIdToHyphen(rawCard);
        if (!/^(major|cups|wands|swords|pentacles)-\d{2}$/.test(normCard)) continue;
        const visualBridgeVi = firstNonEmptyString([
          item.visualBridge,
          item.visualBridgeVi,
          item.visualAnchor,
          item.imageryBridge,
          item.symbolism,
          item.visualCue,
        ]);
        const metaphorVi = firstNonEmptyString([
          item.metaphor,
          item.metaphorVi,
          item.lifeMetaphor,
          item.psychologicalMetaphor,
          item.coreMetaphor,
        ]);
        const reflectionQuestionsVi = Array.from(
          new Set([
            ...toStringArray(item.reflectionQuestions),
            ...toStringArray(item.reflectionQuestionsVi),
            ...toStringArray(item.questions),
            ...toStringArray(item.selfReflectionPrompts),
          ])
        );
        if (!visualBridgeVi && !metaphorVi && reflectionQuestionsVi.length === 0) continue;
        symbolicConnections.set(normCard, {
          cardId: normCard,
          originalCardId: rawCard,
          visualBridgeVi,
          metaphorVi,
          reflectionQuestionsVi,
          archetypeVi: typeof item.archetype === 'string' ? item.archetype : typeof item.archetypeVi === 'string' ? item.archetypeVi : undefined,
        });
      }
    }

    // 9. Load Contextual & Universal Card Reasoning Rules (`reasoning/*.json` — 8 files)
    const reasoningFiles = discoverFiles(
      this.corpusDir,
      manifestPaths,
      diskFiles,
      (p) => p.startsWith('reasoning/') && p.endsWith('.json')
    );
    let reasoningReadableFiles = 0;
    const contextualReasoningRules: CorpusReasoningRule[] = [];

    for (const rel of reasoningFiles.existingPaths) {
      const res = loadJsonWithStatus(path.join(this.corpusDir, rel));
      if (!res.readable || !res.data) continue;
      reasoningReadableFiles += 1;
      const cat = path.basename(rel, '.json');
      const rawItems = extractStructuredRecords(res.data, [
        'rules',
        'patterns',
        'interactions',
        'combinations',
        'fallbacks',
        'items',
        'entries',
      ]);
      for (let idx = 0; idx < rawItems.length; idx += 1) {
        const item = rawItems[idx];
        const logicObj =
          item.reasoningLogic && typeof item.reasoningLogic === 'object'
            ? (item.reasoningLogic as Record<string, unknown>)
            : null;
        const logicSteps = logicObj ? toStringArray(logicObj.synthesisSteps).join(' ') : '';
        const guidanceVi = firstNonEmptyString([
          item.vietnameseSynthesisGuidance,
          item.guidanceVi,
          item.guidance,
          item.synthesisGuidance,
          logicObj?.vietnameseGuidance,
          logicObj?.mechanism,
          logicSteps,
          item.interpretation,
          item.descriptionVi,
          item.description,
          item.rule,
          item.action,
          item.strategy,
          item.text,
        ]);
        if (!guidanceVi) continue;
        const condObj =
          item.conditions && typeof item.conditions === 'object' && !Array.isArray(item.conditions)
            ? (item.conditions as Record<string, unknown>)
            : null;
        const condTriggers = condObj
          ? Object.values(condObj).flatMap((v) => toStringArray(v))
          : [];
        contextualReasoningRules.push({
          id: String(item.id ?? item.ruleId ?? `${cat}_${idx + 1}`),
          category: cat,
          title: String(item.titleVi ?? item.title ?? item.name ?? item.condition ?? cat),
          guidanceVi,
          triggers: Array.from(
            new Set([
              ...toStringArray(item.triggers),
              ...toStringArray(item.conditions),
              ...condTriggers,
              ...toStringArray(item.suits),
              ...toStringArray(item.keywords),
            ])
          ),
          counterEvidence: toStringArray(item.counterEvidence ?? item.exceptions),
          sourceFile: rel,
        });
      }
    }

    // 10. Load Narrative Reasoning (`narrative/*.json` — 9 files + `psychological_resonance/narrative_strategies.json`)
    const narrativeFiles = discoverFiles(
      this.corpusDir,
      manifestPaths,
      diskFiles,
      (p) =>
        (p.startsWith('narrative/') && p.endsWith('.json')) ||
        p === 'psychological_resonance/narrative_strategies.json'
    );
    let narrativeReadableFiles = 0;
    const narrativeStrategies: CorpusNarrativeStrategy[] = [];

    for (const rel of narrativeFiles.existingPaths) {
      const res = loadJsonWithStatus(path.join(this.corpusDir, rel));
      if (!res.readable || !res.data) continue;
      narrativeReadableFiles += 1;
      const cat = path.basename(rel, '.json');
      const rawItems = extractStructuredRecords(res.data, [
        'strategies',
        'structures',
        'narrativeStrategies',
        'openings',
        'transitions',
        'acknowledgements',
        'perspectives',
        'connectors',
        'conclusions',
        'questions',
        'expressions',
        'patterns',
        'items',
        'entries',
      ]);
      for (let idx = 0; idx < rawItems.length; idx += 1) {
        const item = rawItems[idx];
        const guidanceVi = firstNonEmptyString([
          item.guidanceVi,
          item.guidance,
          item.descriptionVi,
          item.description,
          item.strategy,
          item.text,
          item.template,
          item.pattern,
          item.opening,
          item.transition,
          item.conclusion,
          item.question,
          item.phrase,
        ]);
        if (!guidanceVi) continue;
        narrativeStrategies.push({
          id: String(item.id ?? `${cat}_${idx + 1}`),
          category: cat,
          title: String(item.nameVi ?? item.titleVi ?? item.name ?? item.title ?? cat),
          guidanceVi,
          examplesVi: Array.from(
            new Set([
              ...toStringArray(item.examples),
              ...toStringArray(item.templates),
              ...toStringArray(item.phrases),
            ])
          ).slice(0, 4),
          sourceFile: rel,
        });
      }
    }

    // 11. Load Relationship Intelligence (`relationships/relationship_intelligence.json`)
    const relationshipFiles = discoverFiles(
      this.corpusDir,
      manifestPaths,
      diskFiles,
      (p) => p.startsWith('relationships/') && p.endsWith('.json') && !p.endsWith('index.json')
    );
    let relationshipReadableFiles = 0;
    const relationshipStates: CorpusRelationshipState[] = [];

    for (const rel of relationshipFiles.existingPaths) {
      const res = loadJsonWithStatus(path.join(this.corpusDir, rel));
      if (!res.readable || !res.data) continue;
      relationshipReadableFiles += 1;
      const rawItems = extractStructuredRecords(res.data, [
        'states',
        'behavioralSignalMatrix',
        'relationshipStates',
        'dynamics',
        'patterns',
        'items',
      ]);
      for (let idx = 0; idx < rawItems.length; idx += 1) {
        const item = rawItems[idx];
        const hypotheses = Array.isArray(item.multiHypothesisAnalysis)
          ? (item.multiHypothesisAnalysis as Array<Record<string, unknown>>)
              .map((h) => String(h.hypothesis ?? h.description ?? '').trim())
              .filter(Boolean)
          : toStringArray(item.possibleHypotheses);
        const reframing =
          typeof item.cardReframingGuidance === 'string'
            ? item.cardReframingGuidance
            : item.cardReframingGuidance && typeof item.cardReframingGuidance === 'object'
              ? Object.values(item.cardReframingGuidance as Record<string, unknown>)
                  .map((v) => String(v ?? '').trim())
                  .filter(Boolean)
                  .slice(0, 2)
                  .join(' ')
              : '';
        const desc = firstNonEmptyString([
          item.descriptionVi,
          item.description,
          item.behaviorVi,
          item.summary,
          item.coreDynamic,
          hypotheses[0],
          item.labelVi,
          item.guidanceVi,
          item.guidance,
        ]);
        if (!desc) continue;
        relationshipStates.push({
          id: String(item.id ?? item.stateId ?? item.signalId ?? `rel_${idx + 1}`),
          stateName: String(
            item.labelVi ??
              item.nameVi ??
              item.titleVi ??
              item.behaviorVi ??
              item.state ??
              item.name ??
              `state_${idx + 1}`
          ),
          descriptionVi: desc,
          behavioralSignals: Array.from(
            new Set([
              ...toStringArray(item.behavioralSignals),
              ...toStringArray(item.requiredFacts),
              ...toStringArray(item.signals),
              ...toStringArray(item.indicators),
              ...toStringArray(item.keywords),
            ])
          ),
          guidanceVi:
            firstNonEmptyString([
              item.guidanceVi,
              item.guidance,
              item.readerGuidance,
              reframing,
              hypotheses.slice(0, 2).join(' | '),
              desc,
            ]) || desc,
        });
      }
    }

    // 12. Load Knowledge Graph Relationships (`knowledge_graph/*.json` — 605 relationships + themes)
    const kgFiles = discoverFiles(
      this.corpusDir,
      manifestPaths,
      diskFiles,
      (p) => p.startsWith('knowledge_graph/') && p.endsWith('.json')
    );
    let kgReadableFiles = 0;
    const knowledgeGraphEdges: KnowledgeGraphEdge[] = [];

    for (const rel of kgFiles.existingPaths) {
      const res = loadJsonWithStatus(path.join(this.corpusDir, rel));
      if (!res.readable || !res.data) continue;
      kgReadableFiles += 1;
      if (!rel.includes('relationships')) continue;
      const rawItems = extractStructuredRecords(res.data, [
        'relationships',
        'edges',
        'pairs',
        'items',
      ]);
      for (const item of rawItems) {
        const from = String(item.from ?? item.source ?? item.card_a ?? item.cardA ?? '').trim();
        const to = String(item.to ?? item.target ?? item.card_b ?? item.cardB ?? '').trim();
        if (!from || !to) continue;
        const rawRel = String(item.relation ?? item.relationType ?? item.type ?? 'complementary').toLowerCase();
        const relationType: KnowledgeGraphEdge['relationType'] =
          rawRel.includes('reinforc') || rawRel.includes('amplif')
            ? 'reinforcing'
            : rawRel.includes('contrast') || rawRel.includes('tension') || rawRel.includes('conflict')
              ? 'contrasting'
              : rawRel.includes('transit')
                ? 'transition'
                : 'complementary';
        knowledgeGraphEdges.push({
          fromCardId: normalizeCardIdToHyphen(from),
          toCardId: normalizeCardIdToHyphen(to),
          relationType,
          labelVi: String(item.labelVi ?? item.label ?? item.description ?? item.synthesisHint ?? `${from} ↔ ${to}`),
          source: 'corpus_kg',
        });
      }
    }

    // 13. Load 78-Card Registry (`cards/*.json`)
    const cardFiles = discoverFiles(
      this.corpusDir,
      manifestPaths,
      diskFiles,
      (p) => p.startsWith('cards/') && p.endsWith('.json')
    );
    let cardReadableFiles = 0;
    let corpusCardsLoaded = 0;
    for (const rel of cardFiles.existingPaths) {
      const res = loadJsonWithStatus(path.join(this.corpusDir, rel));
      if (!res.readable || !res.data) continue;
      cardReadableFiles += 1;
      corpusCardsLoaded += extractStructuredRecords(res.data, ['cards', 'items']).length;
    }

    // 14. Load Vietnamese Gen Z NLP Lexicons (`nlp/*.json` — 19 files) & Atomic Facts (`atomic_facts/*.json` — 3 files)
    const nlpFiles = discoverFiles(
      this.corpusDir,
      manifestPaths,
      diskFiles,
      (p) => p.startsWith('nlp/') && p.endsWith('.json')
    );
    let nlpReadableFiles = 0;
    const genZNlpLexicon: Record<string, string> = {};
    for (const rel of nlpFiles.existingPaths) {
      const res = loadJsonWithStatus(path.join(this.corpusDir, rel));
      if (!res.readable || !res.data) continue;
      nlpReadableFiles += 1;
      extractNlpTermsIntoMap(res.data, genZNlpLexicon);
    }
    const nlpTermsCount = Object.keys(genZNlpLexicon).length;

    const atomicFiles = discoverFiles(
      this.corpusDir,
      manifestPaths,
      diskFiles,
      (p) => p.startsWith('atomic_facts/') && p.endsWith('.json')
    );
    let atomicReadableFiles = 0;
    let atomicFactRulesCount = 0;
    for (const rel of atomicFiles.existingPaths) {
      const res = loadJsonWithStatus(path.join(this.corpusDir, rel));
      if (!res.readable || !res.data) continue;
      atomicReadableFiles += 1;
      if (rel.endsWith('.schema.json')) continue;
      atomicFactRulesCount += extractStructuredRecords(res.data, ['rules', 'patterns', 'factRules', 'items']).length;
    }

    // Helper for honest, unit-separated module audit entries
    const buildModuleAudit = (cfg: {
      key: string;
      labelVi: string;
      unitLabelVi: string;
      expectedFiles: number;
      existingFiles: number;
      readableFiles: number;
      expectedCount: number | null;
      sourceRecordsCount?: number;
      validatedRecordsCount?: number;
      adaptedRecordsCount?: number;
      indexedRecordsCount?: number;
      retrievableRecordsCount?: number;
      loadedCount: number;
      schemaErrorCount?: number;
      notesLoaded: string;
      notesPartial?: string;
      notesMissing: string;
    }): CorpusModuleAudit => {
      const errCount = cfg.schemaErrorCount ?? 0;
      const sourceCount = cfg.sourceRecordsCount ?? cfg.loadedCount + errCount;
      const validatedCount = cfg.validatedRecordsCount ?? cfg.loadedCount;
      const adaptedCount = cfg.adaptedRecordsCount ?? 0;
      const indexedCount = cfg.indexedRecordsCount ?? cfg.loadedCount;
      const retrievableCount = cfg.retrievableRecordsCount ?? indexedCount;
      const status: CorpusModuleAudit['status'] =
        cfg.loadedCount === 0
          ? 'MISSING'
          : cfg.expectedCount !== null && cfg.loadedCount < cfg.expectedCount
            ? 'PARTIAL'
            : cfg.existingFiles < cfg.expectedFiles && cfg.expectedFiles > 0
              ? 'PARTIAL'
              : errCount > 0
                ? 'PARTIAL'
                : 'LOADED';

      return {
        key: cfg.key,
        labelVi: cfg.labelVi,
        unitLabelVi: cfg.unitLabelVi,
        expectedFiles: cfg.expectedFiles,
        existingFiles: cfg.existingFiles,
        readableFiles: cfg.readableFiles,
        expectedCount: cfg.expectedCount,
        sourceRecordsCount: sourceCount,
        validatedRecordsCount: validatedCount,
        adaptedRecordsCount: adaptedCount,
        indexedRecordsCount: indexedCount,
        retrievableRecordsCount: retrievableCount,
        loadedCount: cfg.loadedCount,
        schemaValidCount: validatedCount,
        schemaErrorCount: errCount,
        lifecycle: {
          fileExists: cfg.existingFiles > 0,
          fileReadable: cfg.readableFiles > 0,
          schemaValid: cfg.readableFiles > 0 && errCount === 0 && validatedCount > 0,
          indexed: indexedCount > 0,
          retrievable: retrievableCount > 0,
        },
        status,
        notes:
          status === 'LOADED'
            ? cfg.notesLoaded
            : status === 'PARTIAL'
              ? (cfg.notesPartial ?? cfg.notesLoaded)
              : cfg.notesMissing,
      };
    };

    const coreExpectedFiles = useRuntimeShards
      ? runtimeShardFiles.expectedPaths.length
      : authoringCoreFiles.expectedPaths.length;
    const coreExistingFiles = useRuntimeShards
      ? runtimeShardFiles.existingPaths.length
      : authoringCoreFiles.existingPaths.length;

    const totalPsychologyRules = psychologyRules.length;
    const corePsychRuleCount = psychologyRules.filter(
      (r) => r.sourceModule === 'psychological_insight_rules'
    ).length;
    const granularityRuleCount = emotionalGranularity.length;
    const psychCoreExistingFiles = psychFiles.existingPaths.filter(
      (p) => !p.includes('emotional_granularity')
    ).length;
    const psychCoreExpectedFiles = Math.max(
      1,
      psychFiles.expectedPaths.filter((p) => !p.includes('emotional_granularity')).length
    );
    const granularityExistingFiles = psychFiles.existingPaths.filter((p) =>
      p.includes('emotional_granularity')
    ).length;
    const granularityExpectedFiles = Math.max(
      1,
      psychFiles.expectedPaths.filter((p) => p.includes('emotional_granularity')).length
    );

    const emotionalGranularityAudit: EmotionalGranularityAuditSummary = {
      sourceFile: granularitySourceFile,
      schemaUsed: 'emotional_granularity.schema',
      sourceRecordsCount: granularitySourceCount,
      validatedRecordsCount: granularityRuleCount,
      adaptedRecordsCount: granularityAdaptedCount,
      indexedRecordsCount: granularityRuleCount,
      retrievableRecordsCount: granularityRuleCount,
      schemaErrorsCount: granularityIssues.length,
      fieldMapping:
        emotionalGranularity[0]?.sourceFieldMap ?? {
          id: 'families[].id',
          principle: 'families[].vietnameseName',
          primaryInterpretation: 'families[].mirroringCue',
          guidanceVi: 'families[].mirroringCue',
          nuances: 'families[].nuances',
        },
      recordIds: emotionalGranularity.map((g) => g.id),
    };

    const modules: CorpusModuleAudit[] = [
      buildModuleAudit({
        key: 'core_entries',
        labelVi: 'Tarot Knowledge Entries (10K Core)',
        unitLabelVi: 'đoạn tri thức',
        expectedFiles: coreExpectedFiles || 11,
        existingFiles: coreExistingFiles,
        readableFiles: rawCore.readableFiles,
        expectedCount: manifest.coreEntries,
        sourceRecordsCount: rawCore.entries.length + rawCore.issues.length,
        validatedRecordsCount: dedupedEntries.length,
        adaptedRecordsCount: 0,
        indexedRecordsCount: dedupedEntries.length,
        retrievableRecordsCount: dedupedEntries.length,
        loadedCount: dedupedEntries.length,
        schemaErrorCount: rawCore.issues.length,
        notesLoaded: useRuntimeShards
          ? 'Đã nạp & index đầy đủ từ runtime_dataset/shards (0 ID trùng, 0 lỗi schema).'
          : 'Đã nạp & index đầy đủ từ các tệp JSONL gốc (0 ID trùng, 0 lỗi schema).',
        notesMissing: 'Thiếu thư mục runtime_dataset/shards hoặc các tệp JSONL cốt lõi.',
      }),
      buildModuleAudit({
        key: 'cards_registry',
        labelVi: 'Tarot Card Registry',
        unitLabelVi: 'lá bài',
        expectedFiles: cardFiles.expectedPaths.length || 5,
        existingFiles: cardFiles.existingPaths.length,
        readableFiles: cardReadableFiles,
        expectedCount: 78,
        loadedCount: corpusCardsLoaded,
        notesLoaded: 'Đã nạp đủ 78 lá Rider–Waite–Smith từ cards/*.json.',
        notesMissing: 'Thiếu thư mục cards/ (app dùng bộ 78 lá nội bộ).',
      }),
      buildModuleAudit({
        key: 'signature_insights',
        labelVi: 'Signature Insights',
        unitLabelVi: 'insights',
        expectedFiles: sigFiles.expectedPaths.length || 1,
        existingFiles: sigFiles.existingPaths.length,
        readableFiles: sigReadableFiles,
        expectedCount: 960,
        loadedCount: signatureInsights.length,
        schemaErrorCount: sigIssues.length,
        notesLoaded: 'Đã nạp & index đầy đủ 960 Signature Insights kèm context gating.',
        notesMissing: 'Thiếu psychological_resonance/signature_insights.json.',
      }),
      buildModuleAudit({
        key: 'wow_patterns',
        labelVi: 'WOW Insight Patterns',
        unitLabelVi: 'patterns',
        expectedFiles: wowFiles.expectedPaths.length || 1,
        existingFiles: wowFiles.existingPaths.length,
        readableFiles: wowReadableFiles,
        expectedCount: 64,
        loadedCount: wowPatterns.length,
        schemaErrorCount: wowIssues.length,
        notesLoaded: `Đã nạp & index ${wowPatterns.length} WOW Insight Patterns (bật pipeline 6 tầng & hard-gating).`,
        notesPartial: `Mới nạp được ${wowPatterns.length}/64 WOW patterns — kiểm tra schemaDiagnostics.`,
        notesMissing: 'Thiếu hoặc không đọc được psychological_resonance/wow_insight_patterns.json.',
      }),
      buildModuleAudit({
        key: 'psychology_rules',
        labelVi: 'Psychological Insight Rules',
        unitLabelVi: 'quy tắc tâm lý',
        expectedFiles: psychCoreExpectedFiles,
        existingFiles: psychCoreExistingFiles,
        readableFiles: psychCoreReadableFiles,
        expectedCount: 42,
        sourceRecordsCount: psychCoreSourceCount,
        validatedRecordsCount: corePsychRuleCount,
        adaptedRecordsCount: 0,
        indexedRecordsCount: corePsychRuleCount,
        retrievableRecordsCount: corePsychRuleCount,
        loadedCount: corePsychRuleCount,
        schemaErrorCount: psychCoreIssues.length,
        notesLoaded: `Đã xác thực & index ${corePsychRuleCount} quy tắc tâm lý cốt lõi (14 trục xung đột) từ psychological_insight_rules.json.`,
        notesPartial: `Nạp ${corePsychRuleCount}/42 quy tắc tâm lý (${psychCoreIssues.length} lỗi schema).`,
        notesMissing: 'Thiếu psychology/psychological_insight_rules.json.',
      }),
      buildModuleAudit({
        key: 'emotional_granularity',
        labelVi: 'Emotional Granularity (Adapter)',
        unitLabelVi: 'nhóm sắc thái',
        expectedFiles: granularityExpectedFiles,
        existingFiles: granularityExistingFiles,
        readableFiles: granularityReadableFiles,
        expectedCount: 10,
        sourceRecordsCount: granularitySourceCount,
        validatedRecordsCount: granularityRuleCount,
        adaptedRecordsCount: granularityAdaptedCount,
        indexedRecordsCount: granularityRuleCount,
        retrievableRecordsCount: granularityRuleCount,
        loadedCount: granularityRuleCount,
        schemaErrorCount: granularityIssues.length,
        notesLoaded: `Đã xác thực & adapt ${granularityAdaptedCount}/${granularitySourceCount} nhóm sắc thái cảm xúc từ ${granularitySourceFile} (mirroringCue → primaryInterpretation/guidanceVi, nuances → triggers; 0 lỗi schema).`,
        notesPartial: `Adapt ${granularityAdaptedCount}/${granularitySourceCount} bản ghi emotional_granularity (${granularityIssues.length} lỗi schema).`,
        notesMissing: 'Thiếu psychology/emotional_granularity.json.',
      }),
      buildModuleAudit({
        key: 'psychological_resonance',
        labelVi: 'Psychological Resonance & Guardrails',
        unitLabelVi: 'cơ chế & quy tắc',
        expectedFiles: resonanceFiles.expectedPaths.length || 5,
        existingFiles: resonanceFiles.existingPaths.length,
        readableFiles: resonanceReadableFiles,
        expectedCount: null,
        loadedCount: psychologicalMechanisms.length,
        notesLoaded: `Đã nạp ${psychologicalMechanisms.length} cơ chế (human_needs, resonance_rules, grounding_rules, memory_context_rules).`,
        notesMissing: 'Thiếu các tệp cơ chế trong psychological_resonance/.',
      }),
      buildModuleAudit({
        key: 'emotional_vocabulary',
        labelVi: 'Emotional Expression Library',
        unitLabelVi: 'biểu đạt cảm xúc',
        expectedFiles: emotionFiles.expectedPaths.length || 1,
        existingFiles: emotionFiles.existingPaths.length,
        readableFiles: emotionReadableFiles,
        expectedCount: 526,
        loadedCount: totalEmotionalExpressionLines,
        notesLoaded: `Đã nạp ${totalEmotionalExpressionLines} cách diễn đạt cảm xúc tự nhiên (${emotionalExpressions.length} nhóm sắc thái).`,
        notesMissing: 'Thiếu psychological_resonance/emotional_vocabulary.json.',
      }),
      buildModuleAudit({
        key: 'symbolic_connections',
        labelVi: 'Symbolic Reflection Library',
        unitLabelVi: 'lá bài có biểu tượng',
        expectedFiles: symbolicFiles.expectedPaths.length || 1,
        existingFiles: symbolicFiles.existingPaths.length,
        readableFiles: symbolicReadableFiles,
        expectedCount: 78,
        loadedCount: symbolicConnections.size,
        notesLoaded: `Đã nạp cầu nối hình ảnh, ẩn dụ và câu hỏi tự vấn cho ${symbolicConnections.size} lá bài.`,
        notesMissing: 'Thiếu psychological_resonance/symbolic_connections.json.',
      }),
      buildModuleAudit({
        key: 'contextual_reasoning',
        labelVi: 'Contextual & Universal Card Reasoning',
        unitLabelVi: 'quy tắc suy luận',
        expectedFiles: reasoningFiles.expectedPaths.length + relationshipFiles.expectedPaths.length || 9,
        existingFiles: reasoningFiles.existingPaths.length + relationshipFiles.existingPaths.length,
        readableFiles: reasoningReadableFiles + relationshipReadableFiles,
        expectedCount: null,
        loadedCount: contextualReasoningRules.length + relationshipStates.length,
        notesLoaded: `Đã nạp ${contextualReasoningRules.length} quy tắc suy luận đa lá + ${relationshipStates.length} trạng thái quan hệ.`,
        notesMissing: 'Thiếu thư mục reasoning/ và relationships/.',
      }),
      buildModuleAudit({
        key: 'narrative_reasoning',
        labelVi: 'Narrative Reasoning & Voice Library',
        unitLabelVi: 'chiến lược kể chuyện',
        expectedFiles: narrativeFiles.expectedPaths.length || 10,
        existingFiles: narrativeFiles.existingPaths.length,
        readableFiles: narrativeReadableFiles,
        expectedCount: null,
        loadedCount: narrativeStrategies.length,
        notesLoaded: `Đã nạp ${narrativeStrategies.length} cấu trúc kể chuyện & nối mạch tự nhiên từ ${narrativeReadableFiles} tệp.`,
        notesMissing: 'Thiếu thư mục narrative/ và psychological_resonance/narrative_strategies.json.',
      }),
      buildModuleAudit({
        key: 'knowledge_graph',
        labelVi: 'Knowledge Graph Relationships',
        unitLabelVi: 'quan hệ đồ thị',
        expectedFiles: kgFiles.expectedPaths.length || 2,
        existingFiles: kgFiles.existingPaths.length,
        readableFiles: kgReadableFiles,
        expectedCount: 605,
        loadedCount: knowledgeGraphEdges.length,
        notesLoaded: `Đã nạp ${knowledgeGraphEdges.length} liên kết đồ thị 2 chiều từ ${kgReadableFiles}/${kgFiles.expectedPaths.length || 2} tệp.`,
        notesMissing: 'Thiếu knowledge_graph/relationships.json.',
      }),
      buildModuleAudit({
        key: 'nlp_and_atomic_facts',
        labelVi: 'Vietnamese Gen Z NLP & Atomic Facts',
        unitLabelVi: 'từ khóa & quy tắc',
        expectedFiles: nlpFiles.expectedPaths.length + atomicFiles.expectedPaths.length || 22,
        existingFiles: nlpFiles.existingPaths.length + atomicFiles.existingPaths.length,
        readableFiles: nlpReadableFiles + atomicReadableFiles,
        expectedCount: null,
        loadedCount: nlpTermsCount + atomicFactRulesCount,
        notesLoaded: `Đã nạp ${nlpTermsCount.toLocaleString('vi-VN')} từ khóa/biến thể Gen Z NLP (${nlpReadableFiles}/${nlpFiles.expectedPaths.length || 19} tệp) + ${atomicFactRulesCount} quy tắc Atomic Facts (${atomicReadableFiles}/${atomicFiles.expectedPaths.length || 3} tệp).`,
        notesMissing: 'Thiếu thư mục nlp/ và atomic_facts/.',
      }),
      buildModuleAudit({
        key: 'conversation_library',
        labelVi: 'Conversation Examples (Dev + Holdout)',
        unitLabelVi: 'hội thoại mẫu',
        expectedFiles: convExampleFiles.expectedPaths.length + clarificationFiles.expectedPaths.length || 2,
        existingFiles: convExampleFiles.existingPaths.length + clarificationFiles.existingPaths.length,
        readableFiles: convLoaded.readableFiles + (clarificationRulesCount > 0 ? 1 : 0),
        expectedCount: 420,
        loadedCount: convLoaded.examples.length,
        schemaErrorCount: convLoaded.issues.length,
        notesLoaded: `Đã kiểm định riêng theo ConversationExample schema (${convLoaded.examples.length} hội thoại mẫu, gồm ${convLoaded.examples.filter((e) => e.isHoldout).length} holdout không serve nguyên văn) + ${clarificationRulesCount} quy tắc làm rõ.`,
        notesMissing: 'Thiếu conversation/conversation_examples.jsonl.',
      }),
    ];

    const isCorpusReady =
      dedupedEntries.length >= manifest.coreEntries &&
      duplicateIdsCount === 0 &&
      signatureInsights.length > 0 &&
      wowPatterns.length > 0 &&
      totalPsychologyRules > 0;

    const status = isCorpusReady ? 'CORPUS_READY' : 'CORPUS_NOT_AVAILABLE';
    const honestNoticeVi = isCorpusReady
      ? `CORPUS_READY: Đã xác thực ${verifiedManifestFiles}/${manifest.totalFiles} tệp SHA-256, nạp ${dedupedEntries.length.toLocaleString('vi-VN')} đoạn tri thức lõi, ${signatureInsights.length} Signature Insights, ${wowPatterns.length} WOW Patterns, ${totalPsychologyRules} quy tắc tâm lý và ${convLoaded.examples.length} hội thoại mẫu (${allSchemaIssues.length} lỗi schema).`
      : `CORPUS_NOT_AVAILABLE: Xác thực được ${verifiedManifestFiles}/${manifest.totalFiles} tệp theo SHA-256; thiếu ${missingFiles.length} tệp (${dedupedEntries.length}/${manifest.coreEntries} đoạn lõi, ${wowPatterns.length}/64 WOW, ${totalPsychologyRules} quy tắc tâm lý). Hệ thống không tạo dữ liệu giả — hãy tải lên tệp ARCANA-KNOWLEDGE-CORPUS-10K-V3.1-RC2-HOTFIX.zip để kích hoạt đầy đủ.`;

    const loadedStore: LoadedCorpusStore = {
      report: {
        manifestName: manifest.name,
        manifestVersion: manifest.version,
        status,
        corpusDir: this.corpusDir,
        totalManifestFiles: manifest.totalFiles,
        verifiedManifestFiles,
        checksumMismatchFiles,
        missingManifestFilesCount: missingFiles.length,
        expectedCoreEntries: manifest.coreEntries,
        loadedCoreEntries: dedupedEntries.length,
        duplicateIdsCount,
        schemaErrorsCount: allSchemaIssues.length,
        schemaDiagnostics: allSchemaIssues.slice(0, 100),
        emotionalGranularityAudit,
        auxiliaryRecordsValidated: {
          conversationExamples: convLoaded.examples.length,
          conversationHoldoutCount: convLoaded.examples.filter((e) => e.isHoldout).length,
          clarificationRules: clarificationRulesCount,
          nlpLexiconTerms: nlpTermsCount,
          atomicFactRules: atomicFactRulesCount,
          emotionalExpressions: totalEmotionalExpressionLines,
          symbolicCards: symbolicConnections.size,
          psychologicalMechanisms: psychologicalMechanisms.length,
          reasoningRules: contextualReasoningRules.length,
          narrativeStrategies: narrativeStrategies.length,
          relationshipStates: relationshipStates.length,
          emotionalGranularityRecords: emotionalGranularity.length,
        },
        modules,
        missingDirectories: Array.from(missingDirSet).sort(),
        verifiedFilesSample: verifiedFiles.slice(0, 20),
        missingFilesSample: missingFiles.slice(0, 25),
        loadedAt,
        honestNoticeVi,
      },
      entries: dedupedEntries,
      signatureInsights,
      wowPatterns,
      psychologyRules,
      emotionalGranularity,
      psychologicalMechanisms,
      emotionalExpressions,
      symbolicConnections,
      contextualReasoningRules,
      narrativeStrategies,
      relationshipStates,
      conversationExamples: convLoaded.examples,
      knowledgeGraphEdges,
      genZNlpLexicon,
    };

    return this.mergeDerivedV5IfPresent(loadedStore);
  }
}

export function serializeCorpusStoreToGzipBuffer(store: LoadedCorpusStore): Buffer {
  const serializable = {
    ...store,
    symbolicConnections: Array.from(store.symbolicConnections.entries()),
  };
  return zlib.gzipSync(Buffer.from(JSON.stringify(serializable), 'utf8'), { level: 9 });
}

export const corpusManager = new ArcanaCorpusManager();
