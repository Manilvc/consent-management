// Auth
export interface TokenRequest { grant_type: string; username?: string | null; password?: string | null; otp?: string | null; client_id?: string | null; client_secret?: string | null; }
export interface TokenResponse { access_token: string; refresh_token: string; token_type: string; expires_in: number; scope?: string; }
export interface RefreshRequest { refresh_token: string; }
export interface RevokeRequest { token: string; token_type_hint?: string | null; }
export interface IntrospectRequest { token: string; }
export interface RegisterRequest { name: string; email: string; phone?: string | null; password: string; }
export interface BootstrapRequest { name: string; email: string; password: string; }

// Orgs
export interface OrgCreateRequest { name: string; short_code: string; dpo_name: string; dpo_email: string; color?: string | null; role?: string; plan?: string; dpdp_reg_id?: string | null; }
export interface OrgUpdateRequest { name?: string | null; dpo_name?: string | null; dpo_email?: string | null; plan?: string | null; color?: string | null; webhook_url?: string | null; }

// Org API Keys
export interface CreateApiKeyRequest { label: string; expires_at?: string | null; }

// Users
export interface DpdpUserCreateRequest { org_id?: string | null; role?: string; name: string; email: string; phone?: string | null; password: string; }
export interface ErasureRequest { reason: string; request_id?: string | null; }
export interface PortabilityRequest { format?: string; }
export interface NomineeCreateRequest { nominee_name: string; nominee_email: string; nominee_phone?: string | null; }

// Forms
export interface CreateFormRequest { name: string; code: string; org_id: string; owner: string; purpose_short: string; purpose: string; description?: string | null; legal_basis: string; retention_days: number; expiry_days: number; third_parties?: string[] | null; user_rights?: string[] | null; data_fields?: Record<string, unknown>[] | null; }
export interface UpdateFormRequest { owner?: string | null; purpose_short?: string | null; }
export interface DeactivateFormRequest { reason: string; notify_dpo?: boolean; }

// Form Versions
export interface CreateVersionRequest {
  title: string;
  purpose: string;
  legal_basis: string;
  retention_days: number;
  expiry_days: number;
  description?: string | null;
  third_parties?: string[] | null;
  user_rights?: string[] | null;
  data_fields?: Record<string, unknown>[] | null;
  custom_body?: string | null;
  reviewer_note?: string | null;
  /** Sent for legacy compat; ignored by the API. */
  version_number?: string;
  /** Sent for legacy compat; ignored by the API. */
  changelog?: string | null;
}
export interface UpdateVersionRequest { title?: string | null; description?: string | null; purpose?: string | null; legal_basis?: string | null; retention_days?: number | null; expiry_days?: number | null; third_parties?: string[] | null; user_rights?: string[] | null; data_fields?: Record<string, unknown>[] | null; custom_body?: string | null; }
export interface SubmitVersionRequest { reviewer_note?: string | null; }
export interface PublishVersionRequest { reviewer_sign_off: string; review_note?: string | null; }
export interface RollbackVersionRequest { reason: string; }

// Consents
export interface CheckConsentRequest { user_id: string; form_id: string; version?: string; }
export interface GrantConsentRequest { user_id: string; form_id: string; version: string; optional_fields?: string[] | null; channel?: string; user_agent?: string | null; ip_address?: string | null; }
export interface WithdrawConsentRequest { reason?: string | null; channel?: string; }
export interface DeclineConsentRequest { user_id: string; form_id: string; version: string; channel?: string; }

// Public Consent (X-API-Key authenticated)
export interface PublicGrantConsentRequest { external_user_id: string; form_id: string; version: string; optional_fields?: string[] | null; channel?: string; user_agent?: string | null; ip_address?: string | null; }
export interface PublicReconsentRequest { external_user_id: string; form_id: string; new_version: string; optional_fields?: string[] | null; channel?: string; user_agent?: string | null; ip_address?: string | null; }
export interface PublicWithdrawConsentRequest { reason?: string | null; channel?: string; }

// Reconsent
export interface ReconsentNotifyRequest { form_id: string; version: string; user_ids?: string[] | null; channel?: string; }
export interface BulkRevokeRequest { form_id: string; older_than: string; dry_run?: boolean; }

// Audit
export interface AuditExportRequest { form_id?: string | null; from_date?: string | null; to_date?: string | null; format?: string; }

// Notifications
export interface ExpiryReminderRequest { form_id: string; within_days: number; channel?: string; }
export interface TestNotificationRequest { user_id: string; template: string; form_id: string; version: string; }

// Pagination wrapper
export interface PagedResponse<T> { items: T[]; total: number; page: number; limit: number; pages?: number; }
