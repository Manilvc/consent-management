import { Component, ChangeDetectionStrategy, inject, signal, computed } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { NgClass } from '@angular/common';
import { ConsentDataService } from '../../core/services/consent-data.service';
import { ConsentForm } from '../../core/models';
import { RelativeTimePipe } from '../../shared/pipes/relative-time.pipe';
import { FormatNumberPipe } from '../../shared/pipes/format-number.pipe';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, NgClass, RelativeTimePipe, FormatNumberPipe],
  template: `
    <div class="page">
      @if (data.loading()) {
        <div class="banner" style="margin-bottom:16px">
          <span class="muted">Loading consent forms from API…</span>
        </div>
      }
      @if (data.error()) {
        <div class="banner warn" style="margin-bottom:16px">
          {{ data.error() }}
          <button class="btn sm" style="margin-left:12px" (click)="data.loadAll()">Retry</button>
        </div>
      }
      <div class="page-header">
        <div>
          <h1 class="page-title">Consent Forms</h1>
          <p class="page-subtitle">All consent contracts owned by your organisation. Versioning, publish state and citizen acceptance are tracked per form.</p>
        </div>
        <div class="row">
          <button class="btn">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" style="width:14px;height:14px"><path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M4 21h16"/></svg>
            Export
          </button>
          <button class="btn primary" (click)="router.navigate(['/forms/new'])">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="width:14px;height:14px"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
            New consent form
          </button>
        </div>
      </div>

      <!-- Stats -->
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:16px">
        <div class="stat">
          <div class="stat-label">Active forms</div>
          <div class="stat-value">{{ stats().activeForms }}</div>
          <div class="stat-delta"><span class="muted">{{ stats().draftForms }} drafts · {{ stats().inReviewForms }} in review</span></div>
        </div>
        <div class="stat">
          <div class="stat-label">Total consents granted</div>
          <div class="stat-value">{{ stats().totalConsents | formatNumber }}</div>
          <div class="stat-delta up"><span>▲ +8.4%</span> <span class="muted">last 30 days</span></div>
        </div>
        <div class="stat">
          <div class="stat-label">Pending re-consent</div>
          <div class="stat-value">{{ stats().pending | formatNumber }}</div>
          <div class="stat-delta" [class.down]="stats().pending > 0"><span>{{ stats().pending > 0 ? '▼' : '' }} v2.1 → users on v1/v2</span></div>
        </div>
        <div class="stat">
          <div class="stat-label">Withdrawals</div>
          <div class="stat-value">{{ stats().withdrawn | formatNumber }}</div>
          <div class="stat-delta"><span class="muted">0.6% of granted · lifetime</span></div>
        </div>
      </div>

      <!-- Filters -->
      <div class="row" style="margin-bottom:10px;gap:6px;flex-wrap:wrap">
        @for (s of STATUS_FILTERS; track s.id) {
          <div class="chip" [class.active]="statusFilter() === s.id" (click)="statusFilter.set(s.id)">
            {{ s.label }}
            <span class="mono" style="opacity:.7">{{ counts()[s.id] }}</span>
          </div>
        }
        <div style="flex:1"></div>
        <div class="chip">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" class="ic"><path d="M3 5h18l-7 9v6l-4-2v-4L3 5z"/></svg>
          Owner: Anyone
        </div>
        <div class="chip">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" class="ic"><path d="M3 5h18l-7 9v6l-4-2v-4L3 5z"/></svg>
          Updated: 30 days
        </div>
        <select class="select" style="width:160px;height:26px" [(ngModel)]="sortByValue" (ngModelChange)="sortBy.set($event)">
          <option value="updatedAt">Recently updated</option>
          <option value="name">Name (A–Z)</option>
        </select>
      </div>

      <!-- Table -->
      <div class="table-wrap">
        <div class="table-toolbar">
          <span class="cb"></span>
          <span class="muted" style="font-size:12px">{{ filtered().length }} forms</span>
          <div style="flex:1"></div>
          <button class="btn sm">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" style="width:14px;height:14px"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/></svg>
            Bulk version action
          </button>
        </div>
        <table class="table">
          <thead>
            <tr>
              <th style="width:30px"></th>
              <th>Form name</th>
              <th style="width:130px">Code</th>
              <th style="width:120px">Active version</th>
              <th style="width:110px">Status</th>
              <th style="width:130px">Owner</th>
              <th style="width:160px;text-align:right">Consents granted</th>
              <th style="width:150px;text-align:right">Pending re-consent</th>
              <th style="width:120px">Updated</th>
              <th style="width:80px"></th>
            </tr>
          </thead>
          <tbody>
            @for (f of filtered(); track f.id) {
              <tr class="clickable" (click)="router.navigate(['/forms', f.id])">
                <td><span class="cb"></span></td>
                <td>
                  <div style="display:flex;flex-direction:column">
                    <span class="fw-500">{{ f.name }}</span>
                    <span class="muted" style="font-size:11.5px;margin-top:1px">{{ f.purposeShort }}</span>
                  </div>
                </td>
                <td><span class="mono subtle" style="font-size:11.5px">{{ f.code }}</span></td>
                <td>
                  @if (f.activeVersion) {
                    <span class="row" style="gap:6px">
                      <span class="mono fw-500" style="font-size:12px">{{ f.activeVersion }}</span>
                      @if (f.draftVersion) {
                        <span class="mono subtle" style="font-size:11px">→ {{ f.draftVersion }}</span>
                      }
                    </span>
                  } @else if (f.draftVersion) {
                    <span class="mono subtle">— draft {{ f.draftVersion }}</span>
                  } @else if (f.status === 'draft' || f.status === 'in_review') {
                    <span class="mono subtle">— draft</span>
                  } @else {
                    <span class="mono subtle">—</span>
                  }
                </td>
                <td><span class="pill" [ngClass]="pillClass(f.status)"><span class="dot"></span>{{ pillLabel(f.status) }}</span></td>
                <td>
                  <span class="row" style="gap:6px">
                    <span class="avatar" style="background:#5b6270;width:20px;height:20px;font-size:9px">{{ ownerInitials(f.owner) }}</span>
                    <span class="muted" style="font-size:12px">{{ ownerName(f.owner) }}</span>
                  </span>
                </td>
                <td class="text-right mono" style="font-size:12.5px">{{ f.consents.granted | formatNumber }}</td>
                <td class="text-right">
                  @if (f.pendingReConsent > 0) {
                    <span class="pill warn"><span class="dot"></span>{{ f.pendingReConsent | formatNumber }} pending</span>
                  } @else {
                    <span class="subtle mono" style="font-size:12px">—</span>
                  }
                </td>
                <td class="muted" style="font-size:12px">{{ f.updatedAt | relativeTime }}</td>
                <td class="row-actions">
                  <span class="row" style="gap:2px;justify-content:flex-end">
                    <button class="btn ghost icon" (click)="$event.stopPropagation();router.navigate(['/forms', f.id])">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" style="width:14px;height:14px"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>
                    </button>
                    <button class="btn ghost icon" (click)="$event.stopPropagation()">
                      <svg viewBox="0 0 24 24" fill="currentColor" style="width:14px;height:14px"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>
                    </button>
                  </span>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      <!-- Pending re-consent banner -->
      @if (stats().pending > 0) {
        <div style="margin-top:18px">
          <div class="banner warn">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="ic"><path d="M12 3l10 18H2L12 3z"/><path d="M12 10v5"/><circle cx="12" cy="18" r="0.8" fill="currentColor"/></svg>
            <div style="flex:1">
              <strong>{{ stats().pending | formatNumber }} users still on an older Aadhaar consent version</strong>
              <div style="margin-top:2px">DigiLocker publishes v2.1 of <strong>Aadhaar Verification Consent</strong>. Users on v1.0 and v2.0 keep their existing consent valid until they re-accept v2.1. New users only see v2.1.</div>
            </div>
            <button class="btn sm" (click)="router.navigate(['/forms/f_aadhaar'])">Review</button>
          </div>
        </div>
      }
    </div>
  `
})
export class DashboardComponent {
  readonly router = inject(Router);
  readonly data = inject(ConsentDataService);

  readonly statusFilter = signal('all');
  readonly sortBy = signal('updatedAt');
  sortByValue = 'updatedAt';

  readonly STATUS_FILTERS = [
    { id: 'all', label: 'All' },
    { id: 'active', label: 'Active' },
    { id: 'in_review', label: 'In Review' },
    { id: 'draft', label: 'Draft' },
    { id: 'deactivated', label: 'Deactivated' },
  ];

  readonly counts = computed(() => {
    const m: Record<string, number> = Object.fromEntries(
      this.STATUS_FILTERS.map(s => [s.id, 0])
    );
    m['all'] = this.data.forms().length;
    for (const f of this.data.forms()) {
      m[f.status] = (m[f.status] ?? 0) + 1;
    }
    return m;
  });

  readonly stats = computed(() => this.data.getFormStats());

  readonly filtered = computed<ConsentForm[]>(() => {
    let forms = this.data.forms();
    if (this.statusFilter() !== 'all') {
      forms = forms.filter(f => f.status === this.statusFilter());
    }
    return [...forms].sort((a, b) =>
      this.sortBy() === 'updatedAt'
        ? new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        : a.name.localeCompare(b.name)
    );
  });

  pillClass(status: string): string {
    const map: Record<string, string> = {
      active: 'active', draft: 'draft', in_review: 'review',
      deactivated: 'deact', archived: 'archive'
    };
    return map[status] || 'draft';
  }

  pillLabel(status: string): string {
    const map: Record<string, string> = {
      active: 'Active', draft: 'Draft', in_review: 'In Review',
      deactivated: 'Deactivated', archived: 'Archived'
    };
    return map[status] || status;
  }

  ownerInitials(owner: string): string {
    return owner.replace('admin_', '').slice(0, 2).toUpperCase();
  }

  ownerName(owner: string): string {
    const n = owner.replace('admin_', '');
    return n.charAt(0).toUpperCase() + n.slice(1);
  }
}
