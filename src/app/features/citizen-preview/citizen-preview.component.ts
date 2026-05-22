import { Component, ChangeDetectionStrategy, inject, signal, computed, OnInit, effect } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgClass } from '@angular/common';
import { forkJoin, of, catchError } from 'rxjs';
import { ConsentDataService } from '../../core/services/consent-data.service';
import { ConsentService } from '../../core/services/consent.service';
import { AuthService } from '../../core/services/auth.service';
import { UserService } from '../../core/services/user.service';
import { extractItems, formatApiErrorMessage, resolvePublishVersion } from '../../core/utils/api-mapper';
import { ConsentForm, ConsentVersion } from '../../core/models';
import { RelativeTimePipe } from '../../shared/pipes/relative-time.pipe';
import { FormatNumberPipe } from '../../shared/pipes/format-number.pipe';

type Screen = 'request' | 'success' | 'declined' | 'granted';

interface CitizenConsentRow {
  id: string;
  name: string;
  version: string;
  date: string;
  expiry: string;
  status: 'active' | 'withdrawn';
}

@Component({
  selector: 'app-citizen-preview',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, NgClass, RelativeTimePipe, FormatNumberPipe],
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h1 class="page-title">Citizen Preview</h1>
          <p class="page-subtitle">Live preview using your API — consent check, grant, withdraw, and user consents.</p>
        </div>
      </div>

      @if (apiMessage()) {
        <div class="banner warn" style="margin-bottom:16px">{{ apiMessage() }}</div>
      }

      <div style="display:grid;grid-template-columns:260px 1fr 340px;gap:20px;align-items:start">

        <div style="display:flex;flex-direction:column;gap:12px">
          <div class="card" style="padding:12px">
            <div class="sect-title" style="margin-bottom:8px">Preview context</div>
            @if (loading()) {
              <div class="muted" style="font-size:12px">Loading from API…</div>
            } @else {
              <div style="font-size:12.5px;line-height:1.5">{{ previewContext() }}</div>
              @if (consentCheck()) {
                <div class="muted" style="font-size:11px;margin-top:6px">
                  Check: {{ consentCheck()!['has_consent'] ? 'has consent' : 'no consent' }}
                  @if (consentCheck()!['reconsent_required']) { · re-consent required }
                </div>
              }
            }
          </div>

          <div class="card" style="padding:12px">
            <div class="sect-title" style="margin-bottom:8px">Form</div>
            <select class="select" style="width:100%" [(ngModel)]="selectedFormId" (ngModelChange)="onFormChange()" [disabled]="!activeForms().length">
              @if (!activeForms().length) {
                <option value="">No forms loaded</option>
              }
              @for (f of activeForms(); track f.id) {
                <option [value]="f.id">{{ f.name }}</option>
              }
            </select>
          </div>

          <div class="card" style="padding:12px">
            <div class="sect-title" style="margin-bottom:8px">Screen</div>
            <div style="display:flex;flex-direction:column;gap:4px">
              @for (s of SCREENS; track s.id) {
                <div class="chip" [class.active]="screen() === s.id" (click)="onScreenChange(s.id)"
                     style="justify-content:flex-start;gap:6px">
                  <span class="row" style="width:8px;height:8px;border-radius:50%;flex-shrink:0"
                        [style.background]="screen() === s.id ? 'var(--accent)' : 'var(--border)'"></span>
                  {{ s.label }}
                </div>
              }
            </div>
          </div>
        </div>

        <div style="display:flex;flex-direction:column;align-items:center">
          <div style="position:relative;width:320px">
            <div style="border:2px solid var(--border);border-radius:36px;background:var(--bg-app);overflow:hidden;box-shadow:0 8px 32px rgba(0,0,0,.12)">
              <div style="background:var(--bg-surface);height:32px;display:flex;align-items:center;justify-content:space-between;padding:0 18px;font-size:11px;border-bottom:1px solid var(--border-subtle)">
                <span style="font-weight:600">9:41</span>
              </div>

              <div style="background:var(--accent);padding:14px 16px 12px;color:#fff">
                <div style="font-size:10px;opacity:.75;text-transform:uppercase;letter-spacing:.06em;margin-bottom:4px">DigiLocker</div>
                <div style="font-size:15px;font-weight:600;line-height:1.2">
                  @if (screen() === 'request') { Consent Request }
                  @if (screen() === 'success') { Consent Granted }
                  @if (screen() === 'declined') { Consent Declined }
                  @if (screen() === 'granted') { My Consents }
                </div>
              </div>

              <div style="min-height:500px;max-height:560px;overflow-y:auto">

                @if (screen() === 'request') {
                  <div style="padding:16px;display:flex;flex-direction:column;gap:14px">
                    @if (reconsentRequired()) {
                      <div style="background:#fef3cd;border:1px solid #fbbf24;border-radius:var(--r-md);padding:10px;font-size:12px;line-height:1.4">
                        <strong>Re-consent required</strong><br/>
                        A newer version ({{ consentCheck()?.['version'] ?? previewVersion() }}) is available.
                        Your previous consent may still apply until you re-accept.
                      </div>
                    }
                    @if (!previewVersion()) {
                      <div class="banner warn" style="font-size:12px">This form has no published version yet. Publish a version before citizens can grant consent.</div>
                    }
                    <div style="display:flex;flex-direction:column;gap:4px">
                      <div style="font-size:10.5px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;color:var(--fg-muted)">Requesting entity</div>
                      <div class="row" style="gap:8px;align-items:center">
                        <span class="avatar" [style.background]="orgColor()" style="width:24px;height:24px;font-size:10px">{{ orgInitials() }}</span>
                        <span style="font-size:13px;font-weight:500">{{ orgName() }}</span>
                      </div>
                    </div>
                    <div>
                      <div style="font-size:10.5px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;color:var(--fg-muted);margin-bottom:4px">Purpose</div>
                      <div style="font-size:12.5px;line-height:1.5;color:var(--fg-default)">{{ purposeText() }}</div>
                    </div>
                    <div>
                      <div style="font-size:10.5px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;color:var(--fg-muted);margin-bottom:6px">Data to be shared</div>
                      @if (!(activeFormVersion()?.dataFields?.length)) {
                        <div class="muted" style="font-size:12px">No data fields on this version.</div>
                      }
                      @for (df of activeFormVersion()?.dataFields ?? []; track df.id) {
                        <div class="row" style="gap:8px;padding:5px 0;border-bottom:1px solid var(--border-subtle);align-items:center;font-size:12px">
                          <span style="flex:1">{{ df.name }}</span>
                          @if (df.required) { <span style="font-size:10px;color:var(--fg-subtle)">Required</span> }
                        </div>
                      }
                    </div>
                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:12px">
                      <div style="background:var(--bg-field);border-radius:var(--r-sm);padding:8px">
                        <div style="font-size:10px;color:var(--fg-muted);margin-bottom:2px">Retention</div>
                        <div class="fw-500">{{ activeFormVersion()?.retentionDays ?? '—' }} days</div>
                      </div>
                      <div style="background:var(--bg-field);border-radius:var(--r-sm);padding:8px">
                        <div style="font-size:10px;color:var(--fg-muted);margin-bottom:2px">Consent valid for</div>
                        <div class="fw-500">{{ activeFormVersion()?.expiryDays ?? '—' }} days</div>
                      </div>
                    </div>
                    @if (activeFormVersion()?.customBody) {
                      <div style="font-size:11px;color:var(--fg-muted);background:var(--bg-field);border-radius:var(--r-sm);padding:10px;line-height:1.5" [innerHTML]="activeFormVersion()!.customBody"></div>
                    }
                    <div class="row" style="gap:8px">
                      <button class="btn" style="flex:1;font-size:13px" (click)="declineConsent()" [disabled]="acting()">Decline</button>
                      <button class="btn primary" style="flex:1;font-size:13px" (click)="grantConsent()" [disabled]="acting() || !previewVersion()">I Agree</button>
                    </div>
                    <div style="font-size:10.5px;text-align:center;color:var(--fg-subtle)">You can withdraw this consent at any time from Settings → My Consents.</div>
                  </div>
                }

                @if (screen() === 'success') {
                  <div style="padding:24px 16px;display:flex;flex-direction:column;align-items:center;gap:16px">
                    <div style="width:64px;height:64px;border-radius:50%;background:color-mix(in srgb, var(--c-active) 12%, transparent);display:flex;align-items:center;justify-content:center">
                      <svg viewBox="0 0 24 24" fill="none" stroke="var(--c-active)" stroke-width="2.5" style="width:32px;height:32px"><path d="M20 6L9 17l-5-5"/></svg>
                    </div>
                    <div style="text-align:center">
                      <div style="font-size:16px;font-weight:600;margin-bottom:4px">Consent granted</div>
                      <div class="muted" style="font-size:12.5px;line-height:1.5">
                        You've consented to share data with <strong>{{ orgName() }}</strong> for {{ selectedForm()?.name }}.
                      </div>
                    </div>
                    <div style="width:100%;background:var(--bg-field);border-radius:var(--r-md);padding:12px;font-size:12px;display:flex;flex-direction:column;gap:6px">
                      <div class="row" style="justify-content:space-between">
                        <span class="muted">Form</span>
                        <span class="fw-500">{{ selectedForm()?.name }}</span>
                      </div>
                      <div class="row" style="justify-content:space-between">
                        <span class="muted">Version</span>
                        <span class="mono">{{ lastGrant()?.['version'] ?? previewVersion() }}</span>
                      </div>
                      <div class="row" style="justify-content:space-between">
                        <span class="muted">Consent ID</span>
                        <span class="mono" style="font-size:10px">{{ lastGrant()?.['id'] ?? '—' }}</span>
                      </div>
                    </div>
                    <button class="btn primary" style="width:100%;font-size:13px" (click)="onScreenChange('granted')">View my consents</button>
                  </div>
                }

                @if (screen() === 'declined') {
                  <div style="padding:24px 16px;display:flex;flex-direction:column;align-items:center;gap:16px">
                    <div style="width:64px;height:64px;border-radius:50%;background:color-mix(in srgb, var(--c-warn) 12%, transparent);display:flex;align-items:center;justify-content:center">
                      <svg viewBox="0 0 24 24" fill="none" stroke="var(--c-warn)" stroke-width="2.5" style="width:32px;height:32px"><path d="M18 6L6 18M6 6l12 12"/></svg>
                    </div>
                    <div style="text-align:center">
                      <div style="font-size:16px;font-weight:600;margin-bottom:4px">Consent declined</div>
                      <div class="muted" style="font-size:12.5px;line-height:1.5">No data has been shared with {{ orgName() }}.</div>
                    </div>
                    <button class="btn primary" style="width:100%;font-size:13px" (click)="onScreenChange('request')">Review consent request</button>
                  </div>
                }

                @if (screen() === 'granted') {
                  <div style="padding:16px;display:flex;flex-direction:column;gap:10px">
                    <div style="font-size:12px;color:var(--fg-muted);margin-bottom:2px">Your consents (API)</div>
                    @if (loadingConsents()) {
                      <div class="muted" style="font-size:12px">Loading…</div>
                    } @else if (!consentRecord().length) {
                      <div class="muted" style="font-size:12px">No consents returned from GET /users/{{ auth.getUserUuid() }}/consents</div>
                    }
                    @for (item of consentRecord(); track item.id) {
                      <div style="border:1px solid var(--border);border-radius:var(--r-md);padding:12px;background:var(--bg-surface)">
                        <div class="row" style="justify-content:space-between;align-items:flex-start;margin-bottom:6px">
                          <div style="font-size:13px;font-weight:500;line-height:1.3">{{ item.name }}</div>
                          <span class="pill" [ngClass]="item.status === 'active' ? 'active' : 'warn'" style="font-size:10px;flex-shrink:0;margin-left:6px">
                            <span class="dot"></span>{{ item.status === 'active' ? 'Active' : 'Withdrawn' }}
                          </span>
                        </div>
                        <div style="font-size:11.5px;color:var(--fg-muted)">
                          {{ item.version }} · {{ item.date }}
                          @if (item.expiry !== '—') { · expires {{ item.expiry }} }
                        </div>
                        @if (item.status === 'active') {
                          <button class="btn sm" style="margin-top:8px;color:var(--c-err);border-color:var(--c-err)"
                                  (click)="withdrawConsent(item)" [disabled]="acting()">Withdraw</button>
                        }
                      </div>
                    }
                  </div>
                }

              </div>
            </div>
          </div>
        </div>

        <div style="display:flex;flex-direction:column;gap:12px">
          <div class="card">
            <div class="sect-title" style="margin-bottom:10px">Last API call</div>
            <div style="font-family:var(--font-mono);font-size:11px;line-height:1.7;background:#0f1117;color:#e2e8f0;border-radius:var(--r-md);padding:14px;white-space:pre-wrap">{{ serverExplainer() }}</div>
          </div>

          <div class="card">
            <div class="sect-title" style="margin-bottom:10px">Consent record snapshot</div>
            <table class="table" style="font-size:11.5px">
              <thead><tr><th>Field</th><th>Value</th></tr></thead>
              <tbody>
                @for (row of recordSnapshot(); track row.key) {
                  <tr>
                    <td class="muted">{{ row.key }}</td>
                    <td class="mono" style="font-size:11px;word-break:break-all">{{ row.value }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <div class="banner info">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="ic"><circle cx="12" cy="12" r="9"/><path d="M12 8v5"/></svg>
            <div style="font-size:12px">
              <strong>DPDP §6</strong> — consent must be free, specific, informed, and unambiguous.
            </div>
          </div>
        </div>

      </div>
    </div>
  `
})
export class CitizenPreviewComponent implements OnInit {
  readonly data = inject(ConsentDataService);
  private consentApi = inject(ConsentService);
  readonly auth = inject(AuthService);
  private userApi = inject(UserService);

  readonly screen = signal<Screen>('request');
  selectedFormId = '';
  readonly apiMessage = signal<string | null>(null);
  readonly loading = signal(false);
  readonly loadingConsents = signal(false);
  readonly acting = signal(false);
  readonly consentCheck = signal<Record<string, unknown> | null>(null);
  readonly userConsentsRaw = signal<Record<string, unknown>[]>([]);
  readonly lastGrant = signal<Record<string, unknown> | null>(null);
  readonly lastApiTrace = signal('// Select a form to load preview data');

  readonly SCREENS = [
    { id: 'request' as Screen, label: 'Consent request' },
    { id: 'success' as Screen, label: 'Consent granted' },
    { id: 'declined' as Screen, label: 'Consent declined' },
    { id: 'granted' as Screen, label: 'My consents' },
  ];

  readonly activeForms = computed(() =>
    this.data.forms().filter(f => f.status === 'active' || f.status === 'draft')
  );

  readonly selectedForm = computed<ConsentForm | undefined>(() =>
    this.data.getFormById(this.selectedFormId)
  );

  readonly previewVersion = computed(() => {
    const f = this.selectedForm();
    if (!f) return null;
    return f.activeVersion ?? null;
  });

  readonly activeFormVersion = computed<ConsentVersion | undefined>(() => {
    const f = this.selectedForm();
    if (!f) return undefined;
    const ver = this.previewVersion() ?? f.draftVersion ?? resolvePublishVersion(f);
    if (!ver) return undefined;
    return f.versions.find(v => v.version === ver) ?? f.versions[0];
  });

  readonly orgName = computed(() => {
    const f = this.selectedForm();
    if (!f) return 'Organisation';
    return this.data.orgs().find(o => o.id === f.orgId)?.name ?? f.org ?? 'Organisation';
  });

  readonly orgInitials = computed(() =>
    this.orgName().split(/\s+/).map(p => p[0]).join('').slice(0, 2).toUpperCase() || 'OR'
  );

  readonly orgColor = computed(() => {
    const f = this.selectedForm();
    if (!f) return '#4f46e5';
    return this.data.orgs().find(o => o.id === f.orgId)?.color ?? '#4f46e5';
  });

  readonly purposeText = computed(() => {
    const v = this.activeFormVersion();
    const text = v?.purpose || this.selectedForm()?.purposeShort || '';
    if (!text) return '—';
    return text.length > 200 ? text.slice(0, 200) + '…' : text;
  });

  readonly reconsentRequired = computed(() => this.consentCheck()?.['reconsent_required'] === true);

  readonly previewContext = computed(() => {
    const check = this.consentCheck();
    if (!check) return 'Select a form to run POST /consents/check';
    if (check['reconsent_required']) return 'Re-consent required for this user';
    if (check['has_consent']) return 'User already has consent for this form';
    return 'First-time consent request';
  });

  readonly consentRecord = computed<CitizenConsentRow[]>(() =>
    this.userConsentsRaw().map(raw => ({
      id: String(raw['id'] ?? ''),
      name: String(raw['form_name'] ?? this.selectedForm()?.name ?? 'Consent'),
      version: String(raw['version'] ?? '—'),
      date: formatDate(raw['granted_at']),
      expiry: formatDate(raw['expires_at']),
      status: raw['status'] === 'withdrawn' ? 'withdrawn' : 'active',
    }))
  );

  readonly serverExplainer = computed(() => this.lastApiTrace());

  readonly recordSnapshot = computed(() => {
    const f = this.selectedForm();
    const v = this.activeFormVersion();
    const check = this.consentCheck();
    const grant = this.lastGrant();
    const s = this.screen();

    if (s === 'success' && grant) {
      return [
        { key: 'consent_id', value: String(grant['id'] ?? '—') },
        { key: 'form_id', value: String(grant['form_id'] ?? f?.id ?? '—') },
        { key: 'version', value: String(grant['version'] ?? '—') },
        { key: 'status', value: String(grant['status'] ?? 'granted') },
        { key: 'granted_at', value: String(grant['granted_at'] ?? '—') },
      ];
    }

    if (s === 'request' || s === 'declined') {
      return [
        { key: 'user_id', value: this.auth.getUserUuid() ?? '—' },
        { key: 'form_id', value: f?.id ?? '—' },
        { key: 'version', value: f ? (this.previewVersion() ?? resolvePublishVersion(f) ?? '—') : '—' },
        { key: 'has_consent', value: String(check?.['has_consent'] ?? '—') },
        { key: 'reconsent_required', value: String(check?.['reconsent_required'] ?? '—') },
        { key: 'legal_basis', value: v?.legalBasis ?? '—' },
        { key: 'retention', value: v ? `${v.retentionDays} days` : '—' },
        { key: 'expiry', value: v ? `${v.expiryDays} days` : '—' },
        { key: 'third_parties', value: v?.thirdParties?.length ? v.thirdParties.join(', ') : 'None' },
      ];
    }

    return [
      { key: 'user_id', value: this.auth.getUserUuid() ?? '—' },
      { key: 'consents_count', value: String(this.userConsentsRaw().length) },
    ];
  });

  constructor() {
    effect(() => {
      const forms = this.activeForms();
      if (forms.length && !this.selectedFormId) {
        this.selectedFormId = forms[0].id;
        this.refreshPreviewData();
      }
    });
  }

  ngOnInit(): void {
    if (!this.data.forms().length && this.auth.isAuthenticated()) {
      this.data.loadAll();
    }
  }

  onFormChange(): void {
    this.screen.set('request');
    this.apiMessage.set(null);
    this.lastGrant.set(null);
    this.refreshPreviewData();
  }

  onScreenChange(id: Screen): void {
    this.screen.set(id);
    if (id === 'granted') this.loadUserConsents();
  }

  private refreshPreviewData(): void {
    const userId = this.auth.getUserUuid();
    const f = this.selectedForm();
    if (!f?.id || !userId) {
      this.apiMessage.set('Sign in to preview citizen flows.');
      return;
    }

    this.loading.set(true);
    this.data.loadForm(f.id);

    const version = f.activeVersion ?? f.draftVersion ?? resolvePublishVersion(f) ?? undefined;
    const checkBody = { user_id: userId, form_id: f.id, ...(version ? { version } : {}) };

    this.consentApi.check(checkBody).pipe(
      catchError(err => {
        this.apiMessage.set(formatApiErrorMessage(err));
        return of(null);
      })
    ).subscribe({
      next: (check) => {
        this.consentCheck.set(check);
        this.lastApiTrace.set(
          `POST /api/v1/consents/check\n${JSON.stringify(checkBody, null, 2)}\n\n→ ${JSON.stringify(check, null, 2)}`
        );
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  private loadUserConsents(): void {
    const userId = this.auth.getUserUuid();
    if (!userId) return;

    this.loadingConsents.set(true);
    this.userApi.getConsents(userId).subscribe({
      next: (res) => {
        const items = extractItems<Record<string, unknown>>(res);
        this.userConsentsRaw.set(items);
        this.lastApiTrace.set(
          `GET /api/v1/users/${userId}/consents\n\n→ ${items.length} record(s)\n${JSON.stringify(items.slice(0, 3), null, 2)}`
        );
        this.loadingConsents.set(false);
      },
      error: (err) => {
        this.apiMessage.set(formatApiErrorMessage(err));
        this.loadingConsents.set(false);
      },
    });
  }

  grantConsent(): void {
    const f = this.selectedForm();
    const userId = this.auth.getUserUuid();
    const version = this.previewVersion();
    if (!f?.id || !userId || !version) {
      this.apiMessage.set('Publish the form first — citizens can only consent to an active published version.');
      return;
    }

    const body = { user_id: userId, form_id: f.id, version, channel: 'web' as const };
    this.acting.set(true);
    this.apiMessage.set(null);

    this.consentApi.grant(body).subscribe({
      next: (grant) => {
        this.lastGrant.set(grant);
        this.lastApiTrace.set(`POST /api/v1/consents\n${JSON.stringify(body, null, 2)}\n\n→ ${JSON.stringify(grant, null, 2)}`);
        this.acting.set(false);
        this.screen.set('success');
        this.refreshPreviewData();
        this.loadUserConsents();
      },
      error: (err) => {
        this.acting.set(false);
        this.apiMessage.set(formatApiErrorMessage(err));
      },
    });
  }

  declineConsent(): void {
    const f = this.selectedForm();
    const userId = this.auth.getUserUuid();
    const version = this.previewVersion() ?? resolvePublishVersion(f!);
    const consentId = String(this.consentCheck()?.['consent_id'] ?? this.userConsentsRaw()[0]?.['id'] ?? '');

    if (!consentId) {
      this.lastApiTrace.set('// Decline (UI only) — no existing consent_id from check API');
      this.screen.set('declined');
      return;
    }

    if (!f?.id || !userId || !version) return;

    const body = { user_id: userId, form_id: f.id, version, channel: 'web' as const };
    this.acting.set(true);

    this.consentApi.decline(consentId, body).subscribe({
      next: (res) => {
        this.lastApiTrace.set(`POST /api/v1/consents/${consentId}/decline\n${JSON.stringify(body, null, 2)}\n\n→ ${JSON.stringify(res, null, 2)}`);
        this.acting.set(false);
        this.screen.set('declined');
      },
      error: (err) => {
        this.acting.set(false);
        this.apiMessage.set(formatApiErrorMessage(err));
        this.screen.set('declined');
      },
    });
  }

  withdrawConsent(item: CitizenConsentRow): void {
    this.acting.set(true);
    this.consentApi.withdraw(item.id, { reason: 'Withdrawn in citizen preview', channel: 'web' }).subscribe({
      next: (res) => {
        this.lastApiTrace.set(`POST /api/v1/consents/${item.id}/withdraw\n\n→ ${JSON.stringify(res, null, 2)}`);
        this.acting.set(false);
        this.loadUserConsents();
      },
      error: (err) => {
        this.acting.set(false);
        this.apiMessage.set(formatApiErrorMessage(err));
      },
    });
  }
}

function formatDate(raw: unknown): string {
  if (!raw) return '—';
  const s = String(raw);
  return s.length >= 10 ? s.slice(0, 10) : s;
}
