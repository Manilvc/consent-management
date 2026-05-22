export type ActorType = 'admin' | 'user' | 'system';
export type AuditAction =
  | 'consent_granted'
  | 'consent_withdrawn'
  | 'publish_request'
  | 'activate'
  | 'deactivate'
  | 'create_draft'
  | 'edit_draft'
  | 'reconsent_pending'
  | 'expiry_reminder';

export interface AuditEntry {
  id: string;
  ts: string;
  actor: string;
  actorType: ActorType;
  action: AuditAction;
  target: string;
  version: string;
  details: string;
}
