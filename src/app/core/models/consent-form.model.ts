export type FormStatus = 'active' | 'draft' | 'in_review' | 'deactivated' | 'archived';
export type LegalBasis = 'consent' | 'contract' | 'legal_obligation' | 'legitimate_interest' | 'vital_interest';
export type VersionStrategy = 'force_reconsent' | 'invalidate' | 'silent_minor';
export type DataFieldType = 'identifier' | 'string' | 'date' | 'enum' | 'object' | 'image';
export type UserRight = 'withdraw' | 'access' | 'delete' | 'portability' | 'correction';

export interface DataField {
  id: string;
  name: string;
  type: DataFieldType;
  required: boolean;
  note: string;
}

export interface ConsentVersion {
  version: string;
  publishedAt: string | null;
  publishedBy: string | null;
  status: FormStatus;
  title: string;
  description: string;
  purpose: string;
  legalBasis: LegalBasis;
  retentionDays: number;
  expiryDays: number;
  thirdParties: string[];
  userRights: UserRight[];
  dataFields: DataField[];
  customBody: string;
}

export interface ConsentFormStats {
  granted: number;
  withdrawn: number;
  pending: number;
}

export interface ConsentForm {
  id: string;
  name: string;
  code: string;
  orgId: string;
  org: string;
  owner: string;
  purposeShort: string;
  activeVersion: string | null;
  draftVersion: string | null;
  versions: ConsentVersion[];
  status: FormStatus;
  updatedAt: string;
  consents: ConsentFormStats;
  pendingReConsent: number;
}

export interface ConsentDraft {
  name: string;
  code: string;
  orgId: string;
  description: string;
  purpose: string;
  dataFields: DataField[];
  legalBasis: LegalBasis;
  retentionDays: number;
  expiryDays: number;
  thirdParties: string[];
  userRights: UserRight[];
  customBody: string;
  versionStrategy: VersionStrategy;
}

export interface ValidationResult {
  errors: Record<string, string>;
  warnings: Record<string, string>;
}
