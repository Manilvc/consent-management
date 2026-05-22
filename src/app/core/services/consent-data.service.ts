import { Injectable, inject, signal, computed } from '@angular/core';
import { forkJoin, of, catchError, tap, map, switchMap } from 'rxjs';
import { ConsentForm, FormStatus } from '../models/consent-form.model';
import { AuditEntry } from '../models/audit.model';
import { ConsentUser } from '../models/user.model';
import { Organisation } from '../models/organisation.model';
import { ConsentTrendPoint, FormsByStatus } from '../models/analytics.model';
import { FormService } from './form.service';
import { FormVersionService } from './form-version.service';
import { AuditApiService } from './audit-api.service';
import { AnalyticsApiService } from './analytics-api.service';
import { OrgService } from './org.service';
import { UserService } from './user.service';
import {
  extractItems, extractVersions, unwrapApiData, mapForm, mapVersion, mapAuditEntry, mapTrendPoint,
  mapUser, mapOrg, syntheticVersionFromForm, inferDraftVersion
} from '../utils/api-mapper';
import { INITIAL_FORM_VERSION } from '../utils/form-builder.mapper';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class ConsentDataService {
  private formApi = inject(FormService);
  private versionApi = inject(FormVersionService);
  private auditApi = inject(AuditApiService);
  private analyticsApi = inject(AnalyticsApiService);
  private orgApi = inject(OrgService);
  private userApi = inject(UserService);
  private auth = inject(AuthService);

  readonly loading = signal(false);
  readonly loadingFormId = signal<string | null>(null);
  readonly error = signal<string | null>(null);

  readonly forms = signal<ConsentForm[]>([]);
  readonly audit = signal<AuditEntry[]>([]);
  /** Logged-in user from GET /users/{user_uuid} where user_uuid = JWT `sub`. */
  readonly me = signal<ConsentUser | null>(null);
  readonly users = signal<ConsentUser[]>([]);
  readonly orgs = signal<Organisation[]>([]);
  readonly consentTrend = signal<ConsentTrendPoint[]>([]);
  readonly analyticsSummary = signal<Record<string, unknown> | null>(null);

  readonly formsByStatus = computed<FormsByStatus>(() => {
    const m: FormsByStatus = { active: 0, draft: 0, in_review: 0, deactivated: 0 };
    for (const f of this.forms()) {
      if (f.status === 'active') m.active++;
      else if (f.status === 'draft') m.draft++;
      else if (f.status === 'in_review') m.in_review++;
      else if (f.status === 'deactivated') m.deactivated++;
      if (f.draftVersion) {
        const dv = f.versions.find(v => v.version === f.draftVersion);
        if (dv?.status === 'in_review') m.in_review++;
      }
    }
    return m;
  });

  constructor() {
    if (this.auth.isAuthenticated()) {
      this.loadAll();
    }
  }

  loadAll(): void {
    if (!this.auth.isAuthenticated()) return;
    this.loading.set(true);
    this.error.set(null);
    const orgId = this.auth.currentUser()?.org_id ?? undefined;
    forkJoin({
      forms: this.formApi.list({ limit: 100 }).pipe(catchError(() => of([]))),
      audit: this.auditApi.list({ limit: 100 }).pipe(catchError(() => of([]))),
      trend: this.analyticsApi.getConsentTrend(30).pipe(catchError(() => of([]))),
      summary: this.analyticsApi.getSummary().pipe(catchError(() => of(null))),
      orgs: this.orgApi.list(1, 50).pipe(catchError(() => of([]))),
      me: this.loadCurrentUser(),
      users: orgId
        ? this.userApi.list(orgId, 1, 50).pipe(catchError(() => of([])))
        : of([]),
    }).subscribe({
      next: ({ forms, audit, trend, summary, orgs, me, users }) => {
        this.forms.set(extractItems<Record<string, unknown>>(forms).map(mapForm));
        this.audit.set(extractItems<Record<string, unknown>>(audit).map(mapAuditEntry));
        this.consentTrend.set(extractItems<Record<string, unknown>>(trend).map(mapTrendPoint));
        this.analyticsSummary.set(summary ? unwrapApiData<Record<string, unknown>>(summary) : null);
        this.orgs.set(extractItems<Record<string, unknown>>(orgs).map(mapOrg));
        this.me.set(me);
        const team = extractItems<Record<string, unknown>>(users).map(mapUser);
        this.users.set(me ? this.mergeUsers(me, team) : team);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(err?.message ?? 'Failed to load data from API');
      },
    });
  }

  loadForm(formId: string): void {
    this.loadingFormId.set(formId);
    forkJoin({
      form: this.formApi.get(formId),
      versions: this.versionApi.list(formId).pipe(catchError(() => of([]))),
    }).pipe(
      map(({ form, versions }) => {
        const formRaw = unwrapApiData<Record<string, unknown>>(form);
        const mapped = mapForm(formRaw);
        mapped.versions = extractVersions(versions).map(mapVersion);
        if (mapped.versions.length === 0) {
          mapped.versions = [syntheticVersionFromForm(formRaw, mapped)];
        }
        mapped.draftVersion = inferDraftVersion(formRaw, mapped.status, mapped.activeVersion, mapped.versions)
          ?? mapped.draftVersion
          ?? mapped.versions[0]?.version
          ?? ((mapped.status === 'draft' || mapped.status === 'in_review') && !mapped.activeVersion
            ? INITIAL_FORM_VERSION
            : null);
        return mapped;
      })
    ).subscribe({
      next: (f) => {
        this.upsertForm(f);
        this.loadingFormId.set(null);
      },
      error: () => this.loadingFormId.set(null),
    });
  }

  reloadAudit(filters?: Parameters<AuditApiService['list']>[0]): void {
    this.auditApi.list(filters).subscribe({
      next: (res) => this.audit.set(extractItems<Record<string, unknown>>(res).map(mapAuditEntry)),
    });
  }

  reloadAnalytics(): void {
    forkJoin({
      trend: this.analyticsApi.getConsentTrend(30),
      summary: this.analyticsApi.getSummary(),
    }).subscribe({
      next: ({ trend, summary }) => {
        this.consentTrend.set(extractItems<Record<string, unknown>>(trend).map(mapTrendPoint));
        this.analyticsSummary.set(unwrapApiData<Record<string, unknown>>(summary));
      },
    });
  }

  getFormById(id: string): ConsentForm | undefined {
    return this.forms().find(f => f.id === id);
  }

  getUserById(id: string): ConsentUser | undefined {
    const current = this.me();
    if (current && current.id === id) return current;
    return this.users().find(u => u.id === id);
  }

  /** Fetch profile for the logged-in user (JWT `sub` → user_uuid). */
  private loadCurrentUser() {
    const userUuid = this.auth.getUserUuid();
    if (!userUuid) return of(null);
    return this.userApi.get(userUuid).pipe(
      map(res => mapUser(unwrapApiData<Record<string, unknown>>(res))),
      catchError(() => of(null))
    );
  }

  private mergeUsers(me: ConsentUser, team: ConsentUser[]): ConsentUser[] {
    const rest = team.filter(u => u.id !== me.id);
    return [me, ...rest];
  }

  getFormStats() {
    const summary = this.analyticsSummary();
    if (summary) {
      return {
        activeForms: Number(summary['active_forms'] ?? summary['activeForms'] ?? 0),
        draftForms: Number(summary['draft_forms'] ?? summary['draftForms'] ?? 0),
        inReviewForms: Number(summary['in_review_forms'] ?? summary['inReviewForms'] ?? 0),
        totalConsents: Number(summary['total_consents'] ?? summary['totalConsents'] ?? 0),
        pending: Number(summary['pending_reconsent'] ?? summary['pendingReconsent'] ?? 0),
        withdrawn: Number(summary['withdrawals'] ?? summary['withdrawn'] ?? 0),
      };
    }
    const forms = this.forms();
    return {
      activeForms: forms.filter(f => f.status === 'active').length,
      draftForms: forms.filter(f => f.status === 'draft').length,
      inReviewForms: forms.filter(f => f.versions.some(v => v.status === 'in_review')).length,
      totalConsents: forms.reduce((s, f) => s + f.consents.granted, 0),
      pending: forms.reduce((s, f) => s + f.pendingReConsent, 0),
      withdrawn: forms.reduce((s, f) => s + f.consents.withdrawn, 0),
    };
  }

  updateFormStatus(id: string, status: FormStatus, reason?: string): void {
    const req$ = status === 'active'
      ? this.formApi.activate(id)
      : status === 'deactivated'
        ? this.formApi.deactivate(id, { reason: reason ?? 'Deactivated by admin', notify_dpo: false })
        : of(null);

    req$.pipe(
      switchMap(() => this.formApi.get(id)),
      tap((form) => {
        const mapped = mapForm(unwrapApiData<Record<string, unknown>>(form));
        const existing = this.getFormById(id);
        if (existing) mapped.versions = existing.versions;
        this.upsertForm(mapped);
      })
    ).subscribe();
  }

  addForm(form: ConsentForm): void {
    this.forms.update(forms => [form, ...forms]);
  }

  private upsertForm(form: ConsentForm): void {
    this.forms.update(forms => {
      const idx = forms.findIndex(f => f.id === form.id);
      if (idx >= 0) {
        const next = [...forms];
        next[idx] = form;
        return next;
      }
      return [form, ...forms];
    });
  }
}
