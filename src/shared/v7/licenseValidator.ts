export type ApprovedUsageTier =
  | 'scientific_concept_only'
  | 'training_allowed_with_attribution'
  | 'code_reference_only'
  | 'original_commercial_asset'
  | 'blocked_non_commercial';

export interface DataProvenanceEntry {
  sourceId: string;
  title: string;
  authors: string;
  repository: string;
  publication: string;
  sourceVersion: string;
  codeLicense: string;
  datasetLicense: string;
  modelLicense: string;
  commercialUseAllowed: boolean;
  attributionRequired: boolean;
  redistributionAllowed: boolean;
  approvedUsage: ApprovedUsageTier;
  limitations: string[];
}

export interface LicenseValidationViolation {
  sourceId: string;
  severity: 'error' | 'warning';
  reason: string;
}

export interface LicenseValidationReport {
  valid: boolean;
  totalSources: number;
  commercialApprovedCount: number;
  blockedForTrainingCount: number;
  violations: LicenseValidationViolation[];
}

const NON_COMMERCIAL_LICENSE_RX =
  /\b(NC|NonCommercial|Non-Commercial|Academic|Research[\s-]*Only|GPL-3\.0|AGPL|Unknown|Unspecified)\b/i;

/**
 * Commercial License Validator (§28):
 * Enforces strict commercial compliance before any external source can be referenced
 * for training data, model weights, or redistributed code.
 *
 * Hard policy:
 * - Any NonCommercial (CC BY-NC / NC-ND / NC-SA), Academic/Research-Only,
 *   strong-copyleft GPL/AGPL, or Unknown license MUST have `commercialUseAllowed: false`
 *   and MUST NEVER be approved for commercial training or data paraphrasing/translation.
 */
export function validateCommercialLicenseManifest(
  entries: DataProvenanceEntry[]
): LicenseValidationReport {
  const violations: LicenseValidationViolation[] = [];
  let commercialApprovedCount = 0;
  let blockedForTrainingCount = 0;

  const seenIds = new Set<string>();

  for (const entry of entries) {
    if (!entry.sourceId || seenIds.has(entry.sourceId)) {
      violations.push({
        sourceId: entry.sourceId || '(empty)',
        severity: 'error',
        reason: 'sourceId bị thiếu hoặc trùng lặp trong DATA_PROVENANCE_MANIFEST.',
      });
    }
    seenIds.add(entry.sourceId);

    const datasetRestricted = NON_COMMERCIAL_LICENSE_RX.test(entry.datasetLicense);
    const codeRestricted = NON_COMMERCIAL_LICENSE_RX.test(entry.codeLicense);
    const modelRestricted = NON_COMMERCIAL_LICENSE_RX.test(entry.modelLicense);

    if (entry.commercialUseAllowed) {
      commercialApprovedCount += 1;
    } else {
      blockedForTrainingCount += 1;
    }

    // Critical check: restricted dataset license cannot be marked commercialUseAllowed for training
    if (
      datasetRestricted &&
      (entry.approvedUsage === 'training_allowed_with_attribution' ||
        (entry.commercialUseAllowed && entry.datasetLicense.toLowerCase() !== 'n/a'))
    ) {
      violations.push({
        sourceId: entry.sourceId,
        severity: 'error',
        reason: `Dataset "${entry.sourceId}" có giấy phép hạn chế thương mại (${entry.datasetLicense}) nhưng lại được đánh dấu cho phép dùng thương mại/training.`,
      });
    }

    // Critical check: restricted code/model license cannot claim commercial redistribution
    if ((codeRestricted || modelRestricted) && entry.redistributionAllowed) {
      violations.push({
        sourceId: entry.sourceId,
        severity: 'error',
        reason: `Nguồn "${entry.sourceId}" có code/model license hạn chế (${entry.codeLicense} / ${entry.modelLicense}) nhưng redistributionAllowed=true.`,
      });
    }

    if (
      entry.approvedUsage === 'training_allowed_with_attribution' &&
      !entry.commercialUseAllowed
    ) {
      violations.push({
        sourceId: entry.sourceId,
        severity: 'error',
        reason: `Nguồn "${entry.sourceId}" có approvedUsage=training_allowed_with_attribution nhưng commercialUseAllowed=false.`,
      });
    }
  }

  return {
    valid: violations.filter((v) => v.severity === 'error').length === 0,
    totalSources: entries.length,
    commercialApprovedCount,
    blockedForTrainingCount,
    violations,
  };
}

/**
 * Checks whether a given sourceId is permitted for commercial model training.
 * Returns false if absent or blocked.
 */
export function isSourceAllowedForCommercialTraining(
  manifest: DataProvenanceEntry[],
  sourceId: string
): boolean {
  const found = manifest.find((e) => e.sourceId === sourceId);
  if (!found) return false;
  if (!found.commercialUseAllowed) return false;
  return (
    found.approvedUsage === 'original_commercial_asset' ||
    found.approvedUsage === 'training_allowed_with_attribution'
  );
}
