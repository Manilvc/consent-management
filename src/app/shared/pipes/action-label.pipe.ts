import { Pipe, PipeTransform } from '@angular/core';
import { AuditAction } from '../../core/models';

const LABELS: Record<AuditAction, string> = {
  consent_granted:   'Consent granted',
  consent_withdrawn: 'Consent withdrawn',
  publish_request:   'Submitted for review',
  activate:          'Form activated',
  deactivate:        'Form deactivated',
  create_draft:      'Draft created',
  edit_draft:        'Draft edited',
  reconsent_pending: 'Re-consent required',
  expiry_reminder:   'Expiry reminder sent',
};

const COLORS: Record<AuditAction, string> = {
  consent_granted:   'var(--status-active-fg)',
  consent_withdrawn: 'var(--status-deact-fg)',
  publish_request:   'var(--status-review-fg)',
  activate:          'var(--status-active-fg)',
  deactivate:        'var(--status-deact-fg)',
  create_draft:      'var(--status-draft-fg)',
  edit_draft:        'var(--status-draft-fg)',
  reconsent_pending: 'var(--status-warn-fg)',
  expiry_reminder:   'var(--status-warn-fg)',
};

@Pipe({ name: 'actionLabel', standalone: true, pure: true })
export class ActionLabelPipe implements PipeTransform {
  transform(action: AuditAction, type: 'label' | 'color' = 'label'): string {
    if (type === 'color') return COLORS[action] ?? 'var(--fg-default)';
    return LABELS[action] ?? action;
  }
}
