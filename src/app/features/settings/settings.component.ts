import { Component, ChangeDetectionStrategy, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ConsentDataService } from '../../core/services/consent-data.service';

type SettingsTab = 'org' | 'policies' | 'team' | 'security';

@Component({
  selector: 'app-settings',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule],
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h1 class="page-title">Settings</h1>
          <p class="page-subtitle">Organisation profile, DPDP compliance policies, team members, and security configuration.</p>
        </div>
        <button class="btn primary sm" (click)="save()">
          @if (saved()) {
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:14px;height:14px"><path d="M20 6L9 17l-5-5"/></svg>
            Saved
          } @else {
            Save changes
          }
        </button>
      </div>

      <!-- Tabs -->
      <div class="tabs" style="margin-bottom:20px">
        @for (t of TABS; track t.id) {
          <div class="tab" [class.active]="activeTab() === t.id" (click)="activeTab.set(t.id)">{{ t.label }}</div>
        }
      </div>

      <!-- Org Profile -->
      @if (activeTab() === 'org') {
        <div style="max-width:600px;display:flex;flex-direction:column;gap:16px">
          <div class="card">
            <div class="sect-title">Organisation profile</div>
            <div style="margin-top:12px;display:flex;flex-direction:column;gap:12px">
              <div class="row" style="gap:16px;align-items:center">
                <div class="avatar" style="background:#1f6feb;width:56px;height:56px;font-size:20px;border-radius:12px">DL</div>
                <div>
                  <div style="font-size:13px;font-weight:500;margin-bottom:2px">DigiLocker</div>
                  <div class="muted" style="font-size:12px">Issuer · Government of India</div>
                  <button class="btn sm" style="margin-top:6px">Change logo</button>
                </div>
              </div>
              <div class="field">
                <label class="field-label">Organisation name</label>
                <input class="input" [(ngModel)]="orgName" placeholder="Organisation name"/>
              </div>
              <div class="field">
                <label class="field-label">DPDP Registration ID</label>
                <input class="input" [(ngModel)]="dpdpId" placeholder="e.g. DPDP-2023-XXXXXX"/>
                <div class="muted" style="font-size:11.5px;margin-top:3px">Issued by the Data Protection Board of India. Required for DPDP §13 compliance.</div>
              </div>
              <div class="field">
                <label class="field-label">Data Protection Officer (DPO)</label>
                <input class="input" [(ngModel)]="dpoName" placeholder="Full name"/>
              </div>
              <div class="field">
                <label class="field-label">DPO email</label>
                <input class="input" type="email" [(ngModel)]="dpoEmail" placeholder="dpo@organisation.gov.in"/>
              </div>
              <div class="field">
                <label class="field-label">Registered address</label>
                <textarea class="textarea" [(ngModel)]="orgAddress" rows="3" placeholder="Registered address for DPDP notices"></textarea>
              </div>
            </div>
          </div>

          <div class="card">
            <div class="sect-title">Branding</div>
            <div style="margin-top:12px;display:flex;flex-direction:column;gap:10px">
              <div class="field">
                <label class="field-label">Primary colour (consent form accent)</label>
                <div class="row" style="gap:8px;align-items:center">
                  <input type="color" [(ngModel)]="brandColor" style="width:36px;height:28px;border:none;background:none;cursor:pointer;padding:0"/>
                  <input class="input" [(ngModel)]="brandColor" style="width:100px;font-family:var(--font-mono)" placeholder="#4f46e5"/>
                </div>
              </div>
              <div class="field">
                <label class="field-label">Consent modal header text</label>
                <input class="input" [(ngModel)]="modalHeader" placeholder="e.g. DigiLocker · Consent Request"/>
              </div>
            </div>
          </div>
        </div>
      }

      <!-- Default policies -->
      @if (activeTab() === 'policies') {
        <div style="max-width:640px;display:flex;flex-direction:column;gap:16px">
          <div class="banner info">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="ic"><circle cx="12" cy="12" r="9"/><path d="M12 8v5"/><circle cx="12" cy="16" r="0.8" fill="currentColor"/></svg>
            <div>These are <strong>default values</strong> pre-filled when creating a new consent form. Individual forms can override any of these settings.</div>
          </div>

          <div class="card">
            <div class="sect-title">Default legal & retention policy</div>
            <div style="margin-top:12px;display:flex;flex-direction:column;gap:12px">
              <div class="field">
                <label class="field-label">Default legal basis</label>
                <select class="select" [(ngModel)]="defaultLegalBasis">
                  <option value="consent">Explicit Consent (DPDP §6)</option>
                  <option value="contract">Contractual necessity</option>
                  <option value="legal_obligation">Legal obligation</option>
                  <option value="legitimate_interest">Legitimate interest</option>
                </select>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
                <div class="field">
                  <label class="field-label">Default retention (days)</label>
                  <input class="input" type="number" [(ngModel)]="defaultRetention" min="1" max="2555"/>
                </div>
                <div class="field">
                  <label class="field-label">Default consent expiry (days)</label>
                  <input class="input" type="number" [(ngModel)]="defaultExpiry" min="1" max="3650"/>
                </div>
              </div>
              <div class="field">
                <label class="field-label">Default versioning policy</label>
                <select class="select" [(ngModel)]="defaultVersionPolicy">
                  <option value="force_reconsent">Force re-consent on version change</option>
                  <option value="silent_minor">Silent minor update (wording only)</option>
                  <option value="invalidate">Invalidate old grants immediately</option>
                </select>
              </div>
            </div>
          </div>

          <div class="card">
            <div class="sect-title">Default user rights</div>
            <div style="margin-top:10px;display:flex;flex-direction:column;gap:8px">
              @for (r of USER_RIGHTS; track r.id) {
                <div class="row" style="justify-content:space-between;align-items:flex-start">
                  <div>
                    <div style="font-size:13px;font-weight:500">{{ r.label }}</div>
                    <div class="muted" style="font-size:12px">{{ r.desc }}</div>
                  </div>
                  <div class="toggle" [class.on]="r.on" (click)="r.on = !r.on" [style.flex-shrink]="0"></div>
                </div>
              }
            </div>
          </div>

          <div class="card">
            <div class="sect-title">Re-consent threshold</div>
            <div style="margin-top:10px">
              <div class="field">
                <label class="field-label">Alert when pending re-consent exceeds</label>
                <div class="row" style="gap:8px;align-items:center">
                  <input class="input" type="number" [(ngModel)]="reConsentThreshold" min="100" step="100" style="width:120px"/>
                  <span class="muted" style="font-size:13px">users</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      }

      <!-- Team -->
      @if (activeTab() === 'team') {
        <div style="max-width:640px;display:flex;flex-direction:column;gap:16px">
          <div class="card">
            <div class="row" style="justify-content:space-between;align-items:center;margin-bottom:12px">
              <div class="sect-title" style="margin-bottom:0">Team members</div>
              <button class="btn sm primary">Invite member</button>
            </div>
            <table class="table">
              <thead>
                <tr>
                  <th>Member</th>
                  <th style="width:120px">Role</th>
                  <th style="width:120px">Status</th>
                  <th style="width:80px"></th>
                </tr>
              </thead>
              <tbody>
                @for (m of teamMembers; track m.id) {
                  <tr>
                    <td>
                      <div class="row" style="gap:8px;align-items:center">
                        <span class="avatar" [style.background]="m.color" style="width:28px;height:28px;font-size:11px">{{ m.initials }}</span>
                        <div>
                          <div style="font-size:13px;font-weight:500">{{ m.name }}</div>
                          <div class="muted" style="font-size:11.5px">{{ m.email }}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <select class="select" style="height:26px;font-size:12px" [(ngModel)]="m.role">
                        <option value="admin">Admin</option>
                        <option value="editor">Editor</option>
                        <option value="viewer">Viewer</option>
                      </select>
                    </td>
                    <td><span class="pill active" style="font-size:10.5px"><span class="dot"></span>Active</span></td>
                    <td>
                      <button class="btn ghost icon sm" style="font-size:12px;color:var(--c-err)">Remove</button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <div class="card">
            <div class="sect-title">Role permissions</div>
            <div style="margin-top:10px">
              <table class="table">
                <thead>
                  <tr>
                    <th>Permission</th>
                    <th style="text-align:center;width:80px">Admin</th>
                    <th style="text-align:center;width:80px">Editor</th>
                    <th style="text-align:center;width:80px">Viewer</th>
                  </tr>
                </thead>
                <tbody>
                  @for (p of PERMISSIONS; track p.label) {
                    <tr>
                      <td style="font-size:12.5px">{{ p.label }}</td>
                      <td style="text-align:center">
                        @if (p.admin) { <svg viewBox="0 0 24 24" fill="none" stroke="var(--c-active)" stroke-width="2.2" style="width:14px;height:14px"><path d="M20 6L9 17l-5-5"/></svg> }
                        @else { <span class="subtle" style="font-size:12px">—</span> }
                      </td>
                      <td style="text-align:center">
                        @if (p.editor) { <svg viewBox="0 0 24 24" fill="none" stroke="var(--c-active)" stroke-width="2.2" style="width:14px;height:14px"><path d="M20 6L9 17l-5-5"/></svg> }
                        @else { <span class="subtle" style="font-size:12px">—</span> }
                      </td>
                      <td style="text-align:center">
                        @if (p.viewer) { <svg viewBox="0 0 24 24" fill="none" stroke="var(--c-active)" stroke-width="2.2" style="width:14px;height:14px"><path d="M20 6L9 17l-5-5"/></svg> }
                        @else { <span class="subtle" style="font-size:12px">—</span> }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        </div>
      }

      <!-- Security -->
      @if (activeTab() === 'security') {
        <div style="max-width:600px;display:flex;flex-direction:column;gap:16px">
          <div class="card">
            <div class="sect-title">Authentication</div>
            <div style="margin-top:12px;display:flex;flex-direction:column;gap:10px">
              @for (s of securityToggles; track s.id) {
                <div class="row" style="justify-content:space-between;align-items:flex-start">
                  <div>
                    <div style="font-size:13px;font-weight:500">{{ s.label }}</div>
                    <div class="muted" style="font-size:12px">{{ s.desc }}</div>
                  </div>
                  <div class="toggle" [class.on]="s.on" (click)="s.on = !s.on" style="flex-shrink:0"></div>
                </div>
              }
            </div>
          </div>

          <div class="card">
            <div class="sect-title">API access</div>
            <div style="margin-top:10px;display:flex;flex-direction:column;gap:10px">
              <div class="field">
                <div class="field-label">API key</div>
                <div class="row" style="gap:8px;align-items:center">
                  <input class="input" [type]="showApiKey() ? 'text' : 'password'"
                         value="cm_live_sk_•••••••••••••••••••••••••••••••••" readonly style="flex:1;font-family:var(--font-mono);font-size:12px"/>
                  <button class="btn sm" (click)="showApiKey.set(!showApiKey())">
                    {{ showApiKey() ? 'Hide' : 'Show' }}
                  </button>
                  <button class="btn sm">Copy</button>
                </div>
              </div>
              <button class="btn sm danger" style="align-self:flex-start">Rotate API key</button>
            </div>
          </div>

          <div class="card">
            <div class="sect-title" style="color:var(--c-err)">Danger zone</div>
            <div style="margin-top:10px;display:flex;flex-direction:column;gap:10px">
              <div class="row" style="justify-content:space-between;align-items:center">
                <div>
                  <div style="font-size:13px;font-weight:500">Export all data</div>
                  <div class="muted" style="font-size:12px">Download all consent records, forms, and audit log. DPDP §12 compliant export.</div>
                </div>
                <button class="btn sm">Export</button>
              </div>
              <div class="row" style="justify-content:space-between;align-items:center">
                <div>
                  <div style="font-size:13px;font-weight:500">Delete organisation</div>
                  <div class="muted" style="font-size:12px">Permanently delete your org. Audit records are archived per DPDP §12 before deletion.</div>
                </div>
                <button class="btn sm danger">Delete org</button>
              </div>
            </div>
          </div>
        </div>
      }
    </div>
  `
})
export class SettingsComponent {
  private data = inject(ConsentDataService);

  readonly activeTab = signal<SettingsTab>('org');
  readonly saved = signal(false);
  readonly showApiKey = signal(false);

  readonly TABS = [
    { id: 'org' as SettingsTab, label: 'Organisation' },
    { id: 'policies' as SettingsTab, label: 'Default policies' },
    { id: 'team' as SettingsTab, label: 'Team' },
    { id: 'security' as SettingsTab, label: 'Security' },
  ];

  orgName = 'DigiLocker';
  dpdpId = 'DPDP-2023-DL-00042';
  dpoName = 'Rajesh Sharma';
  dpoEmail = 'dpo@digilocker.gov.in';
  orgAddress = 'Ministry of Electronics & IT, Electronics Niketan, CGO Complex, New Delhi 110003';
  brandColor = '#4f46e5';
  modalHeader = 'DigiLocker · Consent Request';
  defaultLegalBasis = 'consent';
  defaultRetention = 180;
  defaultExpiry = 365;
  defaultVersionPolicy = 'force_reconsent';
  reConsentThreshold = 10000;

  readonly USER_RIGHTS = [
    { id: 'withdraw', label: 'Right to withdraw', desc: 'User can revoke consent at any time (DPDP §6)', on: true },
    { id: 'access', label: 'Right to access', desc: 'User can view all data collected under consent', on: true },
    { id: 'delete', label: 'Right to erasure', desc: 'User can request deletion of personal data', on: true },
    { id: 'portability', label: 'Right to portability', desc: 'User can download their data in machine-readable format', on: false },
    { id: 'correction', label: 'Right to correction', desc: 'User can request correction of inaccurate data (DPDP §12)', on: false },
  ];

  readonly teamMembers = [
    { id: 't1', name: 'Rajesh Sharma', email: 'rajesh.s@digilocker.gov.in', initials: 'RS', color: '#4f46e5', role: 'admin' },
    { id: 't2', name: 'Neeta Patel',   email: 'neeta.p@digilocker.gov.in',  initials: 'NP', color: '#0ea5a4', role: 'editor' },
    { id: 't3', name: 'Kavya Reddy',   email: 'kavya.r@digilocker.gov.in',  initials: 'KR', color: '#d97706', role: 'editor' },
  ];

  readonly PERMISSIONS = [
    { label: 'Publish consent forms',        admin: true,  editor: false, viewer: false },
    { label: 'Edit draft forms',             admin: true,  editor: true,  viewer: false },
    { label: 'View forms and analytics',     admin: true,  editor: true,  viewer: true  },
    { label: 'Export consent records',       admin: true,  editor: false, viewer: false },
    { label: 'Manage team members',          admin: true,  editor: false, viewer: false },
    { label: 'Deactivate / archive forms',   admin: true,  editor: false, viewer: false },
    { label: 'View audit log',               admin: true,  editor: true,  viewer: true  },
  ];

  readonly securityToggles = [
    { id: 's1', label: 'Multi-factor authentication (MFA)', desc: 'Require MFA for all admin logins', on: true },
    { id: 's2', label: 'Single Sign-On (SSO)', desc: 'Enable SAML 2.0 / OIDC SSO for your domain', on: false },
    { id: 's3', label: 'Session timeout', desc: 'Automatically log out after 60 minutes of inactivity', on: true },
    { id: 's4', label: 'IP allowlist', desc: 'Restrict admin access to specific IP ranges', on: false },
  ];

  save(): void {
    this.saved.set(true);
    setTimeout(() => this.saved.set(false), 2000);
  }
}
