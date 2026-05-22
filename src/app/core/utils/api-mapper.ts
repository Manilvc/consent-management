import {
  ConsentForm, ConsentVersion, DataField, FormStatus, LegalBasis, UserRight
} from '../models/consent-form.model';
import { INITIAL_FORM_VERSION } from './form-builder.mapper';
import { AuditEntry, ActorType, AuditAction } from '../models/audit.model';
import { ConsentTrendPoint, FormsByStatus } from '../models/analytics.model';
import { ConsentUser } from '../models/user.model';
import { Organisation } from '../models/organisation.model';

/** Standard API envelope: { status, data, message }. */
export interface ApiEnvelope<T = unknown> {
  status: string;
  data: T;
  message?: string;
}

/** Format validation / error payloads from the API for display. */
export function formatApiErrorMessage(err: unknown): string {
  const body = (err as { error?: Record<string, unknown> })?.error;
  if (!body) return 'Request failed. Please try again.';

  const nested = body['data'] as Record<string, unknown> | undefined;
  const errors = nested?.['errors'];
  if (Array.isArray(errors)) {
    return errors
      .map((e: { message?: string; field?: string }) =>
        e.message || (e.field ? `${e.field}: invalid` : 'Validation error')
      )
      .filter(Boolean)
      .join('. ');
  }

  const detail = body['detail'] ?? body['message'];
  if (Array.isArray(detail)) {
    return detail.map((d: { msg?: string }) => d.msg).filter(Boolean).join('. ');
  }
  if (typeof detail === 'string') return detail;
  if (typeof body['message'] === 'string') return body['message'];
  return 'Request failed. Please try again.';
}

/** Unwrap `data` from { status, data, message } or return the value as-is. */
export function unwrapApiData<T = unknown>(res: unknown): T {
  if (res && typeof res === 'object') {
    const o = res as Record<string, unknown>;
    if ('data' in o && o['data'] !== undefined && o['data'] !== null) {
      return o['data'] as T;
    }
  }
  return res as T;
}

/** Extract list items from common API pagination shapes. */
export function extractItems<T>(res: unknown): T[] {
  const body = unwrapApiData(res);
  if (Array.isArray(body)) return body;
  if (body && typeof body === 'object') {
    const o = body as Record<string, unknown>;
    if (Array.isArray(o['items'])) return o['items'] as T[];
    if (Array.isArray(o['records'])) return o['records'] as T[];
    if (Array.isArray(o['results'])) return o['results'] as T[];
    if (Array.isArray(o['list'])) return o['list'] as T[];
    if (Array.isArray(o['versions'])) return o['versions'] as T[];
    if (Array.isArray(o['trend'])) return o['trend'] as T[];
  }
  return [];
}

/** GET /forms/{id}/versions → { data: { versions: [...] } }. */
export function extractVersions(res: unknown): Record<string, unknown>[] {
  return extractItems<Record<string, unknown>>(res);
}

function mapFormStatus(raw: unknown): FormStatus {
  const s = String(raw ?? 'draft').toLowerCase();
  if (s === 'inactive') return 'deactivated';
  if (s === 'published') return 'active';
  if (s === 'pending_review') return 'in_review';
  if (['active', 'draft', 'in_review', 'deactivated', 'archived'].includes(s)) {
    return s as FormStatus;
  }
  return 'draft';
}

function mapVersionStatus(raw: unknown): FormStatus {
  const s = String(raw ?? 'draft').toLowerCase();
  if (s === 'pending_review' || s === 'in_review') return 'in_review';
  if (s === 'published' || s === 'active') return 'active';
  if (s === 'inactive' || s === 'deactivated') return 'deactivated';
  if (s === 'archived') return 'archived';
  if (s === 'draft') return 'draft';
  return 'draft';
}

const DATA_FIELD_TYPES: DataField['type'][] = ['identifier', 'string', 'date', 'enum', 'object', 'image'];

function parseDataFieldType(raw: unknown): DataField['type'] {
  const t = String(raw ?? 'string').toLowerCase();
  return DATA_FIELD_TYPES.includes(t as DataField['type']) ? (t as DataField['type']) : 'string';
}

function parseRequired(raw: unknown): boolean {
  return raw === true || raw === 1 || raw === '1' || raw === 'true' || raw === 'True' || raw === 'required';
}

/** Reject header rows / corrupted rows from malformed API payloads. */
function isValidDataFieldName(name: string): boolean {
  const n = name.trim();
  if (n.length < 2) return false;
  if (/^field\s*name$/i.test(n)) return false;
  if (/field\s*name.*\btype\b.*\bnote\b/i.test(n)) return false;
  if (/^(type|note|required)$/i.test(n)) return false;
  return true;
}

export function mapDataField(raw: Record<string, unknown>): DataField | null {
  const name = String(
    raw['name'] ?? raw['field_name'] ?? raw['fieldName'] ?? raw['label'] ??
    raw['field_label'] ?? raw['display_name'] ?? raw['Field name'] ?? raw['field name'] ?? ''
  ).trim();

  if (!isValidDataFieldName(name)) return null;

  const id = String(raw['id'] ?? raw['field_id'] ?? raw['field_name'] ?? name)
    .replace(/\s+/g, '_')
    .toLowerCase();

  return {
    id: id || `df_${name.replace(/\W+/g, '_').toLowerCase()}`,
    name,
    type: parseDataFieldType(raw['type'] ?? raw['field_type'] ?? raw['Type']),
    required: parseRequired(raw['required'] ?? raw['is_required'] ?? raw['Required']),
    note: String(raw['note'] ?? raw['field_note'] ?? raw['Note'] ?? '').trim(),
  };
}

/** Normalize API data_fields (array, or occasional object shapes). */
export function normalizeDataFields(raw: unknown): DataField[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw
      .map(item => {
        if (item && typeof item === 'object' && !Array.isArray(item)) {
          return mapDataField(item as Record<string, unknown>);
        }
        return null;
      })
      .filter((f): f is DataField => f !== null);
  }
  if (typeof raw === 'object') {
    const o = raw as Record<string, unknown>;
    if (Array.isArray(o['items'])) return normalizeDataFields(o['items']);
    if (Array.isArray(o['fields'])) return normalizeDataFields(o['fields']);
    const single = mapDataField(o);
    return single ? [single] : [];
  }
  return [];
}

export function mapVersion(raw: Record<string, unknown>): ConsentVersion {
  return {
    version: String(raw['version'] ?? raw['version_number'] ?? ''),
    publishedAt: (raw['published_at'] ?? raw['publishedAt'] ?? null) as string | null,
    publishedBy: (raw['published_by'] ?? raw['publishedBy'] ?? null) as string | null,
    status: mapVersionStatus(raw['status']),
    title: String(raw['title'] ?? ''),
    description: String(raw['description'] ?? ''),
    purpose: String(raw['purpose'] ?? ''),
    legalBasis: (raw['legal_basis'] ?? raw['legalBasis'] ?? 'consent') as LegalBasis,
    retentionDays: Number(raw['retention_days'] ?? raw['retentionDays'] ?? 0),
    expiryDays: Number(raw['expiry_days'] ?? raw['expiryDays'] ?? 0),
    thirdParties: (raw['third_parties'] ?? raw['thirdParties'] ?? []) as string[],
    userRights: (raw['user_rights'] ?? raw['userRights'] ?? []) as UserRight[],
    dataFields: normalizeDataFields(raw['data_fields'] ?? raw['dataFields']),
    customBody: String(raw['custom_body'] ?? raw['customBody'] ?? ''),
  };
}

/** Build a display version when the versions API returns no rows yet. */
export function syntheticVersionFromForm(
  raw: Record<string, unknown>,
  form: Pick<ConsentForm, 'name' | 'purposeShort' | 'status'>
): ConsentVersion {
  const version = String(
    raw['draft_version'] ?? raw['draftVersion'] ?? raw['latest_version'] ?? raw['current_version'] ??
    raw['version_number'] ?? INITIAL_FORM_VERSION
  );
  return {
    version,
    publishedAt: null,
    publishedBy: null,
    status: form.status === 'active' ? 'active' : (form.status === 'in_review' ? 'in_review' : 'draft'),
    title: String(raw['title'] ?? form.name),
    description: String(raw['description'] ?? form.purposeShort),
    purpose: String(raw['purpose'] ?? form.purposeShort),
    legalBasis: (raw['legal_basis'] ?? raw['legalBasis'] ?? 'consent') as LegalBasis,
    retentionDays: Number(raw['retention_days'] ?? raw['retentionDays'] ?? 180),
    expiryDays: Number(raw['expiry_days'] ?? raw['expiryDays'] ?? 365),
    thirdParties: (raw['third_parties'] ?? raw['thirdParties'] ?? []) as string[],
    userRights: (raw['user_rights'] ?? raw['userRights'] ?? ['withdraw', 'access', 'delete']) as UserRight[],
    dataFields: normalizeDataFields(raw['data_fields'] ?? raw['dataFields']),
    customBody: String(raw['custom_body'] ?? raw['customBody'] ?? ''),
  };
}

/** Draft version from list/detail or versions list (`version_number`, not form `code`). */
export function inferDraftVersion(
  raw: Record<string, unknown>,
  status: FormStatus,
  activeVersion: string | null,
  versions: ConsentVersion[] = []
): string | null {
  const explicit =
    raw['draft_version'] ?? raw['draftVersion'] ?? raw['latest_version'] ??
    raw['pending_version'] ?? raw['current_version'];
  if (explicit != null && String(explicit)) return String(explicit);

  if (versions.length) {
    const pending = versions.find(v => v.status === 'draft' || v.status === 'in_review');
    if (pending?.version) return pending.version;
    if (!activeVersion && versions[0]?.version) return versions[0].version;
  }

  if ((status === 'draft' || status === 'in_review') && !activeVersion) {
    return INITIAL_FORM_VERSION;
  }
  return null;
}

/** Version path param for POST .../versions/{version}/publish (e.g. v1.0). */
export function resolvePublishVersion(form: ConsentForm): string | null {
  if (form.draftVersion) return form.draftVersion;
  const pending = form.versions.find(v => v.status === 'draft' || v.status === 'in_review');
  if (pending?.version) return pending.version;
  if ((form.status === 'draft' || form.status === 'in_review') && !form.activeVersion) {
    return INITIAL_FORM_VERSION;
  }
  return null;
}

export function mapForm(raw: Record<string, unknown>): ConsentForm {
  const consentsRaw = (raw['consents'] ?? raw['consent_stats'] ?? {}) as Record<string, unknown>;
  const status = mapFormStatus(raw['status']);
  const activeVersion = (
    raw['active_version'] ?? raw['activeVersion'] ?? raw['published_version'] ?? raw['publishedVersion'] ?? null
  ) as string | null;
  const versions = ((raw['versions'] ?? []) as Record<string, unknown>[]).map(mapVersion);
  const orgId = String(raw['org_id'] ?? raw['orgId'] ?? '');

  return {
    id: String(raw['id'] ?? raw['form_id'] ?? ''),
    name: String(raw['name'] ?? ''),
    code: String(raw['code'] ?? ''),
    orgId,
    org: String(raw['org_name'] ?? raw['org'] ?? orgId),
    owner: String(raw['owner_name'] ?? raw['owner_email'] ?? raw['owner'] ?? ''),
    purposeShort: String(raw['purpose_short'] ?? raw['purposeShort'] ?? raw['description'] ?? ''),
    activeVersion,
    draftVersion: inferDraftVersion(raw, status, activeVersion, versions),
    versions,
    status,
    updatedAt: String(raw['updated_at'] ?? raw['updatedAt'] ?? raw['created_at'] ?? new Date().toISOString()),
    consents: {
      granted: Number(consentsRaw['granted'] ?? raw['consent_granted'] ?? raw['consent_count'] ?? 0),
      withdrawn: Number(consentsRaw['withdrawn'] ?? 0),
      pending: Number(consentsRaw['pending'] ?? 0),
    },
    pendingReConsent: Number(raw['pending_re_consent'] ?? raw['pendingReConsent'] ?? 0),
  };
}

export function mapAuditEntry(raw: Record<string, unknown>): AuditEntry {
  return {
    id: String(raw['id'] ?? raw['audit_id'] ?? ''),
    ts: String(raw['ts'] ?? raw['timestamp'] ?? raw['created_at'] ?? ''),
    actor: String(raw['actor'] ?? raw['actor_id'] ?? ''),
    actorType: (raw['actor_type'] ?? raw['actorType'] ?? 'admin') as ActorType,
    action: (raw['action'] ?? 'create_draft') as AuditAction,
    target: String(raw['target'] ?? raw['form_id'] ?? ''),
    version: String(raw['version'] ?? ''),
    details: String(raw['details'] ?? raw['detail'] ?? ''),
  };
}

export function mapTrendPoint(raw: Record<string, unknown>): ConsentTrendPoint {
  return {
    date: String(raw['date'] ?? raw['day'] ?? ''),
    granted: Number(raw['granted'] ?? 0),
    withdrawn: Number(raw['withdrawn'] ?? 0),
  };
}

export function mapFormsByStatus(raw: unknown): FormsByStatus {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    active: Number(o['active'] ?? 0),
    draft: Number(o['draft'] ?? 0),
    in_review: Number(o['in_review'] ?? o['inReview'] ?? 0),
    deactivated: Number(o['deactivated'] ?? 0),
  };
}

export function mapUser(raw: Record<string, unknown>): ConsentUser {
  const name = String(raw['name'] ?? raw['full_name'] ?? raw['display_name'] ?? '');
  const initials = name.split(/\s+/).map(p => p[0]).join('').slice(0, 2).toUpperCase() || '??';
  return {
    id: String(raw['user_uuid'] ?? raw['id'] ?? raw['user_id'] ?? ''),
    name,
    email: String(raw['email'] ?? ''),
    phone: String(raw['phone'] ?? ''),
    initials,
    color: String(raw['color'] ?? '#4f46e5'),
    consentedTo: (raw['consented_to'] ?? raw['consentedTo'] ?? {}) as Record<string, string>,
  };
}

export function mapOrg(raw: Record<string, unknown>): Organisation {
  return {
    id: String(raw['id'] ?? raw['org_id'] ?? ''),
    name: String(raw['name'] ?? ''),
    short: String(raw['short_code'] ?? raw['short'] ?? raw['shortCode'] ?? ''),
    color: String(raw['color'] ?? '#4f46e5'),
    role: String(raw['role'] ?? 'data_fiduciary'),
    plan: String(raw['plan'] ?? 'free'),
  };
}
