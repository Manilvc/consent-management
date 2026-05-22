import { Component, ChangeDetectionStrategy, inject, signal, computed, OnInit, effect } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { NgClass, TitleCasePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { ConsentDataService } from '../../core/services/consent-data.service';
import { FormVersionService } from '../../core/services/form-version.service';
import { ConsentForm, ConsentVersion } from '../../core/models';
import { formatApiErrorMessage, resolvePublishVersion } from '../../core/utils/api-mapper';
import { RelativeTimePipe } from '../../shared/pipes/relative-time.pipe';
import { FormatNumberPipe } from '../../shared/pipes/format-number.pipe';

type Tab = 'overview' | 'preview' | 'versions' | 'compare' | 'audit' | 'settings';

@Component({
  selector: 'app-form-detail',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgClass, TitleCasePipe, FormsModule, RelativeTimePipe, FormatNumberPipe],
  template: `
    @if (loading()) {
      <div class="page">
        <div class="empty" style="min-height:280px">
          <div class="muted">Loading form details…</div>
        </div>
      </div>
    } @else if (form()) {
      <div class="page">
        <!-- Header -->
        <div class="page-header" style="align-items:flex-start">
          <div style="flex:1;min-width:0">
            <div class="row" style="gap:8px;margin-bottom:4px;align-items:center">
              <span class="pill" [ngClass]="pillClass(form()!.status)"><span class="dot"></span>{{ pillLabel(form()!.status) }}</span>
              <span class="mono subtle" style="font-size:11.5px">{{ form()!.code }}</span>
            </div>
            <h1 class="page-title" style="margin:0 0 4px">{{ form()!.name }}</h1>
            <p class="page-subtitle" style="margin:0">{{ form()!.purposeShort }}</p>
          </div>
          <div class="row" style="gap:8px;flex-shrink:0;align-items:center">
            @if (form()!.status === 'draft' || form()!.status === 'in_review') {
              <button class="btn sm" (click)="router.navigate(['/forms', form()!.id, 'edit'])">Edit draft</button>
            }
            @if (form()!.status === 'active') {
              <button class="btn sm danger" (click)="showDeactivate.set(true)">Deactivate</button>
            }
            @if (form()!.status === 'deactivated') {
              <button class="btn sm" (click)="showActivate.set(true)">Re-activate</button>
            }
            @if (canPublish()) {
              <button class="btn primary sm" (click)="openPublishModal()">Publish {{ publishVersion() }}</button>
            } @else if (form()!.status === 'active') {
              <button class="btn sm" (click)="router.navigate(['/forms/new'])">New version</button>
            }
          </div>
        </div>

        <!-- Stats row -->
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:16px">
          <div class="stat">
            <div class="stat-label">Consents granted</div>
            <div class="stat-value">{{ form()!.consents.granted | formatNumber }}</div>
            <div class="stat-delta">
              @if (form()!.consents.granted > 0) {
                <span class="muted">Lifetime total</span>
              } @else {
                <span class="muted">No grants yet</span>
              }
            </div>
          </div>
          <div class="stat">
            <div class="stat-label">Pending re-consent</div>
            <div class="stat-value">{{ form()!.pendingReConsent | formatNumber }}</div>
            <div class="stat-delta" [class.down]="form()!.pendingReConsent > 0">
              {{ form()!.pendingReConsent > 0 ? 'Users on older version' : 'All current' }}
            </div>
          </div>
          <div class="stat">
            <div class="stat-label">Withdrawals</div>
            <div class="stat-value">{{ form()!.consents.withdrawn | formatNumber }}</div>
            <div class="stat-delta"><span class="muted">{{ withdrawalRate() }}% of granted</span></div>
          </div>
        </div>

        <!-- Tabs -->
        <div class="tabs" style="margin-bottom:16px">
          @for (t of TABS; track t.id) {
            <div class="tab" [class.active]="activeTab() === t.id" (click)="activeTab.set(t.id)">{{ t.label }}</div>
          }
        </div>

        <!-- Overview Tab -->
        @if (activeTab() === 'overview') {
          <div class="detail-layout">
            <div class="detail-main">

              @if (displayVersion()) {
                <div class="card card-pad">
                  <div class="row" style="justify-content:space-between;align-items:center;margin-bottom:12px">
                    <div class="sect-title" style="margin:0;border:0;padding:0">{{ versionCardTitle() }}</div>
                    <span class="pill" [ngClass]="pillClass(displayVersion()!.status)">
                      <span class="dot"></span>{{ pillLabel(displayVersion()!.status) }}
                    </span>
                  </div>
                  <div class="detail-meta-grid">
                    <div class="detail-kv">
                      <div class="kv-label">Title</div>
                      <div class="kv-value fw-500">{{ displayVersion()!.title }}</div>
                    </div>
                    <div class="detail-kv">
                      <div class="kv-label">Legal basis</div>
                      <div class="kv-value">{{ legalBasisLabel(displayVersion()!.legalBasis) }}</div>
                    </div>
                    <div class="detail-kv span-full">
                      <div class="kv-label">Purpose</div>
                      <div class="kv-value purpose">{{ displayVersion()!.purpose }}</div>
                    </div>
                    <div class="detail-kv">
                      <div class="kv-label">Data retention</div>
                      <div class="kv-value">{{ displayVersion()!.retentionDays }} days</div>
                    </div>
                    <div class="detail-kv">
                      <div class="kv-label">Consent expiry</div>
                      <div class="kv-value">{{ displayVersion()!.expiryDays }} days</div>
                    </div>
                    <div class="detail-kv span-full">
                      <div class="kv-label">Third parties</div>
                      <div class="kv-value">
                        @if (displayVersion()!.thirdParties.length) {
                          <div class="row" style="flex-wrap:wrap;gap:4px">
                            @for (tp of displayVersion()!.thirdParties; track tp) {
                              <span class="chip" style="font-size:11.5px">{{ tp }}</span>
                            }
                          </div>
                        } @else {
                          <span class="third-party-none">Internal use only — not shared with third parties</span>
                        }
                      </div>
                    </div>
                    <div class="detail-kv span-full">
                      <div class="kv-label">User rights (DPDP)</div>
                      <div class="rights-row">
                        @for (r of displayVersion()!.userRights; track r) {
                          <span class="right-badge">{{ rightLabel(r) }}</span>
                        }
                        @if (!displayVersion()!.userRights.length) {
                          <span class="muted" style="font-size:12px">None specified</span>
                        }
                      </div>
                    </div>
                  </div>
                </div>
              }

              @if (validDataFields().length) {
                <div class="table-wrap">
                  <div class="table-toolbar">
                    <span class="fw-500" style="font-size:12.5px">Data fields</span>
                    <span class="muted" style="font-size:12px">{{ validDataFields().length }} attributes collected</span>
                  </div>
                  <table class="table">
                    <thead>
                      <tr>
                        <th>Field name</th>
                        <th style="width:100px">Type</th>
                        <th style="width:96px">Required</th>
                        <th>Note</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (df of validDataFields(); track df.id) {
                        <tr>
                          <td class="fw-500">{{ df.name }}</td>
                          <td><span class="mono subtle" style="font-size:11.5px">{{ df.type }}</span></td>
                          <td>
                            @if (df.required) {
                              <span class="pill active" style="font-size:10.5px"><span class="dot"></span>Required</span>
                            } @else {
                              <span class="pill draft" style="font-size:10.5px"><span class="dot"></span>Optional</span>
                            }
                          </td>
                          <td class="muted" style="font-size:12px">{{ df.note || '—' }}</td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              } @else if (displayVersion()) {
                <div class="card card-pad empty" style="padding:28px">
                  <div style="font-size:13px;font-weight:500">No data fields defined</div>
                  <div class="muted" style="font-size:12px;margin-top:4px">Edit the draft to add fields citizens will approve.</div>
                </div>
              }

              <div class="card uptake-card">
                <div class="sect-title">Version uptake</div>
                @for (v of versionUptakeRows(); track v.version) {
                  <div class="uptake-item">
                    <div class="uptake-item-hd">
                      <span class="row" style="gap:8px;align-items:center">
                        <span class="mono fw-500" style="font-size:12px">{{ v.version }}</span>
                        <span class="pill" [ngClass]="pillClass(v.status)" style="font-size:10px"><span class="dot"></span>{{ pillLabel(v.status) }}</span>
                      </span>
                      <span class="muted" style="font-size:11.5px">{{ uptakeLabel(v.version) }}</span>
                    </div>
                    <div class="uptake-bar">
                      <div class="uptake-bar-fill"
                           [class.muted]="!form()!.consents.granted || !v.publishedAt"
                           [style.width]="(v.publishedAt && form()!.consents.granted ? uptakePercent(v.version) : (v.publishedAt ? 0 : 8)) + '%'"></div>
                    </div>
                  </div>
                }
                @if (!form()!.activeVersion && form()!.status === 'draft') {
                  <p class="muted" style="font-size:12px;margin:12px 0 0;line-height:1.45">
                    Publish this version to start collecting consents. Uptake metrics update as citizens grant consent.
                  </p>
                }
              </div>
            </div>

            <div class="detail-rail">
              <div class="card card-pad">
                <div class="sect-title">Details</div>
                <dl class="detail-dl">
                  <div class="detail-dl-row">
                    <dt>Form ID</dt>
                    <dd class="mono subtle" [title]="form()!.id">{{ shortId(form()!.id) }}</dd>
                  </div>
                  <div class="detail-dl-row">
                    <dt>Code</dt>
                    <dd class="mono fw-500">{{ form()!.code }}</dd>
                  </div>
                  <div class="detail-dl-row">
                    <dt>Owner</dt>
                    <dd>
                      <div class="row" style="gap:6px;align-items:center">
                        <span class="avatar" style="background:#4f46e5;width:22px;height:22px;font-size:9px">{{ ownerInitials(form()!.owner) }}</span>
                        <span>{{ ownerLabel(form()!.owner) }}</span>
                      </div>
                      @if (isUuid(form()!.owner)) {
                        <span class="mono subtle" style="font-size:10px;display:block;margin-top:4px" [title]="form()!.owner">{{ shortId(form()!.owner) }}</span>
                      }
                    </dd>
                  </div>
                  <div class="detail-dl-row">
                    <dt>Organisation</dt>
                    <dd class="fw-500">{{ orgLabel(form()!.org) }}</dd>
                  </div>
                  <div class="detail-dl-row">
                    <dt>Updated</dt>
                    <dd class="muted">{{ form()!.updatedAt | relativeTime }}</dd>
                  </div>
                  <div class="detail-dl-row">
                    <dt>Active ver.</dt>
                    <dd class="mono">{{ form()!.activeVersion || 'Not published' }}</dd>
                  </div>
                  @if (form()!.draftVersion) {
                    <div class="detail-dl-row">
                      <dt>Draft ver.</dt>
                      <dd class="mono">{{ form()!.draftVersion }}</dd>
                    </div>
                  }
                </dl>
              </div>

              @if (form()!.pendingReConsent > 0) {
                <div class="banner warn">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="ic"><path d="M12 3l10 18H2L12 3z"/><path d="M12 10v5"/><circle cx="12" cy="18" r="0.8" fill="currentColor"/></svg>
                  <div>
                    <strong>{{ form()!.pendingReConsent | formatNumber }} pending re-consent</strong>
                    <div style="margin-top:2px;font-size:12px">Users still on an older version</div>
                  </div>
                </div>
              }

              <div class="card card-pad">
                <div class="compliance-hd">
                  <div class="sect-title" style="margin:0;border:0;padding:0">DPDP compliance</div>
                  @if (dpdpChecks().length) {
                    <span class="compliance-score" [class.warn]="compliancePassCount() < dpdpChecks().length">
                      {{ compliancePassCount() }}/{{ dpdpChecks().length }}
                    </span>
                  }
                </div>
                @if (dpdpChecks().length) {
                  <div class="compliance-list">
                    @for (item of dpdpChecks(); track item.label) {
                      <div class="compliance-item">
                        @if (item.ok) {
                          <svg viewBox="0 0 24 24" fill="none" stroke="var(--c-active)" stroke-width="2.2" style="width:15px;height:15px;flex-shrink:0;margin-top:1px"><path d="M20 6L9 17l-5-5"/></svg>
                        } @else {
                          <svg viewBox="0 0 24 24" fill="none" stroke="var(--c-warn)" stroke-width="2" style="width:15px;height:15px;flex-shrink:0;margin-top:1px"><path d="M12 9v5"/><circle cx="12" cy="17" r="0.8" fill="var(--c-warn)"/><path d="M12 3l10 18H2L12 3z"/></svg>
                        }
                        <span [style.color]="item.ok ? 'var(--fg-default)' : 'var(--fg-muted)'">{{ item.label }}</span>
                      </div>
                    }
                  </div>
                } @else {
                  <div class="empty" style="padding:16px 4px">
                    <div style="font-size:12.5px">Add a version to run checks.</div>
                  </div>
                }
              </div>
            </div>
          </div>
        }

        <!-- Citizen Preview Tab -->
        @if (activeTab() === 'preview') {
          <div style="display:flex;flex-direction:column;align-items:center;padding:24px 0">
            <div style="max-width:380px;width:100%;background:var(--bg-surface);border:1px solid var(--border);border-radius:var(--r-lg);overflow:hidden">
              <div style="background:var(--accent);padding:20px;color:#fff">
                <div style="font-size:11px;opacity:.8;text-transform:uppercase;letter-spacing:.05em;margin-bottom:8px">DigiLocker · Consent Request</div>
                <div style="font-size:18px;font-weight:600;line-height:1.3">{{ displayVersion()?.title || form()!.name }}</div>
              </div>
              <div style="padding:20px;display:flex;flex-direction:column;gap:14px">
                <div>
                  <div style="font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;color:var(--fg-muted);margin-bottom:4px">Purpose</div>
                  <div style="font-size:13px;line-height:1.5">{{ displayVersion()?.purpose || form()!.purposeShort }}</div>
                </div>
                @if (displayVersion()?.dataFields?.length) {
                  <div>
                    <div style="font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;color:var(--fg-muted);margin-bottom:6px">Data shared</div>
                    @for (df of displayVersion()!.dataFields; track df.id) {
                      <div class="row" style="gap:8px;padding:5px 0;border-bottom:1px solid var(--border-subtle);align-items:center">
                        <svg viewBox="0 0 24 24" fill="none" stroke="var(--fg-muted)" stroke-width="1.6" style="width:12px;height:12px;flex-shrink:0"><circle cx="12" cy="12" r="3"/><path d="M12 1v4M12 19v4M4.2 4.2l2.8 2.8M17 17l2.8 2.8M1 12h4M19 12h4M4.2 19.8l2.8-2.8M17 7l2.8-2.8"/></svg>
                        <span style="font-size:12.5px;flex:1">{{ df.name }}</span>
                        @if (df.required) {
                          <span style="font-size:10px;color:var(--fg-muted)">Required</span>
                        }
                      </div>
                    }
                  </div>
                }
                @if (displayVersion()?.thirdParties?.length) {
                  <div>
                    <div style="font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;color:var(--fg-muted);margin-bottom:4px">Shared with</div>
                    <div style="font-size:12.5px;color:var(--fg-muted)">{{ displayVersion()!.thirdParties.join(', ') }}</div>
                  </div>
                }
                <div>
                  <div style="font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;color:var(--fg-muted);margin-bottom:4px">Retention</div>
                  <div style="font-size:12.5px">{{ displayVersion()?.retentionDays }} days from grant date</div>
                </div>
                <div style="font-size:11.5px;color:var(--fg-muted);line-height:1.5;padding:10px;background:var(--bg-field);border-radius:var(--r-sm)" [innerHTML]="displayVersion()?.customBody"></div>
                <div class="row" style="gap:8px;margin-top:4px">
                  <button class="btn" style="flex:1">Decline</button>
                  <button class="btn primary" style="flex:1">I Agree</button>
                </div>
                <div style="font-size:10.5px;text-align:center;color:var(--fg-subtle)">You can withdraw consent at any time from your DigiLocker dashboard.</div>
              </div>
            </div>
          </div>
        }

        <!-- Versions Tab -->
        @if (activeTab() === 'versions') {
          <div style="max-width:700px">
            @if (!form()!.versions.length) {
              <div class="card empty">No versions recorded yet. Save the form from the builder to create v0.9.</div>
            }
            @for (v of form()!.versions; track v.version) {
              <div style="display:flex;gap:16px;margin-bottom:8px">
                <div style="display:flex;flex-direction:column;align-items:center;gap:0">
                  <div style="width:10px;height:10px;border-radius:50%;background:{{ versionDotColor(v.status) }};flex-shrink:0;margin-top:5px"></div>
                  <div style="width:1px;flex:1;background:var(--border);margin-top:4px"></div>
                </div>
                <div class="card" style="flex:1;margin-bottom:0">
                  <div class="row" style="justify-content:space-between;align-items:flex-start">
                    <div>
                      <div class="row" style="gap:8px;align-items:center;margin-bottom:4px">
                        <span class="mono fw-500" style="font-size:13px">{{ v.version }}</span>
                        <span class="pill" [ngClass]="pillClass(v.status)"><span class="dot"></span>{{ pillLabel(v.status) }}</span>
                        @if (v.version === form()!.activeVersion) {
                          <span class="pill active" style="font-size:10.5px">Current</span>
                        }
                      </div>
                      <div style="font-size:13px">{{ v.title }}</div>
                      <div class="muted" style="font-size:12px;margin-top:2px">{{ v.description }}</div>
                    </div>
                    <div style="text-align:right;flex-shrink:0">
                      @if (v.publishedAt) {
                        <div class="muted" style="font-size:11.5px">{{ v.publishedAt | relativeTime }}</div>
                        <div class="muted" style="font-size:11px">by {{ ownerName(v.publishedBy!) }}</div>
                      } @else {
                        <span class="subtle" style="font-size:12px">Not published</span>
                      }
                    </div>
                  </div>
                  <div class="row" style="gap:16px;margin-top:10px;font-size:12px;color:var(--fg-muted)">
                    <span>{{ v.dataFields.length }} fields</span>
                    <span>{{ v.retentionDays }}d retention</span>
                    <span>{{ v.expiryDays }}d expiry</span>
                    <span>{{ v.legalBasis }}</span>
                  </div>
                  @if (v.status !== 'archived' && v.version !== form()!.activeVersion && v.status === 'active') {
                    <div class="row" style="gap:8px;margin-top:10px">
                      <button class="btn sm" (click)="showRollback.set(v.version)">Rollback to {{ v.version }}</button>
                    </div>
                  }
                </div>
              </div>
            }
          </div>
        }

        <!-- Compare Tab -->
        @if (activeTab() === 'compare') {
          <div>
            <div class="row" style="gap:12px;margin-bottom:16px;align-items:center">
              <select class="select" style="width:160px" [(ngModel)]="compareLeft" (change)="onCompareChange()">
                @for (v of form()!.versions; track v.version) {
                  <option [value]="v.version">{{ v.version }}</option>
                }
              </select>
              <span class="muted">vs</span>
              <select class="select" style="width:160px" [(ngModel)]="compareRight" (change)="onCompareChange()">
                @for (v of form()!.versions; track v.version) {
                  <option [value]="v.version">{{ v.version }}</option>
                }
              </select>
            </div>
            @if (diffRows().length) {
              <div class="card" style="padding:0;overflow:hidden">
                <table class="table" style="margin:0">
                  <thead>
                    <tr>
                      <th style="width:160px">Field</th>
                      <th>{{ compareLeft }}</th>
                      <th>{{ compareRight }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (row of diffRows(); track row.field) {
                      <tr [class.diff-row]="row.changed">
                        <td class="fw-500" style="font-size:12.5px">{{ row.field }}</td>
                        <td style="font-size:12.5px">{{ row.left }}</td>
                        <td style="font-size:12.5px" [style.color]="row.changed ? 'var(--c-active)' : ''">{{ row.right }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }
          </div>
        }

        <!-- Audit Tab -->
        @if (activeTab() === 'audit') {
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th style="width:150px">Time</th>
                  <th style="width:130px">Actor</th>
                  <th style="width:120px">Action</th>
                  <th style="width:80px">Version</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                @if (!formAudit().length) {
                  <tr>
                    <td colspan="5" class="empty" style="padding:32px">No audit events for this form yet.</td>
                  </tr>
                }
                @for (e of formAudit(); track e.id) {
                  <tr>
                    <td class="muted mono" style="font-size:11.5px">{{ e.ts | relativeTime }}</td>
                    <td>
                      <div class="row" style="gap:6px;align-items:center">
                        <span class="avatar" [style.background]="actorColor(e.actorType)" style="width:20px;height:20px;font-size:9px">{{ actorInitials(e.actor) }}</span>
                        <span style="font-size:12px">{{ actorLabel(e.actor) }}</span>
                      </div>
                    </td>
                    <td><span class="pill" [ngClass]="actionPillClass(e.action)" style="font-size:11px"><span class="dot"></span>{{ actionLabel(e.action) }}</span></td>
                    <td><span class="mono subtle" style="font-size:11.5px">{{ e.version }}</span></td>
                    <td class="muted" style="font-size:12px">{{ e.details }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }

        <!-- Settings Tab -->
        @if (activeTab() === 'settings') {
          <div style="max-width:600px;display:flex;flex-direction:column;gap:16px">
            <div class="card">
              <div class="sect-title">Versioning policy</div>
              <div style="margin-top:10px;display:flex;flex-direction:column;gap:8px">
                @for (opt of VERSION_OPTS; track opt.value) {
                  <label class="row" style="gap:10px;cursor:pointer;align-items:flex-start;padding:8px;border-radius:var(--r-sm);border:1px solid var(--border)"
                         [style.border-color]="settingsVersionStrategy === opt.value ? 'var(--accent)' : ''">
                    <input type="radio" name="vs" [value]="opt.value" [(ngModel)]="settingsVersionStrategy" style="margin-top:2px"/>
                    <div>
                      <div style="font-size:13px;font-weight:500">{{ opt.label }}</div>
                      <div class="muted" style="font-size:12px">{{ opt.desc }}</div>
                    </div>
                  </label>
                }
              </div>
            </div>
            <div class="card">
              <div class="sect-title">Notifications</div>
              <div style="margin-top:10px;display:flex;flex-direction:column;gap:10px">
                @for (n of notifications; track n.id) {
                  <div class="row" style="justify-content:space-between;align-items:center">
                    <div>
                      <div style="font-size:13px">{{ n.label }}</div>
                      <div class="muted" style="font-size:12px">{{ n.desc }}</div>
                    </div>
                    <div class="toggle" [class.on]="n.on" (click)="n.on = !n.on"></div>
                  </div>
                }
              </div>
            </div>
            <div class="card">
              <div class="sect-title" style="color:var(--c-err)">Danger zone</div>
              <div style="margin-top:10px;display:flex;flex-direction:column;gap:8px">
                <div class="row" style="justify-content:space-between;align-items:center">
                  <div>
                    <div style="font-size:13px;font-weight:500">Archive this form</div>
                    <div class="muted" style="font-size:12px">Permanently hide from dashboard. Audit history is retained for 7 years (DPDP §12).</div>
                  </div>
                  <button class="btn sm danger">Archive</button>
                </div>
                <div class="row" style="justify-content:space-between;align-items:center">
                  <div>
                    <div style="font-size:13px;font-weight:500">Export all consent records</div>
                    <div class="muted" style="font-size:12px">Download full grant/withdraw history as CSV.</div>
                  </div>
                  <button class="btn sm">Export CSV</button>
                </div>
              </div>
            </div>
          </div>
        }

      </div>
    } @else {
      <div class="page" style="display:flex;align-items:center;justify-content:center;height:300px">
        <div style="text-align:center">
          <div style="font-size:15px;font-weight:500;margin-bottom:4px">Form not found</div>
          <div class="muted" style="font-size:13px;margin-bottom:16px">The requested form does not exist.</div>
          <button class="btn primary" (click)="router.navigate(['/dashboard'])">Back to Dashboard</button>
        </div>
      </div>
    }

    <!-- Deactivate modal -->
    @if (showDeactivate()) {
      <div class="modal-backdrop" (click)="showDeactivate.set(false)">
        <div class="modal" (click)="$event.stopPropagation()">
          <div class="modal-title">Deactivate form?</div>
          <p style="font-size:13px;color:var(--fg-muted);margin:8px 0 16px">
            New consent requests will stop. Existing grants remain valid until expiry.
            You can re-activate at any time.
          </p>
          <div class="row" style="gap:8px;justify-content:flex-end">
            <button class="btn sm" (click)="showDeactivate.set(false)">Cancel</button>
            <button class="btn sm danger" (click)="doDeactivate()">Deactivate</button>
          </div>
        </div>
      </div>
    }

    <!-- Activate modal -->
    @if (showActivate()) {
      <div class="modal-backdrop" (click)="showActivate.set(false)">
        <div class="modal" (click)="$event.stopPropagation()">
          <div class="modal-title">Re-activate form?</div>
          <p style="font-size:13px;color:var(--fg-muted);margin:8px 0 16px">
            This will make the form active again and allow new consent requests.
          </p>
          <div class="row" style="gap:8px;justify-content:flex-end">
            <button class="btn sm" (click)="showActivate.set(false)">Cancel</button>
            <button class="btn primary sm" (click)="doActivate()">Re-activate</button>
          </div>
        </div>
      </div>
    }

    <!-- Publish modal -->
    @if (showPublish()) {
      <div class="modal-backdrop" (click)="closePublishModal()">
        <div class="modal" (click)="$event.stopPropagation()">
          <div class="modal-hd">
            <h3 class="modal-title">Publish {{ publishVersion() }}?</h3>
            <p class="modal-sub">Form <span class="mono">{{ form()?.code }}</span> · promotes version <span class="mono">{{ publishVersion() }}</span> to active.</p>
          </div>
          <div class="modal-body">
            @if (publishError()) {
              <div class="banner warn" style="margin-bottom:12px">{{ publishError() }}</div>
            }
            <div class="col gap-12">
              <div class="field">
                <label class="field-label">Reviewer sign-off <span style="color:var(--c-err)">*</span></label>
                <input class="input" [(ngModel)]="reviewerSignOff" placeholder="Your name or reviewer ID" [disabled]="publishing()"/>
              </div>
              <div class="field">
                <label class="field-label">Review note <span class="muted" style="font-weight:400">(optional)</span></label>
                <textarea class="textarea" rows="3" [(ngModel)]="reviewNote" placeholder="DPO / compliance comments" [disabled]="publishing()"></textarea>
              </div>
            </div>
          </div>
          <div class="modal-ft">
            <button class="btn sm" (click)="closePublishModal()" [disabled]="publishing()">Cancel</button>
            <button class="btn primary sm" (click)="doPublish()" [disabled]="publishing() || !reviewerSignOff.trim()">
              @if (publishing()) { Publishing… } @else { Publish }
            </button>
          </div>
        </div>
      </div>
    }

    <!-- Rollback modal -->
    @if (showRollback()) {
      <div class="modal-backdrop" (click)="showRollback.set(null)">
        <div class="modal" (click)="$event.stopPropagation()">
          <div class="modal-title">Rollback to {{ showRollback() }}?</div>
          <p style="font-size:13px;color:var(--fg-muted);margin:8px 0 16px">
            The active version will revert to {{ showRollback() }}. This action is logged in the audit trail.
          </p>
          <div class="row" style="gap:8px;justify-content:flex-end">
            <button class="btn sm" (click)="showRollback.set(null)">Cancel</button>
            <button class="btn sm danger" (click)="doRollback()">Confirm rollback</button>
          </div>
        </div>
      </div>
    }
  `
})
export class FormDetailComponent implements OnInit {
  readonly router = inject(Router);
  private route = inject(ActivatedRoute);
  readonly data = inject(ConsentDataService);
  private versionApi = inject(FormVersionService);

  private readonly formId = signal('');

  readonly activeTab = signal<Tab>('overview');
  readonly showDeactivate = signal(false);
  readonly showActivate = signal(false);
  readonly showPublish = signal(false);
  readonly showRollback = signal<string | null>(null);
  readonly publishing = signal(false);
  readonly publishError = signal<string | null>(null);

  reviewerSignOff = '';
  reviewNote = '';

  compareLeft = '';
  compareRight = '';
  settingsVersionStrategy = 'force_reconsent';

  readonly notifications = [
    { id: 'n1', label: 'New consent granted', desc: 'Notify when a user grants consent', on: true },
    { id: 'n2', label: 'Consent withdrawn', desc: 'Notify when a user withdraws consent', on: true },
    { id: 'n3', label: 'Re-consent pending threshold', desc: 'Alert when >10k users need re-consent', on: false },
    { id: 'n4', label: 'Draft version submitted', desc: 'Alert when a draft is sent for review', on: true },
  ];

  readonly VERSION_OPTS = [
    { value: 'force_reconsent', label: 'Force re-consent', desc: 'All existing users must re-accept the new version on next session.' },
    { value: 'invalidate', label: 'Invalidate old grants', desc: 'Old consent grants are immediately invalidated when new version publishes.' },
    { value: 'silent_minor', label: 'Silent minor update', desc: 'No re-consent needed. Suitable for wording-only changes (DPDP §6).' },
  ];

  readonly TABS = [
    { id: 'overview' as Tab, label: 'Overview' },
    { id: 'preview' as Tab, label: 'Citizen Preview' },
    { id: 'versions' as Tab, label: 'Versions' },
    { id: 'compare' as Tab, label: 'Compare' },
    { id: 'audit' as Tab, label: 'Audit' },
    { id: 'settings' as Tab, label: 'Settings' },
  ];

  readonly loading = computed(() => {
    const id = this.formId();
    return !!id && this.data.loadingFormId() === id;
  });

  readonly form = computed<ConsentForm | undefined>(() => {
    const id = this.formId();
    return id ? this.data.getFormById(id) : undefined;
  });

  readonly publishVersion = computed(() => {
    const f = this.form();
    return f ? (resolvePublishVersion(f) ?? '') : '';
  });

  readonly canPublish = computed(() => {
    const f = this.form();
    if (!f || !resolvePublishVersion(f)) return false;
    return f.status === 'draft' || f.status === 'in_review';
  });

  readonly displayVersion = computed<ConsentVersion | undefined>(() => {
    const f = this.form();
    if (!f?.versions.length) return undefined;
    return f.versions.find(v => v.version === f.activeVersion)
      ?? f.versions.find(v => v.version === f.draftVersion)
      ?? f.versions.find(v => v.status === 'draft' || v.status === 'in_review')
      ?? f.versions[0];
  });

  readonly versionCardTitle = computed(() => {
    const f = this.form();
    const v = this.displayVersion();
    if (!f || !v) return 'Version';
    if (f.activeVersion && v.version === f.activeVersion) return `Active version · ${v.version}`;
    return `Draft version · ${v.version}`;
  });

  readonly versionUptakeRows = computed(() => {
    const versions = this.form()?.versions ?? [];
    const published = versions.filter(v => v.publishedAt);
    return published.length > 0 ? published : versions;
  });

  readonly validDataFields = computed(() => {
    const fields = this.displayVersion()?.dataFields ?? [];
    return fields.filter(f => {
      const n = f.name?.trim() ?? '';
      if (n.length < 2) return false;
      if (/field\s*name.*\btype\b/i.test(n)) return false;
      return true;
    });
  });

  readonly compliancePassCount = computed(() => this.dpdpChecks().filter(c => c.ok).length);

  readonly formAudit = computed(() => {
    const id = this.form()?.id;
    return this.data.audit().filter(e => e.target === id);
  });

  readonly withdrawalRate = computed(() => {
    const f = this.form();
    if (!f || !f.consents.granted) return '0.0';
    return ((f.consents.withdrawn / f.consents.granted) * 100).toFixed(1);
  });

  readonly dpdpChecks = computed(() => {
    const v = this.displayVersion();
    if (!v) return [];
    return [
      { label: 'Legal basis specified', ok: !!v.legalBasis },
      { label: 'Purpose clearly stated', ok: v.purpose.length > 40 },
      { label: 'Data minimisation applied', ok: v.dataFields.length <= 8 },
      { label: 'Retention period defined', ok: v.retentionDays > 0 },
      {
        label: v.thirdParties.length
          ? 'Third parties disclosed'
          : 'No third-party sharing (internal use)',
        ok: true,
      },
      { label: 'Withdrawal right granted', ok: v.userRights.includes('withdraw') },
      { label: 'Access right granted', ok: v.userRights.includes('access') },
      { label: 'Correction right granted', ok: v.userRights.includes('correction') || v.userRights.includes('access') },
    ];
  });

  readonly diffRows = computed(() => {
    const f = this.form();
    if (!f) return [];
    const lv = f.versions.find(v => v.version === this.compareLeft);
    const rv = f.versions.find(v => v.version === this.compareRight);
    if (!lv || !rv) return [];

    const rows: { field: string; left: string; right: string; changed: boolean }[] = [
      { field: 'Title', left: lv.title, right: rv.title, changed: lv.title !== rv.title },
      { field: 'Legal basis', left: lv.legalBasis, right: rv.legalBasis, changed: lv.legalBasis !== rv.legalBasis },
      { field: 'Retention (days)', left: String(lv.retentionDays), right: String(rv.retentionDays), changed: lv.retentionDays !== rv.retentionDays },
      { field: 'Expiry (days)', left: String(lv.expiryDays), right: String(rv.expiryDays), changed: lv.expiryDays !== rv.expiryDays },
      { field: 'Data fields', left: lv.dataFields.map(d => d.name).join(', '), right: rv.dataFields.map(d => d.name).join(', '), changed: JSON.stringify(lv.dataFields.map(d => d.id)) !== JSON.stringify(rv.dataFields.map(d => d.id)) },
      { field: 'Third parties', left: lv.thirdParties.join(', ') || '—', right: rv.thirdParties.join(', ') || '—', changed: JSON.stringify(lv.thirdParties) !== JSON.stringify(rv.thirdParties) },
      { field: 'User rights', left: lv.userRights.join(', '), right: rv.userRights.join(', '), changed: JSON.stringify(lv.userRights) !== JSON.stringify(rv.userRights) },
    ];
    return rows;
  });

  constructor() {
    effect(() => {
      const f = this.form();
      if (!f?.versions.length) return;
      const known = f.versions.some(v => v.version === this.compareLeft);
      if (!this.compareLeft || !known) {
        if (f.versions.length >= 2) {
          this.compareLeft = f.versions[f.versions.length - 1].version;
          this.compareRight = f.versions[0].version;
        } else {
          this.compareLeft = f.versions[0].version;
          this.compareRight = f.versions[0].version;
        }
      }
      if (f.activeVersion) this.settingsVersionStrategy = 'force_reconsent';
    });
  }

  ngOnInit(): void {
    this.route.paramMap.subscribe(params => {
      const id = params.get('id') ?? '';
      this.formId.set(id);
      this.compareLeft = '';
      this.compareRight = '';
      if (id) {
        if (!this.data.orgs().length) this.data.loadAll();
        this.data.loadForm(id);
        this.data.reloadAudit({ form_id: id, limit: 50 });
      }
    });
  }

  onCompareChange(): void { /* triggers diffRows recompute */ }

  uptakePercent(version: string): number {
    const f = this.form();
    if (!f || !f.consents.granted) return 0;
    const total = f.consents.granted;
    if (version === f.activeVersion) return Math.round(((total - f.pendingReConsent) / total) * 100);
    const older = f.versions.filter(v => v.version !== f.activeVersion && v.publishedAt);
    if (!older.length) return 0;
    const share = f.pendingReConsent / (older.length * total);
    return Math.min(Math.round(share * 100), 30);
  }

  uptakeLabel(version: string): string {
    const f = this.form();
    if (!f?.consents.granted) {
      const v = f?.versions.find(x => x.version === version);
      if (v && !v.publishedAt) return 'Awaiting publish';
      return 'No grants yet';
    }
    return `${this.uptakePercent(version)}%`;
  }

  isUuid(value: string): boolean {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
  }

  shortId(id: string): string {
    if (!id) return '—';
    if (this.isUuid(id)) return `${id.slice(0, 8)}…${id.slice(-4)}`;
    return id;
  }

  ownerLabel(owner: string): string {
    if (!owner) return '—';
    const user = this.data.getUserById(owner);
    if (user) return user.name;
    if (this.isUuid(owner)) return 'Account owner';
    return this.ownerName(owner);
  }

  orgLabel(org: string): string {
    if (!org) return '—';
    const f = this.form();
    const orgId = f?.orgId || org;
    const match = this.data.orgs().find(o => o.id === orgId || o.id === org);
    if (match) return match.name;
    if (this.isUuid(org)) return 'Organisation';
    return org;
  }

  versionDotColor(status: string): string {
    const m: Record<string, string> = { active: 'var(--c-active)', draft: 'var(--c-draft)', in_review: 'var(--c-review)', archived: 'var(--border)', deactivated: 'var(--c-deact)' };
    return m[status] ?? 'var(--border)';
  }

  pillClass(status: string): string {
    const m: Record<string, string> = { active: 'active', draft: 'draft', in_review: 'review', deactivated: 'deact', archived: 'archive' };
    return m[status] || 'draft';
  }

  pillLabel(status: string): string {
    const m: Record<string, string> = { active: 'Active', draft: 'Draft', in_review: 'In Review', deactivated: 'Deactivated', archived: 'Archived' };
    return m[status] || status;
  }

  rightLabel(r: string): string {
    const labels: Record<string, string> = {
      withdraw: 'Right to withdraw',
      access: 'Right to access',
      delete: 'Right to erasure',
      portability: 'Right to portability',
      correction: 'Right to correction',
    };
    return labels[r] ?? (r.charAt(0).toUpperCase() + r.slice(1));
  }

  legalBasisLabel(lb: string): string {
    const m: Record<string, string> = {
      consent: 'Explicit Consent (DPDP §6)',
      contract: 'Contractual necessity',
      legal_obligation: 'Legal obligation',
      legitimate_interest: 'Legitimate interest',
      vital_interest: 'Vital interest',
    };
    return m[lb] || lb;
  }

  ownerInitials(owner: string): string {
    const user = this.data.getUserById(owner);
    if (user) return user.initials;
    if (this.isUuid(owner)) return owner.slice(0, 2).toUpperCase();
    return owner.replace('admin_', '').slice(0, 2).toUpperCase() || 'OW';
  }

  ownerName(owner: string): string {
    const user = this.data.getUserById(owner);
    if (user) return user.name;
    const n = owner.replace('admin_', '');
    return n.charAt(0).toUpperCase() + n.slice(1);
  }

  actorColor(type: string): string {
    return type === 'admin' ? '#4f46e5' : type === 'user' ? '#0ea5a4' : '#6b7280';
  }

  actorInitials(actor: string): string {
    if (actor === 'system') return 'SY';
    return actor.replace('admin_', '').replace('u_', '').slice(0, 2).toUpperCase();
  }

  actorLabel(actor: string): string {
    if (actor === 'system') return 'System';
    const n = actor.replace('admin_', '').replace('u_', '');
    return n.charAt(0).toUpperCase() + n.slice(1);
  }

  actionLabel(action: string): string {
    const m: Record<string, string> = {
      consent_granted: 'Granted', consent_withdrawn: 'Withdrawn',
      publish_request: 'Publish req.', activate: 'Activated',
      deactivate: 'Deactivated', create_draft: 'Draft created',
      edit_draft: 'Draft edited', reconsent_pending: 'Re-consent',
      expiry_reminder: 'Expiry notice',
    };
    return m[action] || action;
  }

  actionPillClass(action: string): string {
    const m: Record<string, string> = {
      consent_granted: 'active', consent_withdrawn: 'warn',
      deactivate: 'deact', activate: 'active',
      publish_request: 'review', create_draft: 'draft', edit_draft: 'draft',
    };
    return m[action] || 'draft';
  }

  doDeactivate(): void {
    const id = this.form()?.id;
    if (id) this.data.updateFormStatus(id, 'deactivated');
    this.showDeactivate.set(false);
  }

  doActivate(): void {
    const id = this.form()?.id;
    if (id) this.data.updateFormStatus(id, 'active');
    this.showActivate.set(false);
  }

  openPublishModal(): void {
    this.publishError.set(null);
    this.reviewNote = '';
    this.reviewerSignOff = this.data.me()?.name ?? '';
    const f = this.form();
    if (f && !f.versions.length) this.data.loadForm(f.id);
    this.showPublish.set(true);
  }

  closePublishModal(): void {
    if (this.publishing()) return;
    this.showPublish.set(false);
    this.publishError.set(null);
  }

  doPublish(): void {
    const f = this.form();
    if (!f?.id) return;

    const version = resolvePublishVersion(f);
    if (!version) {
      this.publishError.set('No draft version found to publish.');
      return;
    }

    const reviewer_sign_off = this.reviewerSignOff.trim();
    if (!reviewer_sign_off) {
      this.publishError.set('Reviewer sign-off is required.');
      return;
    }

    this.publishing.set(true);
    this.publishError.set(null);

    this.versionApi.publish(f.id, version, {
      reviewer_sign_off,
      review_note: this.reviewNote.trim() || null,
    }).pipe(
      finalize(() => this.publishing.set(false))
    ).subscribe({
      next: () => {
        this.showPublish.set(false);
        this.data.loadForm(f.id);
        this.data.reloadAudit({ form_id: f.id, limit: 50 });
      },
      error: (err) => this.publishError.set(formatApiErrorMessage(err)),
    });
  }

  doRollback(): void {
    const f = this.form();
    const version = this.showRollback();
    if (!f?.id || !version) return;
    this.versionApi.rollback(f.id, version, {
      rollback_reason: `Rollback to ${version} from admin UI`,
    }).subscribe({
      next: () => {
        this.showRollback.set(null);
        this.data.loadForm(f.id);
      },
    });
  }
}
