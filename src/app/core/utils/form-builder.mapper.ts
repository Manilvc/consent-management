import { ConsentDraft } from '../models/consent-form.model';
import { CreateFormRequest, CreateVersionRequest } from '../models/api.models';

/** Default version_number per API flow guide (Step 2: Create Form Version). */
export const INITIAL_FORM_VERSION = 'v1.0';

/** Matches API rule: UPPERCASE alphanumeric with optional underscores. */
export const FORM_CODE_PATTERN = /^[A-Z][A-Z0-9_]{3,29}$/;

/** Normalize user input to a valid form code (no dots or other symbols). */
export function sanitizeFormCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9_]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
}

/** Suggest a code from the form name. */
export function codeFromFormName(name: string): string {
  const base = sanitizeFormCode(name).slice(0, 24);
  return base.length >= 3 ? `${base}_V1` : '';
}

export function toDataFieldsPayload(fields: ConsentDraft['dataFields']): Record<string, unknown>[] {
  return fields.map(f => ({
    id: f.id,
    name: f.name.trim(),
    type: f.type,
    required: f.required,
    ...(f.note?.trim() ? { note: f.note.trim() } : {}),
  }));
}

export function toCreateFormRequest(
  draft: ConsentDraft,
  orgId: string,
  owner: string
): CreateFormRequest {
  const parties = draft.thirdParties.map(p => p.trim()).filter(Boolean);
  return {
    name: draft.name.trim(),
    code: sanitizeFormCode(draft.code.trim()),
    org_id: orgId,
    owner,
    purpose_short: draft.description.trim(),
    purpose: draft.purpose.trim(),
    description: draft.description.trim(),
    legal_basis: draft.legalBasis,
    retention_days: draft.retentionDays,
    expiry_days: draft.expiryDays,
    third_parties: parties.length ? parties : null,
    user_rights: draft.userRights.length ? [...draft.userRights] : null,
    data_fields: toDataFieldsPayload(draft.dataFields),
  };
}

export function toCreateVersionRequest(draft: ConsentDraft, reviewerNote?: string | null): CreateVersionRequest {
  const parties = draft.thirdParties.map(p => p.trim()).filter(Boolean);
  const note = reviewerNote?.trim() || null;
  return {
    version_number: INITIAL_FORM_VERSION,
    changelog: note || 'Initial version',
    data_fields: toDataFieldsPayload(draft.dataFields),
    title: draft.name.trim(),
    description: draft.description.trim(),
    purpose: draft.purpose.trim(),
    legal_basis: draft.legalBasis,
    retention_days: draft.retentionDays,
    expiry_days: draft.expiryDays,
    third_parties: parties.length ? parties : null,
    user_rights: draft.userRights.length ? [...draft.userRights] : null,
    custom_body: draft.customBody.trim() || null,
    reviewer_note: note,
  };
}

export function extractFormId(form: Record<string, unknown>): string {
  return String(form['id'] ?? form['form_id'] ?? '');
}

export function extractVersionId(version: Record<string, unknown>, fallback = INITIAL_FORM_VERSION): string {
  return String(version['version'] ?? version['version_number'] ?? version['version_id'] ?? fallback);
}
