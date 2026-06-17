import {
  Component, ChangeDetectionStrategy, inject, signal, computed, effect, OnInit
} from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { NgTemplateOutlet, TitleCasePipe } from '@angular/common';
import { switchMap, of } from 'rxjs';
import { ConsentDataService } from '../../core/services/consent-data.service';
import { FormService } from '../../core/services/form.service';
import { FormVersionService } from '../../core/services/form-version.service';
import { AuthService } from '../../core/services/auth.service';
import { ConsentDraft, DataField, UserRight } from '../../core/models';
import {
  toCreateFormRequest, toCreateVersionRequest, extractFormId, extractVersionId,
  sanitizeFormCode, codeFromFormName, FORM_CODE_PATTERN
} from '../../core/utils/form-builder.mapper';
import { formatApiErrorMessage } from '../../core/utils/api-mapper';

function blankDraft(): ConsentDraft {
  return {
    name: '', code: '', description: '', purpose: '', orgId: '',
    dataFields: [{ id: 'df_' + Math.random().toString(36).slice(2,8), name: '', type: 'string', required: false, note: '' }],
    legalBasis: 'consent', retentionDays: 180, expiryDays: 365,
    thirdParties: [], userRights: ['withdraw', 'access', 'delete'],
    customBody: '<p>By clicking <strong>I Agree</strong>, you authorise DigiLocker to share the selected attributes with the requesting entity for the stated purpose.</p>',
    versionStrategy: 'force_reconsent',
  };
}

const STEPS = [
  { id: 'basics',     label: 'Basics' },
  { id: 'fields',     label: 'Data fields' },
  { id: 'compliance', label: 'Compliance' },
  { id: 'content',    label: 'Content' },
  { id: 'review',     label: 'Review & publish' },
];

const DATA_TYPES = ['identifier','string','date','enum','object','image'];
const ALL_RIGHTS: { id: UserRight; label: string }[] = [
  { id: 'withdraw',    label: 'Right to withdraw' },
  { id: 'access',      label: 'Right to access' },
  { id: 'delete',      label: 'Right to erasure' },
  { id: 'portability', label: 'Right to portability' },
  { id: 'correction',  label: 'Right to correction' },
];

@Component({
  selector: 'app-form-builder',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, NgTemplateOutlet, TitleCasePipe],
  template: `
    <div class="page" style="max-width:920px">
      <!-- Header -->
      <div class="page-header">
        <div>
          <h1 class="page-title">New consent form</h1>
          <p class="page-subtitle">Define what data you collect, why, and how citizens can revoke. This becomes a new <span class="mono">v0.9 draft</span> — promote to v1.0 by publishing.</p>
        </div>
        <div class="row" style="gap:8px">
          @if (saveOk()) {
            <span class="pill active" style="height:30px"><span class="dot"></span> Draft saved</span>
          }
          <button class="btn" (click)="router.navigate(['/dashboard'])">Cancel</button>
          <button class="btn" [disabled]="saving()" (click)="saveDraft()">
            @if (saving()) { Saving… } @else { Save as draft }
          </button>
          <button class="btn primary" [disabled]="errCount() > 0 || saving()" (click)="openSubmitModal()">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" style="width:14px;height:14px"><path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/></svg>
            Submit for review
          </button>
        </div>
      </div>

      @if (apiError()) {
        <div class="banner err" style="margin-bottom:12px">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="ic"><path d="M12 3l10 18H2L12 3z"/><path d="M12 10v5"/><circle cx="12" cy="18" r="0.8" fill="currentColor"/></svg>
          {{ apiError() }}
        </div>
      }

      <!-- Banners -->
      <div class="col" style="gap:8px;margin-bottom:12px">
        @if (errCount() > 0 && anyTouched()) {
          <div class="banner err">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="ic"><path d="M12 3l10 18H2L12 3z"/><path d="M12 10v5"/><circle cx="12" cy="18" r="0.8" fill="currentColor"/></svg>
            <div><strong>{{ errCount() }} {{ errCount() === 1 ? 'issue' : 'issues' }} blocking publish</strong><div style="margin-top:2px">Fix the highlighted fields, then submit.</div></div>
          </div>
        }
        @if (warnCount() > 0) {
          <div class="banner warn">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="ic"><path d="M12 3l10 18H2L12 3z"/><path d="M12 10v5"/><circle cx="12" cy="18" r="0.8" fill="currentColor"/></svg>
            <div><strong>{{ warnCount() }} {{ warnCount() === 1 ? 'warning' : 'warnings' }} to review</strong><div style="margin-top:2px">These won't block publish.</div></div>
          </div>
        }
      </div>

      <!-- Wizard card -->
      <div class="card" style="padding:0;overflow:hidden;margin-top:4px">
        <!-- Stepper -->
        <div style="padding:14px 20px;border-bottom:1px solid var(--border-subtle)">
          <div class="stepper">
            @for (s of STEPS; track s.id; let i = $index) {
              @if (i > 0) {
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="step-sep" style="width:13px;height:13px"><path d="M9 6l6 6-6 6"/></svg>
              }
              <div class="step" [class.active]="stepIdx() === i" [class.done]="i < stepIdx()" [class.step-error]="stepHasError(s.id) && i < stepIdx()" (click)="stepIdx.set(i)">
                <span class="num">
                  @if (stepHasError(s.id) && i < stepIdx()) { ! }
                  @else if (i < stepIdx()) { ✓ }
                  @else { {{ i + 1 }} }
                </span>
                <span>{{ s.label }}</span>
              </div>
            }
          </div>
        </div>

        <!-- Step content -->
        <div style="padding:22px 24px 26px">
          @switch (STEPS[stepIdx()].id) {
            @case ('basics') { <ng-container *ngTemplateOutlet="stepBasics"/> }
            @case ('fields') { <ng-container *ngTemplateOutlet="stepFields"/> }
            @case ('compliance') { <ng-container *ngTemplateOutlet="stepCompliance"/> }
            @case ('content') { <ng-container *ngTemplateOutlet="stepContent"/> }
            @case ('review') { <ng-container *ngTemplateOutlet="stepReview"/> }
          }
        </div>

        <!-- Footer nav -->
        <div style="padding:12px 20px;border-top:1px solid var(--border-subtle);display:flex;align-items:center;justify-content:space-between;background:var(--bg-subtle)">
          <button class="btn" [disabled]="stepIdx() === 0" (click)="stepIdx.set(stepIdx() - 1)">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="width:14px;height:14px"><path d="M15 6l-6 6 6 6"/></svg>
            Back
          </button>
          <div class="muted" style="font-size:12px">Step {{ stepIdx() + 1 }} of {{ STEPS.length }} · <span class="mono">{{ STEPS[stepIdx()].label }}</span></div>
          @if (stepIdx() < STEPS.length - 1) {
            <button class="btn primary" (click)="tryNext()">
              Next
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="width:14px;height:14px"><path d="M9 6l6 6-6 6"/></svg>
            </button>
          } @else {
            <button class="btn primary" [disabled]="errCount() > 0 || saving()" (click)="openSubmitModal()">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" style="width:14px;height:14px"><path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/></svg>
              Submit for review
            </button>
          }
        </div>
      </div>
    </div>

    <!-- Publish modal -->
    @if (showPublish()) {
      <div class="modal-backdrop" (click)="showPublish.set(false)">
        <div class="modal" (click)="$event.stopPropagation()">
          <div class="modal-hd">
            <h3 class="modal-title">Submit v0.9 for legal review</h3>
            <p class="modal-sub">Once approved by your reviewer, the form will be promoted to v1.0 and published.</p>
          </div>
          <div class="modal-body">
            <div class="col gap-12">
              @if (apiError()) {
                <div class="banner err">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="ic"><path d="M12 3l10 18H2L12 3z"/><path d="M12 10v5"/><circle cx="12" cy="18" r="0.8" fill="currentColor"/></svg>
                  {{ apiError() }}
                </div>
              }
              <div class="banner info">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="ic"><circle cx="12" cy="12" r="9"/><path d="M12 8v.01"/><path d="M11 12h1v5h1"/></svg>
                <div><strong>Versioning policy:</strong> when a new version is published, existing users keep their current consent active until they re-accept the new one.</div>
              </div>
              <div class="field">
                <label class="label">Reviewer</label>
                <select class="select">
                  <option>Legal &amp; DPDP Compliance team</option>
                  <option>Data Protection Officer (Anita Rao)</option>
                </select>
              </div>
              <div class="field">
                <label class="label">Note for reviewer <span class="optional">Optional</span></label>
                <textarea class="textarea" [(ngModel)]="reviewerNote" placeholder="Anything they should know about this version?"></textarea>
              </div>
            </div>
          </div>
          <div class="modal-ft">
            <button class="btn" (click)="showPublish.set(false)">Cancel</button>
            <button class="btn primary" [disabled]="saving()" (click)="confirmPublish()">
              @if (saving()) { Submitting… } @else {
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" style="width:14px;height:14px"><path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/></svg>
              Submit for review
              }
            </button>
          </div>
        </div>
      </div>
    }

    <!-- ── Step templates ── -->
    <ng-template #stepBasics>
      <div class="col gap-16">
        <div class="sect-title">Basics</div>
        <div class="field">
          <label class="label">Form name <span class="req">*</span></label>
          <input class="input" [class.has-err]="showErr('name')"
            [ngModel]="draft().name" (ngModelChange)="setDraft({name:$event})"
            (blur)="touch('name')" placeholder="Aadhaar Verification Consent" maxlength="80"/>
          @if (showErr('name')) { <div class="err-msg"><span>⚠</span> {{ errors()['name'] }}</div> }
          @else { <div class="help">Shown to citizens at the top of the consent card.</div> }
        </div>
        <div class="field-row">
          <div class="field">
            <label class="label">Form code <span class="req">*</span></label>
            <input class="input mono" [class.has-err]="showErr('code')"
              [ngModel]="draft().code" (ngModelChange)="onCodeInput($event)"
              (blur)="onCodeBlur()" placeholder="AADHAAR_KYC_V3" maxlength="30"/>
            @if (showErr('code')) { <div class="err-msg"><span>⚠</span> {{ errors()['code'] }}</div> }
            @else { <div class="help">Uppercase letters, digits, and underscores only (e.g. AADHAAR_KYC_V3). Locked after first publish.</div> }
          </div>
          <div class="field">
            <label class="label">Initial version</label>
            <input class="input mono" disabled value="v0.9"/>
          </div>
        </div>
        @if (needsOrgPicker()) {
          <div class="field">
            <label class="label">Organisation <span class="req">*</span></label>
            <select class="select" [class.has-err]="showErr('orgId')"
              [ngModel]="draft().orgId" (ngModelChange)="setDraft({orgId:$event})" (blur)="touch('orgId')">
              <option value="">Select organisation…</option>
              @for (o of data.orgs(); track o.id) {
                <option [value]="o.id">{{ o.name }} ({{ o.short }})</option>
              }
            </select>
            @if (showErr('orgId')) { <div class="err-msg"><span>⚠</span> {{ errors()['orgId'] }}</div> }
            @else { <div class="help">Required for super-admin accounts without an assigned org.</div> }
          </div>
        }
        <div class="field">
          <label class="label">Short description <span class="req">*</span></label>
          <textarea class="textarea" rows="2" [class.has-err]="showErr('description')"
            [ngModel]="draft().description" (ngModelChange)="setDraft({description:$event})"
            (blur)="touch('description')" placeholder="Allow DigiLocker to share your Aadhaar identity attributes…" maxlength="200"></textarea>
          @if (showErr('description')) { <div class="err-msg"><span>⚠</span> {{ errors()['description'] }}</div> }
          @else { <div class="help">{{ draft().description.length }}/200 characters · shown in dashboards.</div> }
        </div>
        <div class="field">
          <label class="label">Purpose of data collection <span class="req">*</span></label>
          <textarea class="textarea" rows="4" [class.has-err]="showErr('purpose')"
            [ngModel]="draft().purpose" (ngModelChange)="setDraft({purpose:$event})"
            (blur)="touch('purpose')" placeholder="We will use your Aadhaar number to verify your identity…" maxlength="600"></textarea>
          @if (showErr('purpose')) { <div class="err-msg"><span>⚠</span> {{ errors()['purpose'] }}</div> }
          @else { <div class="help">{{ draft().purpose.length }}/600 characters · be specific.</div> }
        </div>
      </div>
    </ng-template>

    <ng-template #stepFields>
      <div class="col gap-16">
        <div class="sect-title">Data fields requested ({{ draft().dataFields.length }})</div>
        <div class="muted" style="font-size:12px;margin-bottom:4px">
          The exact attributes shared. Mark fields as required only when necessary — DPDP principle of data minimisation.
        </div>
        @if (errors()['dataFields'] && touched()['fields']) {
          <div class="err-msg"><span>⚠</span> {{ errors()['dataFields'] }}</div>
        }
        <div class="col" style="gap:8px">
          @for (f of draft().dataFields; track f.id; let i = $index) {
            <div class="field-card" [style.border-color]="(touched()['fields'] && (errors()['df_' + i + '_name'] || errors()['df_' + i + '_dup'])) ? '#d92d20' : 'var(--border-subtle)'">
              <svg viewBox="0 0 24 24" fill="currentColor" style="width:14px;height:14px;color:var(--fg-faint);cursor:default"><circle cx="9" cy="6" r="1.4"/><circle cx="9" cy="12" r="1.4"/><circle cx="9" cy="18" r="1.4"/><circle cx="15" cy="6" r="1.4"/><circle cx="15" cy="12" r="1.4"/><circle cx="15" cy="18" r="1.4"/></svg>
              <div style="flex:1;display:grid;grid-template-columns:minmax(140px,1.4fr) 130px minmax(120px,1fr) 100px 30px;gap:10px;align-items:center">
                <input class="input" style="height:30px" [class.has-err]="touched()['fields'] && errors()['df_' + i + '_name']"
                  [ngModel]="f.name" (ngModelChange)="updateField(i, {name:$event})"
                  (blur)="touch('fields')" placeholder="e.g. Aadhaar number"/>
                <select class="select" style="height:30px" [ngModel]="f.type" (ngModelChange)="updateField(i, {type:$event})">
                  @for (dt of DATA_TYPES; track dt) {
                    <option [value]="dt">{{ dt | titlecase }}</option>
                  }
                </select>
                <input class="input" style="height:30px" [ngModel]="f.note" (ngModelChange)="updateField(i, {note:$event})" placeholder="Note (e.g. masked, last 4)"/>
                <div class="toggle-row" (click)="updateField(i, {required:!f.required})" style="cursor:default">
                  <span class="toggle" [class.on]="f.required"></span>
                  <span style="font-size:12px">{{ f.required ? 'Required' : 'Optional' }}</span>
                </div>
                <button class="btn ghost icon" (click)="removeField(i)" [disabled]="draft().dataFields.length === 1">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" style="width:14px;height:14px"><path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/></svg>
                </button>
              </div>
            </div>
          }
        </div>
        <div class="row" style="margin-top:6px;gap:8px">
          <button class="btn" (click)="addField()">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="width:14px;height:14px"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
            Add field
          </button>
          <span class="muted" style="font-size:12px">{{ requiredFieldCount() }} required · {{ optionalFieldCount() }} optional</span>
        </div>
        @if (warnings()['dataFields']) {
          <div class="warn-msg"><span>⚠</span> {{ warnings()['dataFields'] }}</div>
        }
      </div>
    </ng-template>

    <ng-template #stepCompliance>
      <div class="col gap-20">
        <div>
          <div class="sect-title">Legal basis</div>
          <div class="field-row">
            <div class="field">
              <label class="label">Basis under DPDP Act <span class="req">*</span></label>
              <select class="select" [(ngModel)]="draft().legalBasis" (ngModelChange)="setDraft({legalBasis:$event})">
                <option value="consent">Explicit consent</option>
                <option value="contract">Contract performance</option>
                <option value="legal_obligation">Legal obligation</option>
                <option value="legitimate_interest">Legitimate interest</option>
                <option value="vital_interest">Vital interest</option>
              </select>
            </div>
            <div class="field">
              <label class="label">Versioning policy</label>
              <select class="select" [(ngModel)]="draft().versionStrategy" (ngModelChange)="setDraft({versionStrategy:$event})">
                <option value="force_reconsent">Existing users keep v(n-1) until re-accept</option>
                <option value="invalidate">Invalidate old version on publish</option>
                <option value="silent_minor">Silent minor, re-consent major</option>
              </select>
            </div>
          </div>
        </div>
        <div>
          <div class="sect-title">Retention &amp; expiry</div>
          <div class="field-row">
            <div class="field">
              <label class="label">Data retention period <span class="req">*</span></label>
              <div class="input-group">
                <input class="input" type="number" [class.has-err]="showErr('retentionDays')"
                  [(ngModel)]="draft().retentionDays" (ngModelChange)="setDraft({retentionDays:+$event})"
                  (blur)="touch('retentionDays')" min="1" max="3650"/>
                <span class="suffix">days</span>
              </div>
              @if (showErr('retentionDays')) { <div class="err-msg">{{ errors()['retentionDays'] }}</div> }
              @else if (warnings()['retentionDays']) { <div class="warn-msg">{{ warnings()['retentionDays'] }}</div> }
              @else { <div class="help">How long data is stored after consent ends.</div> }
            </div>
            <div class="field">
              <label class="label">Consent expiry (auto-revoke) <span class="req">*</span></label>
              <div class="input-group">
                <input class="input" type="number" [class.has-err]="showErr('expiryDays')"
                  [(ngModel)]="draft().expiryDays" (ngModelChange)="setDraft({expiryDays:+$event})"
                  (blur)="touch('expiryDays')" min="1" max="3650"/>
                <span class="suffix">days</span>
              </div>
              @if (showErr('expiryDays')) { <div class="err-msg">{{ errors()['expiryDays'] }}</div> }
              @else { <div class="help">Consent auto-revokes after this many days.</div> }
            </div>
          </div>
        </div>
        <div>
          <div class="sect-title">Third parties data is shared with</div>
          @if (draft().thirdParties.length === 0) {
            <div class="muted" style="font-size:12.5px;margin-bottom:8px">No third parties added. Data stays inside DigiLocker.</div>
          }
          <div class="col" style="gap:6px">
            @for (tp of draft().thirdParties; track $index; let i = $index) {
              <div class="row" style="gap:8px">
                <input class="input" style="flex:1" [ngModel]="tp" (ngModelChange)="updateThirdParty(i,$event)" placeholder="Entity name (e.g. HDFC Bank Ltd.)"/>
                <button class="btn ghost icon" (click)="removeThirdParty(i)">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" style="width:14px;height:14px"><path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/></svg>
                </button>
              </div>
            }
          </div>
          <div class="row" style="margin-top:8px">
            <button class="btn sm" (click)="addThirdParty()">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="width:14px;height:14px"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
              Add party
            </button>
          </div>
          @if (warnings()['thirdParties']) {
            <div class="warn-msg" style="margin-top:8px">⚠ {{ warnings()['thirdParties'] }}</div>
          }
        </div>
        <div>
          <div class="sect-title">User rights</div>
          <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px">
            @for (r of ALL_RIGHTS; track r.id) {
              <div class="row" style="padding:6px 0;gap:8px;cursor:default" (click)="toggleRight(r.id)">
                <span class="cb" [class.on]="draft().userRights.includes(r.id)"></span>
                <span style="font-size:12.5px">{{ r.label }}</span>
              </div>
            }
          </div>
          @if (warnings()['userRights']) {
            <div class="warn-msg" style="margin-top:8px">⚠ {{ warnings()['userRights'] }}</div>
          }
        </div>
      </div>
    </ng-template>

    <ng-template #stepContent>
      <div>
        <div class="sect-title">Citizen-facing consent body</div>
        <div class="muted" style="font-size:12px;margin-bottom:10px">
          Rich-text shown above the I Agree button. The data fields and third parties are auto-listed below on the citizen view.
        </div>
        <div class="card" style="padding:0;overflow:hidden">
          <div class="row" style="padding:6px 10px;gap:4px;border-bottom:1px solid var(--border-subtle);background:var(--bg-subtle)">
            <button class="btn ghost sm" style="font-weight:700">B</button>
            <button class="btn ghost sm" style="font-style:italic">I</button>
            <button class="btn ghost sm" style="text-decoration:underline">U</button>
            <span style="width:1px;height:18px;background:var(--border-subtle);margin:0 2px"></span>
            <button class="btn ghost sm">Link</button>
            <button class="btn ghost sm">List</button>
            <div style="flex:1"></div>
            <span class="muted" style="font-size:11px">Markdown &amp; limited HTML allowed</span>
          </div>
          <textarea class="textarea" [class.has-err]="showErr('customBody')"
            [(ngModel)]="draft().customBody" (ngModelChange)="setDraft({customBody:$event})"
            (blur)="touch('customBody')" style="border:0;border-radius:0;min-height:160px"></textarea>
        </div>
        @if (showErr('customBody')) { <div class="err-msg" style="margin-top:6px">⚠ {{ errors()['customBody'] }}</div> }
      </div>
    </ng-template>

    <ng-template #stepReview>
      <div class="col gap-20">
        <div class="banner ok">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="ic"><circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/></svg>
          <div><strong>Ready to submit</strong><div style="margin-top:2px">On approval, this becomes <span class="mono">v1.0</span> and is published.</div></div>
        </div>
        <div>
          <div class="sect-title">Summary</div>
          <div class="card" style="padding:4px 16px">
            @for (row of summaryRows(); track row.label) {
              <div style="display:grid;grid-template-columns:160px 1fr;padding:7px 0;border-top:1px solid var(--border-subtle);font-size:12.5px">
                <div class="muted">{{ row.label }}</div>
                <div [class.mono]="row.mono">{{ row.value || '—' }}</div>
              </div>
            }
          </div>
        </div>
        <!-- Citizen preview -->
        <div>
          <div class="sect-title">Citizen preview</div>
          <div style="background:linear-gradient(180deg,#f6f7fb 0%,#eef0f7 100%);padding:24px;border-radius:var(--r-md);border:1px solid var(--border-subtle)">
            <div style="max-width:460px;margin:0 auto;background:white;border-radius:14px;box-shadow:0 10px 30px rgba(15,17,21,.10);overflow:hidden">
              <div style="padding:14px 18px;display:flex;align-items:center;gap:10px;border-bottom:1px solid var(--border-subtle)">
                <div class="sb-brand-mark" style="width:24px;height:24px">DL</div>
                <div style="font-weight:600;font-size:13px">DigiLocker</div>
                <div style="flex:1"></div>
                <span class="pill review"><span class="dot"></span>Consent request</span>
              </div>
              <div style="padding:18px 18px 20px">
                <div style="font-size:11.5px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--fg-muted)">HDFC Bank is requesting</div>
                <h2 style="margin:6px 0 8px;font-size:18px">{{ draft().name || 'Untitled consent' }}</h2>
                <p style="margin:0;font-size:12.5px;color:var(--fg-muted)">{{ draft().description || 'Add a short description.' }}</p>
                <div style="margin-top:16px;padding:10px 12px;background:var(--bg-subtle);border-radius:8px;font-size:12px">
                  <strong>Why:</strong> {{ draft().purpose || 'Add a purpose statement.' }}
                </div>
                <div style="margin-top:14px">
                  <div style="font-size:11.5px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--fg-muted);margin-bottom:6px">Data shared ({{ draft().dataFields.length }})</div>
                  @for (f of draft().dataFields; track f.id) {
                    <div style="display:flex;align-items:center;justify-content:space-between;padding:5px 0;font-size:12.5px;border-bottom:1px dashed var(--border-subtle)">
                      <span>✓ {{ f.name || '(unnamed)' }}</span>
                      <span [style.background]="f.required ? 'var(--status-deact-bg)' : 'var(--bg-active)'" [style.color]="f.required ? 'var(--status-deact-fg)' : 'var(--fg-muted)'" style="font-size:10px;padding:1px 6px;border-radius:4px">{{ f.required ? 'Required' : 'Optional' }}</span>
                    </div>
                  }
                </div>
                <div style="margin-top:12px;font-size:11.5px;color:var(--fg-muted)">
                  Retention {{ draft().retentionDays }} days · Auto-revoke after {{ draft().expiryDays }} days · You can withdraw at any time.
                </div>
                <div style="margin-top:14px;display:grid;grid-template-columns:1fr 1fr;gap:8px">
                  <button class="btn">Decline</button>
                  <button class="btn primary">✓ I Agree</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </ng-template>
  `
})
export class FormBuilderComponent implements OnInit {
  readonly router = inject(Router);
  readonly data = inject(ConsentDataService);
  private formApi = inject(FormService);
  private versionApi = inject(FormVersionService);
  private auth = inject(AuthService);

  readonly STEPS = STEPS;
  readonly DATA_TYPES = DATA_TYPES;
  readonly ALL_RIGHTS = ALL_RIGHTS;

  readonly draft = signal<ConsentDraft>(blankDraft());
  readonly stepIdx = signal(0);
  readonly touched = signal<Record<string, boolean>>({});
  readonly showPublish = signal(false);
  readonly saveOk = signal(false);
  readonly saving = signal(false);
  readonly apiError = signal<string | null>(null);
  reviewerNote = '';

  readonly errors = computed(() => this.validate().errors);
  readonly warnings = computed(() => this.validate().warnings);
  readonly errCount = computed(() => Object.keys(this.errors()).length);
  readonly warnCount = computed(() => Object.keys(this.warnings()).length);
  readonly anyTouched = computed(() => Object.values(this.touched()).some(Boolean));
  readonly requiredFieldCount = computed(() => this.draft().dataFields.filter(f => f.required).length);
  readonly optionalFieldCount = computed(() => this.draft().dataFields.filter(f => !f.required).length);

  private autoFillDone = false;

  readonly needsOrgPicker = computed(() => {
    const user = this.auth.currentUser();
    return !user?.orgId && this.data.orgs().length > 0;
  });

  constructor() {
    effect(() => {
      const name = this.draft().name;
      if (!this.touched()['code'] && name && !this.autoFillDone) {
        const code = codeFromFormName(name);
        if (code.length >= 4 && FORM_CODE_PATTERN.test(code)) {
          this.draft.update(d => ({ ...d, code }));
        }
      }
    });
  }

  ngOnInit(): void {
    const user = this.auth.currentUser();
    if (user?.orgId) {
      this.setDraft({ orgId: user.orgId });
    } else if (this.data.orgs().length === 0) {
      this.data.loadAll();
    } else if (this.data.orgs().length === 1) {
      this.setDraft({ orgId: this.data.orgs()[0].id });
    }
  }

  setDraft(patch: Partial<ConsentDraft>): void {
    this.draft.update(d => ({ ...d, ...patch }));
  }

  onCodeInput(value: string): void {
    this.setDraft({ code: sanitizeFormCode(value) });
  }

  onCodeBlur(): void {
    this.touch('code');
    this.setDraft({ code: sanitizeFormCode(this.draft().code) });
  }

  touch(key: string): void {
    this.touched.update(t => ({ ...t, [key]: true }));
  }

  showErr(key: string): boolean {
    return !!(this.touched()[key] && this.errors()[key]);
  }

  stepHasError(stepId: string): boolean {
    const keys = Object.keys(this.errors());
    const stepKeys: Record<string, string[]> = {
      basics: ['name', 'code', 'description', 'purpose', 'orgId'],
      fields: ['dataFields'],
      compliance: ['retentionDays', 'expiryDays'],
      content: ['customBody'],
    };
    return (stepKeys[stepId] || []).some(k => keys.includes(k)) ||
      (stepId === 'fields' && keys.some(k => k.startsWith('df_')));
  }

  tryNext(): void {
    const stepId = STEPS[this.stepIdx()].id;
    const ks = Object.keys(this.errors()).filter(k => {
      if (stepId === 'basics')     return ['name','code','description','purpose','orgId'].includes(k);
      if (stepId === 'fields')     return k === 'dataFields' || k.startsWith('df_');
      if (stepId === 'compliance') return ['retentionDays','expiryDays'].includes(k);
      if (stepId === 'content')    return k === 'customBody';
      return false;
    });
    if (ks.length > 0) {
      this.touched.update(t => { const n = {...t}; ks.forEach(k => n[k] = true); n[stepId] = true; return n; });
      return;
    }
    if (this.stepIdx() < STEPS.length - 1) this.stepIdx.update(i => i + 1);
  }

  openSubmitModal(): void {
    this.touchAll();
    if (this.errCount() > 0) return;
    this.showPublish.set(true);
  }

  saveDraft(): void {
    this.persistForm(false);
  }

  confirmPublish(): void {
    this.persistForm(true);
  }

  private persistForm(submitForReview: boolean): void {
    this.touchAll();
    if (this.errCount() > 0) return;

    const orgId = this.resolveOrgId();
    const owner = this.auth.getUserUuid();
    if (!orgId) {
      this.apiError.set('Organisation is required. Select an organisation or contact your admin.');
      this.touch('orgId');
      return;
    }
    if (!owner) {
      this.apiError.set('You must be signed in to create a form.');
      return;
    }

    this.apiError.set(null);
    this.saving.set(true);

    const formBody = toCreateFormRequest(this.draft(), orgId, owner);
    const versionBody = toCreateVersionRequest(this.draft(), this.reviewerNote || null);

    this.formApi.create(formBody).pipe(
      switchMap(form => {
        const formId = extractFormId(form);
        return this.versionApi.create(formId, versionBody).pipe(
          switchMap(version => {
            const versionId = extractVersionId(version);
            if (submitForReview) {
              return this.versionApi.submit(formId, versionId, {
                reviewer_note: this.reviewerNote.trim() || null,
              }).pipe(switchMap(() => of(formId)));
            }
            return of(formId);
          })
        );
      })
    ).subscribe({
      next: (formId) => {
        this.saving.set(false);
        this.showPublish.set(false);
        this.saveOk.set(true);
        this.data.loadAll();
        setTimeout(() => this.saveOk.set(false), 2200);
        this.router.navigate(['/forms', formId]);
      },
      error: (err) => {
        this.saving.set(false);
        this.apiError.set(formatApiErrorMessage(err));
      },
    });
  }

  private resolveOrgId(): string | null {
    const user = this.auth.currentUser();
    if (user?.orgId) return user.orgId;
    const id = this.draft().orgId?.trim();
    return id || null;
  }

  private touchAll(): void {
    const keys = ['name', 'code', 'description', 'purpose', 'retentionDays', 'expiryDays', 'customBody', 'fields', 'orgId'];
    this.touched.update(t => {
      const n = { ...t };
      keys.forEach(k => n[k] = true);
      STEPS.forEach(s => n[s.id] = true);
      return n;
    });
  }

  addField(): void {
    this.draft.update(d => ({
      ...d,
      dataFields: [...d.dataFields, { id: 'df_' + Math.random().toString(36).slice(2,8), name: '', type: 'string', required: false, note: '' }]
    }));
  }

  updateField(idx: number, patch: Partial<DataField>): void {
    this.draft.update(d => ({
      ...d,
      dataFields: d.dataFields.map((f, i) => i === idx ? { ...f, ...patch } : f)
    }));
  }

  removeField(idx: number): void {
    this.draft.update(d => ({ ...d, dataFields: d.dataFields.filter((_, i) => i !== idx) }));
  }

  addThirdParty(): void {
    this.draft.update(d => ({ ...d, thirdParties: [...d.thirdParties, ''] }));
  }

  updateThirdParty(idx: number, val: string): void {
    this.draft.update(d => ({ ...d, thirdParties: d.thirdParties.map((x, i) => i === idx ? val : x) }));
  }

  removeThirdParty(idx: number): void {
    this.draft.update(d => ({ ...d, thirdParties: d.thirdParties.filter((_, i) => i !== idx) }));
  }

  toggleRight(id: UserRight): void {
    this.draft.update(d => ({
      ...d,
      userRights: d.userRights.includes(id) ? d.userRights.filter(r => r !== id) : [...d.userRights, id]
    }));
  }

  readonly summaryRows = computed(() => {
    const d = this.draft();
    const vsMap: Record<string, string> = {
      force_reconsent: 'Existing users keep v(n-1) until they re-accept',
      invalidate: 'Invalidate old version on publish',
      silent_minor: 'Silent for minor, re-consent for major',
    };
    return [
      { label: 'Name', value: d.name, mono: false },
      { label: 'Code', value: d.code, mono: true },
      { label: 'Description', value: d.description, mono: false },
      { label: 'Purpose', value: d.purpose.slice(0, 80) + (d.purpose.length > 80 ? '…' : ''), mono: false },
      { label: 'Legal basis', value: d.legalBasis, mono: false },
      { label: 'Retention', value: d.retentionDays + ' days', mono: false },
      { label: 'Auto-revoke', value: d.expiryDays + ' days', mono: false },
      { label: 'Versioning policy', value: vsMap[d.versionStrategy], mono: false },
      { label: 'User rights', value: d.userRights.join(', '), mono: false },
      { label: 'Third parties', value: d.thirdParties.filter(Boolean).join(', ') || '(none)', mono: false },
      { label: 'Data fields', value: d.dataFields.length + ' (' + d.dataFields.filter(f => f.required).length + ' required)', mono: false },
    ];
  });

  private validate(): { errors: Record<string,string>; warnings: Record<string,string> } {
    const d = this.draft();
    const existing = this.data.forms().map(f => f.name.toLowerCase());
    const errors: Record<string,string> = {};
    const warnings: Record<string,string> = {};

    if (!d.name || d.name.trim().length < 5) errors['name'] = 'Form name must be at least 5 characters.';
    else if (d.name.length > 80) errors['name'] = 'Keep the name under 80 characters.';
    else if (existing.includes(d.name.trim().toLowerCase())) errors['name'] = 'A form with this name already exists.';

    const code = sanitizeFormCode(d.code);
    if (!code) errors['code'] = 'Code is required.';
    else if (!FORM_CODE_PATTERN.test(code)) {
      errors['code'] = 'Use uppercase letters, digits, and underscores only (4–30 chars, must start with a letter).';
    } else if (this.data.forms().some(f => sanitizeFormCode(f.code) === code)) {
      errors['code'] = 'A form with this code already exists.';
    }

    if (this.needsOrgPicker() && !d.orgId?.trim()) errors['orgId'] = 'Select an organisation.';

    if (!d.description || d.description.trim().length < 20) errors['description'] = 'Describe the form (at least 20 characters).';
    if (!d.purpose || d.purpose.trim().length < 30) errors['purpose'] = 'Purpose statement must be specific (30+ characters).';
    else if (d.purpose.length > 600) errors['purpose'] = 'Keep the purpose under 600 characters.';

    if (!d.dataFields || d.dataFields.length === 0) {
      errors['dataFields'] = 'Add at least one data field.';
    } else {
      const dups: Record<string, number> = {};
      d.dataFields.forEach((f, i) => {
        if (!f.name || f.name.trim().length < 2) errors[`df_${i}_name`] = 'Field name required.';
        const key = (f.name || '').trim().toLowerCase();
        if (key) dups[key] = (dups[key] || 0) + 1;
      });
      d.dataFields.forEach((f, i) => {
        const key = (f.name || '').trim().toLowerCase();
        if (key && dups[key] > 1) errors[`df_${i}_dup`] = 'Duplicate field name.';
      });
      if (d.dataFields.length > 12) warnings['dataFields'] = 'More than 12 fields may discourage user acceptance.';
      if (d.dataFields.filter(f => f.required).length === 0) warnings['dataFields'] = 'At least one field is usually required.';
    }

    if (d.retentionDays < 1) errors['retentionDays'] = 'Retention must be at least 1 day.';
    else if (d.retentionDays > 1825) warnings['retentionDays'] = 'Retention > 5 years is unusual under DPDP guidance.';
    if (d.expiryDays < d.retentionDays) errors['expiryDays'] = 'Consent expiry must be ≥ retention period.';
    if (d.thirdParties.length === 0 && d.legalBasis === 'consent') warnings['thirdParties'] = 'No third parties listed — confirm data stays internal.';
    if (d.userRights.length < 3) warnings['userRights'] = 'DPDP recommends supporting withdraw, access, and delete at minimum.';
    if (!d.customBody || d.customBody.replace(/<[^>]+>/g, '').trim().length < 10) errors['customBody'] = 'Add a citizen-facing consent body.';

    return { errors, warnings };
  }
}
