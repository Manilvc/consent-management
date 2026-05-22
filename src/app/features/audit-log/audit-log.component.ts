import { Component, ChangeDetectionStrategy, inject, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgClass } from '@angular/common';
import { ConsentDataService } from '../../core/services/consent-data.service';
import { AuditEntry, ActorType } from '../../core/models';
import { RelativeTimePipe } from '../../shared/pipes/relative-time.pipe';

@Component({
  selector: 'app-audit-log',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, NgClass, RelativeTimePipe],
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h1 class="page-title">Audit Log</h1>
          <p class="page-subtitle">Immutable record of all admin actions and user consent events. Retained for 7 years per DPDP Act §12.</p>
        </div>
        <div class="row">
          <button class="btn sm" (click)="exportCsv()">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" style="width:14px;height:14px"><path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M4 21h16"/></svg>
            Export CSV
          </button>
        </div>
      </div>

      <!-- Stats -->
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:16px">
        <div class="stat">
          <div class="stat-label">Total entries</div>
          <div class="stat-value">{{ data.audit().length }}</div>
          <div class="stat-delta"><span class="muted">All time</span></div>
        </div>
        <div class="stat">
          <div class="stat-label">Admin actions</div>
          <div class="stat-value">{{ adminCount() }}</div>
          <div class="stat-delta"><span class="muted">Last 30 days</span></div>
        </div>
        <div class="stat">
          <div class="stat-label">User events</div>
          <div class="stat-value">{{ userCount() }}</div>
          <div class="stat-delta"><span class="muted">Consents + withdrawals</span></div>
        </div>
        <div class="stat">
          <div class="stat-label">System events</div>
          <div class="stat-value">{{ systemCount() }}</div>
          <div class="stat-delta"><span class="muted">Expiry, auto-revoke</span></div>
        </div>
      </div>

      <!-- Filters -->
      <div class="row" style="margin-bottom:10px;gap:6px;flex-wrap:wrap">
        @for (f of ACTOR_FILTERS; track f.id) {
          <div class="chip" [class.active]="actorFilter() === f.id" (click)="actorFilter.set(f.id)">
            {{ f.label }}
            <span class="mono" style="opacity:.7">{{ filterCount(f.id) }}</span>
          </div>
        }
        <div style="flex:1"></div>
        <div class="row" style="gap:6px;align-items:center">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" style="width:14px;height:14px;color:var(--fg-muted)"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>
          <input class="input" style="width:220px;height:28px" placeholder="Search actor, form, details…"
                 [ngModel]="searchQuery()" (ngModelChange)="searchQuery.set($event)"/>
        </div>
        <select class="select" style="width:160px;height:28px" [ngModel]="actionFilter()" (ngModelChange)="actionFilter.set($event)">
          <option value="all">All actions</option>
          @for (a of ACTION_OPTIONS; track a.value) {
            <option [value]="a.value">{{ a.label }}</option>
          }
        </select>
      </div>

      <!-- Table -->
      <div class="table-wrap">
        <div class="table-toolbar">
          <span class="muted" style="font-size:12px">{{ filtered().length }} entries</span>
          <div style="flex:1"></div>
          @if (filtered().length < data.audit().length) {
            <span class="muted" style="font-size:12px">Filtered from {{ data.audit().length }} total</span>
          }
        </div>
        <table class="table">
          <thead>
            <tr>
              <th style="width:150px">Time</th>
              <th style="width:130px">Actor</th>
              <th style="width:80px">Type</th>
              <th style="width:140px">Action</th>
              <th style="width:180px">Form</th>
              <th style="width:80px">Version</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            @for (e of filtered(); track e.id) {
              <tr>
                <td class="muted mono" style="font-size:11.5px">{{ e.ts | relativeTime }}</td>
                <td>
                  <div class="row" style="gap:6px;align-items:center">
                    <span class="avatar" [style.background]="actorBg(e.actorType)" style="width:20px;height:20px;font-size:9px">{{ actorInitials(e.actor) }}</span>
                    <span style="font-size:12px">{{ actorLabel(e.actor) }}</span>
                  </div>
                </td>
                <td>
                  <span class="pill" [ngClass]="actorPillClass(e.actorType)" style="font-size:10.5px">{{ e.actorType }}</span>
                </td>
                <td>
                  <span class="pill" [ngClass]="actionPillClass(e.action)" style="font-size:10.5px"><span class="dot"></span>{{ actionLabel(e.action) }}</span>
                </td>
                <td>
                  <span class="mono subtle" style="font-size:11.5px">{{ formName(e.target) }}</span>
                </td>
                <td><span class="mono subtle" style="font-size:11.5px">{{ e.version }}</span></td>
                <td class="muted" style="font-size:12px">{{ e.details }}</td>
              </tr>
            }
            @empty {
              <tr>
                <td colspan="7" style="text-align:center;padding:32px;color:var(--fg-muted)">No entries match your filters.</td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      <!-- DPDP notice -->
      <div class="banner info" style="margin-top:16px">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="ic"><circle cx="12" cy="12" r="9"/><path d="M12 8v5"/><circle cx="12" cy="16" r="0.8" fill="currentColor"/></svg>
        <div>
          <strong>DPDP Act 2023 — §12 Audit Retention</strong>
          <div style="margin-top:2px;font-size:12px">All consent grant, withdrawal and admin events are stored immutably for 7 years. Records cannot be deleted from this interface.</div>
        </div>
      </div>
    </div>
  `
})
export class AuditLogComponent {
  readonly data = inject(ConsentDataService);

  readonly actorFilter = signal<string>('all');
  readonly actionFilter = signal<string>('all');
  readonly searchQuery = signal('');

  readonly ACTOR_FILTERS = [
    { id: 'all', label: 'All' },
    { id: 'admin', label: 'Admin' },
    { id: 'user', label: 'User' },
    { id: 'system', label: 'System' },
  ];

  readonly ACTION_OPTIONS = [
    { value: 'consent_granted',   label: 'Consent granted' },
    { value: 'consent_withdrawn', label: 'Consent withdrawn' },
    { value: 'publish_request',   label: 'Publish request' },
    { value: 'activate',          label: 'Activated' },
    { value: 'deactivate',        label: 'Deactivated' },
    { value: 'create_draft',      label: 'Draft created' },
    { value: 'edit_draft',        label: 'Draft edited' },
    { value: 'reconsent_pending', label: 'Re-consent pending' },
    { value: 'expiry_reminder',   label: 'Expiry reminder' },
  ];

  readonly adminCount = computed(() => this.data.audit().filter(e => e.actorType === 'admin').length);
  readonly userCount = computed(() => this.data.audit().filter(e => e.actorType === 'user').length);
  readonly systemCount = computed(() => this.data.audit().filter(e => e.actorType === 'system').length);

  filterCount(id: string): number {
    if (id === 'all') return this.data.audit().length;
    return this.data.audit().filter(e => e.actorType === id).length;
  }

  readonly filtered = computed<AuditEntry[]>(() => {
    let entries = this.data.audit();
    if (this.actorFilter() !== 'all') {
      entries = entries.filter(e => e.actorType === this.actorFilter());
    }
    if (this.actionFilter() !== 'all') {
      entries = entries.filter(e => e.action === this.actionFilter());
    }
    const q = this.searchQuery().toLowerCase().trim();
    if (q) {
      entries = entries.filter(e =>
        e.actor.includes(q) || e.target.includes(q) ||
        e.details.toLowerCase().includes(q) || e.action.includes(q)
      );
    }
    return entries;
  });

  formName(target: string): string {
    const f = this.data.forms().find(form => form.id === target);
    return f ? f.code : target;
  }

  actorBg(type: ActorType): string {
    return type === 'admin' ? '#4f46e5' : type === 'user' ? '#0ea5a4' : '#6b7280';
  }

  actorInitials(actor: string): string {
    if (actor === 'system') return 'SY';
    return actor.replace(/^(admin_|u_)/, '').slice(0, 2).toUpperCase();
  }

  actorLabel(actor: string): string {
    if (actor === 'system') return 'System';
    const n = actor.replace(/^(admin_|u_)/, '');
    return n.charAt(0).toUpperCase() + n.slice(1);
  }

  actorPillClass(type: ActorType): string {
    return type === 'admin' ? 'review' : type === 'user' ? 'active' : 'draft';
  }

  actionLabel(action: string): string {
    const m: Record<string, string> = {
      consent_granted: 'Granted', consent_withdrawn: 'Withdrawn',
      publish_request: 'Publish req.', activate: 'Activated',
      deactivate: 'Deactivated', create_draft: 'Draft created',
      edit_draft: 'Draft edited', reconsent_pending: 'Re-consent',
      expiry_reminder: 'Expiry',
    };
    return m[action] || action;
  }

  actionPillClass(action: string): string {
    const m: Record<string, string> = {
      consent_granted: 'active', consent_withdrawn: 'warn',
      deactivate: 'deact', activate: 'active',
      publish_request: 'review', create_draft: 'draft', edit_draft: 'draft',
      reconsent_pending: 'warn', expiry_reminder: 'warn',
    };
    return m[action] || 'draft';
  }

  exportCsv(): void {
    const header = 'id,ts,actor,actorType,action,target,version,details';
    const rows = this.data.audit().map(e =>
      [e.id, e.ts, e.actor, e.actorType, e.action, e.target, e.version, `"${e.details}"`].join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'audit-log.csv'; a.click();
    URL.revokeObjectURL(url);
  }
}
