// Auth
export interface TokenRequest { grant_type: string; username?: string | null; password?: string | null; otp?: string | null; client_id?: string | null; client_secret?: string | null; }
export interface TokenResponse { access_token: string; refresh_token: string; token_type: string; expires_in: number; scope?: string; }
export interface RefreshRequest { refresh_token: string; }
export interface RevokeRequest { token: string; token_type_hint?: string | null; }
export interface IntrospectRequest { token: string; }
export interface RegisterRequest { full_name: string; email: string; phone?: string | null; password: string; date_of_birth?: string | null; }
export interface BootstrapRequest { name: string; email: string; password: string; }

// Orgs
export interface OrgCreateRequest { name: string; code: string; country?: string; state?: string; dpo_name: string; dpo_email: string; dpo_phone?: string | null; industry?: string; website?: string | null; }
export interface OrgUpdateRequest { name?: string | null; dpo_name?: string | null; dpo_email?: string | null; dpo_phone?: string | null; plan?: string | null; color?: string | null; }

// Users
export interface DpdpUserCreateRequest { org_id?: string | null; role?: string; name?: string; full_name?: string; email: string; phone?: string | null; password: string; }
export interface ErasureRequest { reason: string; include_consents?: boolean; include_audit_trail?: boolean; request_id?: string | null; }
export interface PortabilityRequest { format?: string; include_audit_trail?: boolean; include_consent_receipts?: boolean; }
export interface NomineeCreateRequest { nominee_name: string; nominee_email: string; nominee_phone?: string | null; relationship?: string; legal_document_url?: string | null; }

// Forms
export interface CreateFormRequest { name: string; code: string; org_id: string; owner: string; purpose_short: string; purpose: string; description?: string | null; legal_basis: string; retention_days: number; expiry_days: number; third_parties?: string[] | null; user_rights?: string[] | null; data_fields?: Record<string, unknown>[] | null; }
export interface UpdateFormRequest { owner?: string | null; purpose_short?: string | null; }
export interface DeactivateFormRequest { reason: string; revoke_existing_consents?: boolean; notify_dpo?: boolean; }

// Form Versions (flow guide + legacy OpenAPI fields)
export interface CreateVersionRequest {
  version_number: string;
  changelog?: string | null;
  data_fields?: Record<string, unknown>[] | null;
  title?: string | null;
  description?: string | null;
  purpose?: string | null;
  legal_basis?: string | null;
  retention_days?: number | null;
  expiry_days?: number | null;
  third_parties?: string[] | null;
  user_rights?: string[] | null;
  custom_body?: string | null;
  reviewer_note?: string | null;
}
export interface UpdateVersionRequest { title?: string | null; description?: string | null; purpose?: string | null; legal_basis?: string | null; retention_days?: number | null; expiry_days?: number | null; third_parties?: string[] | null; user_rights?: string[] | null; data_fields?: Record<string, unknown>[] | null; custom_body?: string | null; }
export interface SubmitVersionRequest { reviewer_notes?: string | null; reviewer_note?: string | null; }
export interface PublishVersionRequest {
  reviewer_sign_off: string;
  review_note?: string | null;
  approved?: boolean;
  dpo_comments?: string | null;
  published_at?: string | null;
}
export interface RollbackVersionRequest { rollback_reason: string; reason?: string; }

// Consents
export interface CheckConsentRequest { user_id: string; form_id: string; version?: string; }
export interface GrantConsentRequest { user_id: string; form_id: string; version: string; optional_fields?: string[] | null; channel?: string; user_agent?: string | null; ip_address?: string | null; }
export interface WithdrawConsentRequest { reason?: string | null; channel?: string; }
export interface DeclineConsentRequest { user_id: string; form_id: string; version: string; channel?: string; }

// Reconsent
export interface ReconsentNotifyRequest { form_id: string; version: string; user_ids?: string[] | null; notification_channels?: string[]; channel?: string; expiry_days?: number; }
export interface BulkRevokeRequest { form_id: string; older_than: string; dry_run?: boolean; }

// Audit
export interface AuditExportRequest { form_id?: string | null; from_date?: string | null; to_date?: string | null; format?: string; filters?: Record<string, unknown>; }

// Notifications
export interface ExpiryReminderRequest { days_until_expiry?: number; within_days?: number; form_ids?: string[]; form_id?: string; channels?: string[]; channel?: string; test_mode?: boolean; }
export interface TestNotificationRequest { form_id: string; notification_type?: string; template?: string; recipient_email?: string; user_id?: string; version?: string; }

// Pagination wrapper
export interface PagedResponse<T> { items: T[]; total: number; page: number; limit: number; pages?: number; }
