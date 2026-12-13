/**
 * ARCANA 5.0 — Corpus Build-Time Pipeline
 * Commands:
 *   npm run corpus:validate  — Validates immutable source V3.1 (240 SHA-256 files, 0 schema errors) + derived V5 layer
 *   npm run corpus:compile   — Generates derived V5 JSON, server-side runtime bundle (.json.gz), manifest & verification report
 *   npm run corpus:verify    — Independently verifies production corpus readiness (fails with CORPUS_NOT_AVAILABLE if missing/corrupt)
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {
  ArcanaCorpusManager,
  serializeCorpusStoreToGzipBuffer,
  type LoadedCorpusStore,
} from '../server/corpus/corpusLoader';
import {
  buildDerivedKnowledgeV5Records,
  DERIVED_V5_VERSION,
  validateDerivedKnowledgeV5,
} from '../server/corpus/derivedKnowledgeV5';

const WORKSPACE_ROOT = process.cwd();
const SOURCE_V31_DIR = path.join(WORKSPACE_ROOT, 'knowledge', 'source-v3.1');
const DERIVED_V5_DIR = path.join(WORKSPACE_ROOT, 'knowledge', 'derived-v5');
const RUNTIME_DIR = path.join(WORKSPACE_ROOT, 'knowledge', 'runtime');
const MANIFESTS_DIR = path.join(WORKSPACE_ROOT, 'knowledge', 'manifests');
const EVALUATION_DIR = path.join(WORKSPACE_ROOT, 'knowledge', 'evaluation');

const DERIVED_JSON_PATH = path.join(DERIVED_V5_DIR, 'derived_knowledge_v5.json');
const RUNTIME_BUNDLE_PATH = path.join(RUNTIME_DIR, 'corpus-v5-runtime.json.gz');
const V5_MANIFEST_PATH = path.join(MANIFESTS_DIR, 'corpus-v5-manifest.json');
const VERIFICATION_REPORT_PATH = path.join(EVALUATION_DIR, 'corpus-v5-verification-report.json');

function sha256File(filePath: string): string {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function ensureDir(dirPath: string): void {
  fs.mkdirSync(dirPath, { recursive: true });
}

function cmdValidate(): void {
  console.log('[corpus:validate] Validating immutable source corpus V3.1...');
  const sourceManifest = path.join(SOURCE_V31_DIR, 'manifest.json');
  if (!fs.existsSync(sourceManifest)) {
    console.error(
      'CORPUS_NOT_AVAILABLE: Missing knowledge/source-v3.1/manifest.json. Import ARCANA-KNOWLEDGE-CORPUS-10K-V3.1-RC2-HOTFIX.zip first.'
    );
    process.exit(1);
  }

  const mgr = new ArcanaCorpusManager(WORKSPACE_ROOT, SOURCE_V31_DIR);
  const store = mgr.getStore();
  const report = store.report;

  if (report.status !== 'CORPUS_READY') {
    console.error('CORPUS_NOT_AVAILABLE:', report.honestNoticeVi);
    process.exit(1);
  }
  if (report.checksumMismatchFiles > 0 || report.missingManifestFilesCount > 0) {
    console.error(
      `Source integrity error: mismatches=${report.checksumMismatchFiles}, missing=${report.missingManifestFilesCount}`
    );
    process.exit(1);
  }
  if (report.schemaErrorsCount > 0 || report.duplicateIdsCount > 0) {
    console.error(
      `Source schema/ID error: schemaErrors=${report.schemaErrorsCount}, duplicateIds=${report.duplicateIdsCount}`
    );
    process.exit(1);
  }
  const missingMods = report.modules.filter((m) => m.status !== 'LOADED');
  if (missingMods.length > 0) {
    console.error(
      `Some corpus modules failed to load: ${missingMods.map((m) => `${m.key}=${m.status}`).join(', ')}`
    );
    process.exit(1);
  }

  // Validate Derived V5 records against immutable source IDs
  const sourceIds = new Set(store.entries.filter((e) => e.layer !== 'derived_v5').map((e) => e.id));
  const derivedRecords = buildDerivedKnowledgeV5Records();
  const derivedCheck = validateDerivedKnowledgeV5(derivedRecords, sourceIds);
  if (!derivedCheck.valid) {
    console.error('Derived V5 validation errors:', derivedCheck.errors.slice(0, 15));
    process.exit(1);
  }

  console.log(
    `[corpus:validate] OK — Source V3.1: ${report.verifiedManifestFiles}/${report.totalManifestFiles} SHA-256 verified, ${report.loadedCoreEntries} source entries, 14/14 modules LOADED, 0 schema errors.`
  );
  console.log(
    `[corpus:validate] OK — Derived V5: ${derivedCheck.totalRecords} curated records across ${Object.keys(derivedCheck.categoryCounts).length} categories (${derivedCheck.uniqueCardsCovered} distinct RWS cards covered), 0 ID collisions.`
  );
}

function cmdCompile(): void {
  console.log('[corpus:compile] Compiling Knowledge Corpus V5 production artifact...');
  const sourceManifestPath = path.join(SOURCE_V31_DIR, 'manifest.json');
  if (!fs.existsSync(sourceManifestPath)) {
    console.error(
      'CORPUS_NOT_AVAILABLE: Cannot compile without immutable knowledge/source-v3.1/.'
    );
    process.exit(1);
  }

  ensureDir(DERIVED_V5_DIR);
  ensureDir(RUNTIME_DIR);
  ensureDir(MANIFESTS_DIR);
  ensureDir(EVALUATION_DIR);

  // 1. Write curated Derived V5 JSON first
  const derivedRecords = buildDerivedKnowledgeV5Records();
  const derivedPayload = {
    name: 'ARCANA-KNOWLEDGE-DERIVED-V5',
    version: DERIVED_V5_VERSION,
    baseCorpus: 'ARCANA-KNOWLEDGE-CORPUS-10K-V3.1-RC2-HOTFIX',
    generatedAt: new Date().toISOString(),
    totalRecords: derivedRecords.length,
    records: derivedRecords,
  };
  fs.writeFileSync(DERIVED_JSON_PATH, JSON.stringify(derivedPayload, null, 2), 'utf8');

  // 2. Load immutable source V3.1 + merged Derived V5 through ArcanaCorpusManager
  const mgr = new ArcanaCorpusManager(WORKSPACE_ROOT, SOURCE_V31_DIR);
  const store = mgr.getStore();
  const report = store.report;

  if (report.status !== 'CORPUS_READY' || report.schemaErrorsCount > 0 || report.duplicateIdsCount > 0) {
    console.error('CORPUS_NOT_AVAILABLE: Source validation failed during compile.');
    process.exit(1);
  }

  const sourceEntriesCount = store.entries.filter((e) => e.layer !== 'derived_v5').length;
  const derivedEntriesCount = store.entries.filter((e) => e.layer === 'derived_v5').length;
  const sourceIds = new Set(store.entries.filter((e) => e.layer !== 'derived_v5').map((e) => e.id));
  const derivedCheck = validateDerivedKnowledgeV5(derivedRecords, sourceIds);
  if (!derivedCheck.valid) {
    console.error('Derived V5 validation failed:', derivedCheck.errors.slice(0, 15));
    process.exit(1);
  }

  // 3. Serialize server-side runtime bundle (gzipped JSON, outside public/)
  const gzBuffer = serializeCorpusStoreToGzipBuffer(store);
  fs.writeFileSync(RUNTIME_BUNDLE_PATH, gzBuffer);

  const sourceManifestSha256 = sha256File(sourceManifestPath);
  const derivedJsonSha256 = sha256File(DERIVED_JSON_PATH);
  const runtimeBundleSha256 = sha256File(RUNTIME_BUNDLE_PATH);

  // 4. Write authoritative V5 manifest
  const v5Manifest = {
    schemaVersion: '5.0.0',
    name: 'ARCANA-KNOWLEDGE-CORPUS-V5-COMMERCIAL',
    baseCorpusName: report.manifestName,
    baseCorpusVersion: report.manifestVersion,
    compiledAt: new Date().toISOString(),
    sourceManifestSha256,
    sourceFilesVerified: report.verifiedManifestFiles,
    sourceTotalManifestFiles: report.totalManifestFiles,
    sourceCoreEntries: sourceEntriesCount,
    derivedV5Version: DERIVED_V5_VERSION,
    derivedV5Records: derivedEntriesCount,
    totalRuntimeEntries: store.entries.length,
    derivedJsonPath: 'knowledge/derived-v5/derived_knowledge_v5.json',
    derivedJsonSha256,
    runtimeBundlePath: 'knowledge/runtime/corpus-v5-runtime.json.gz',
    runtimeBundleBytes: gzBuffer.length,
    runtimeBundleSha256,
    publicExposure: false,
    moduleCounts: Object.fromEntries(report.modules.map((m) => [m.key, m.loadedCount])),
  };
  fs.writeFileSync(V5_MANIFEST_PATH, JSON.stringify(v5Manifest, null, 2), 'utf8');

  // 5. Write verification evaluation report
  const evalReport = {
    generatedAt: new Date().toISOString(),
    status: report.status,
    sourceIntegrity: {
      verifiedFiles: report.verifiedManifestFiles,
      totalFiles: report.totalManifestFiles,
      checksumMismatches: report.checksumMismatchFiles,
      missingFiles: report.missingManifestFilesCount,
      schemaErrors: report.schemaErrorsCount,
      duplicateIds: report.duplicateIdsCount,
      coreEntries: sourceEntriesCount,
      emotionalGranularity: report.emotionalGranularityAudit,
      auxiliary: report.auxiliaryRecordsValidated,
    },
    derivedV5Integrity: {
      version: DERIVED_V5_VERSION,
      totalRecords: derivedCheck.totalRecords,
      uniqueCardsCovered: derivedCheck.uniqueCardsCovered,
      categoryCounts: derivedCheck.categoryCounts,
      errors: derivedCheck.errors,
    },
    runtimeArtifact: {
      path: 'knowledge/runtime/corpus-v5-runtime.json.gz',
      compressedBytes: gzBuffer.length,
      compressedMB: Number((gzBuffer.length / (1024 * 1024)).toFixed(2)),
      sha256: runtimeBundleSha256,
    },
    modules: report.modules.map((m) => ({
      key: m.key,
      status: m.status,
      files: `${m.existingFiles}/${m.expectedFiles}`,
      loaded: m.loadedCount,
      unit: m.unitLabelVi,
      schemaErrors: m.schemaErrorCount,
    })),
  };
  fs.writeFileSync(VERIFICATION_REPORT_PATH, JSON.stringify(evalReport, null, 2), 'utf8');

  console.log(
    `[corpus:compile] OK — Compiled ${sourceEntriesCount} source + ${derivedEntriesCount} derived = ${store.entries.length} total runtime entries into knowledge/runtime/corpus-v5-runtime.json.gz (${(
      gzBuffer.length /
      (1024 * 1024)
    ).toFixed(2)} MB, sha256=${runtimeBundleSha256.slice(0, 12)}...).`
  );
}

function cmdVerify(): void {
  console.log('[corpus:verify] Verifying production corpus manifest & runtime artifact...');

  if (!fs.existsSync(V5_MANIFEST_PATH) || !fs.existsSync(RUNTIME_BUNDLE_PATH)) {
    console.error(
      'CORPUS_NOT_AVAILABLE: Compiled V5 manifest or runtime bundle is missing. Run "npm run corpus:compile" first.'
    );
    process.exit(1);
  }

  const manifest = JSON.parse(fs.readFileSync(V5_MANIFEST_PATH, 'utf8')) as {
    runtimeBundleSha256: string;
    derivedJsonSha256: string;
    sourceCoreEntries: number;
    derivedV5Records: number;
    totalRuntimeEntries: number;
    publicExposure: boolean;
  };

  if (manifest.publicExposure !== false) {
    console.error('SECURITY ERROR: Corpus manifest must never allow public asset exposure.');
    process.exit(1);
  }

  // Ensure corpus files do NOT exist inside public/
  const leakedPublicRuntime = path.join(WORKSPACE_ROOT, 'public', 'corpus-v5-runtime.json.gz');
  if (fs.existsSync(leakedPublicRuntime)) {
    console.error('SECURITY ERROR: Full corpus artifact leaked into public/!');
    process.exit(1);
  }

  const actualRuntimeSha = sha256File(RUNTIME_BUNDLE_PATH);
  if (actualRuntimeSha !== manifest.runtimeBundleSha256) {
    console.error(
      `CORPUS_NOT_AVAILABLE: Runtime bundle SHA-256 mismatch (expected ${manifest.runtimeBundleSha256}, got ${actualRuntimeSha}).`
    );
    process.exit(1);
  }

  if (fs.existsSync(DERIVED_JSON_PATH)) {
    const actualDerivedSha = sha256File(DERIVED_JSON_PATH);
    if (actualDerivedSha !== manifest.derivedJsonSha256) {
      console.error('CORPUS_NOT_AVAILABLE: Derived V5 JSON SHA-256 mismatch.');
      process.exit(1);
    }
  }

  // Decompress and verify runtime store contents directly
  const parsed = JSON.parse(
    zlib.gunzipSync(fs.readFileSync(RUNTIME_BUNDLE_PATH)).toString('utf8')
  ) as Omit<LoadedCorpusStore, 'symbolicConnections'> & {
    symbolicConnections: Array<[string, unknown]>;
  };

  if (parsed.report.status !== 'CORPUS_READY') {
    console.error('CORPUS_NOT_AVAILABLE: Runtime bundle report is not CORPUS_READY.');
    process.exit(1);
  }
  if (parsed.report.schemaErrorsCount !== 0 || parsed.report.duplicateIdsCount !== 0) {
    console.error(
      `CORPUS_NOT_AVAILABLE: Runtime bundle has schemaErrors=${parsed.report.schemaErrorsCount}, duplicateIds=${parsed.report.duplicateIdsCount}.`
    );
    process.exit(1);
  }

  // Check unique IDs across ALL runtime entries (source + derived)
  const idSet = new Set<string>();
  for (const e of parsed.entries) {
    if (idSet.has(e.id)) {
      console.error(`CORPUS_NOT_AVAILABLE: Duplicate entry ID in compiled runtime: ${e.id}`);
      process.exit(1);
    }
    idSet.add(e.id);
  }

  const sourceEntries = parsed.entries.filter((e) => e.layer !== 'derived_v5').length;
  const derivedEntries = parsed.entries.filter((e) => e.layer === 'derived_v5').length;
  if (sourceEntries < 10000) {
    console.error(`CORPUS_NOT_AVAILABLE: Expected >= 10000 source entries, got ${sourceEntries}.`);
    process.exit(1);
  }
  if (derivedEntries !== manifest.derivedV5Records || parsed.entries.length !== manifest.totalRuntimeEntries) {
    console.error('CORPUS_NOT_AVAILABLE: Entry count mismatch against V5 manifest.');
    process.exit(1);
  }

  // Verify emotional granularity 10/10 & conversation examples 420 & WOW 64
  if (parsed.emotionalGranularity.length !== 10) {
    console.error(`CORPUS_NOT_AVAILABLE: Expected 10 emotional granularity families, got ${parsed.emotionalGranularity.length}.`);
    process.exit(1);
  }
  if (parsed.wowPatterns.length < 64) {
    console.error(`CORPUS_NOT_AVAILABLE: Expected >= 64 WOW patterns, got ${parsed.wowPatterns.length}.`);
    process.exit(1);
  }
  if (parsed.conversationExamples.length < 420) {
    console.error(`CORPUS_NOT_AVAILABLE: Expected >= 420 conversation examples, got ${parsed.conversationExamples.length}.`);
    process.exit(1);
  }

  // Verify default ArcanaCorpusManager boots as CORPUS_READY
  const liveMgr = new ArcanaCorpusManager(WORKSPACE_ROOT);
  if (liveMgr.getReport().status !== 'CORPUS_READY') {
    console.error('CORPUS_NOT_AVAILABLE: Default ArcanaCorpusManager failed to boot CORPUS_READY.');
    process.exit(1);
  }

  console.log(
    `[corpus:verify] PASS — SHA-256 verified | ${sourceEntries} source + ${derivedEntries} derived = ${parsed.entries.length} unique entries | 10/10 emotional granularity | ${parsed.wowPatterns.length} WOW | ${parsed.psychologyRules.length} psych rules | ${parsed.psychologicalMechanisms.length} mechanisms | ${parsed.emotionalExpressions.length} emotional expressions | ${parsed.contextualReasoningRules.length} reasoning rules | ${parsed.conversationExamples.length} conversation examples | 0 schema errors.`
  );
}

const cmd = process.argv[2];
if (cmd === 'validate') {
  cmdValidate();
} else if (cmd === 'compile') {
  cmdCompile();
} else if (cmd === 'verify') {
  cmdVerify();
} else {
  console.error('Usage: tsx scripts/corpusPipeline.ts <validate|compile|verify>');
  process.exit(1);
}
