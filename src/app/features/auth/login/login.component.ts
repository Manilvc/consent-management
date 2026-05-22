import { Component, ChangeDetectionStrategy, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';
import { ConsentDataService } from '../../../core/services/consent-data.service';

@Component({
  selector: 'app-login',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule],
  template: `
    <div style="min-height:100vh;display:flex;align-items:center;justify-content:center;background:var(--bg-base)">
      <div class="card" style="width:380px;padding:32px">
        <div style="margin-bottom:24px;text-align:center">
          <div style="font-size:22px;font-weight:700;color:var(--fg-default);margin-bottom:4px">DPDP Consent</div>
          <div class="muted" style="font-size:13px">Sign in to your organisation account</div>
        </div>

        @if (error()) {
          <div class="banner warn" style="margin-bottom:16px">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="ic"><path d="M12 3l10 18H2L12 3z"/><path d="M12 10v5"/><circle cx="12" cy="18" r="0.8" fill="currentColor"/></svg>
            {{ error() }}
          </div>
        }

        <div class="field" style="margin-bottom:12px">
          <label class="field-label">Email</label>
          <input class="input" type="email" [(ngModel)]="email" placeholder="admin@example.com" [disabled]="loading()"/>
        </div>
        <div class="field" style="margin-bottom:20px">
          <label class="field-label">Password</label>
          <input class="input" type="password" [(ngModel)]="password" placeholder="••••••••" [disabled]="loading()" (keydown.enter)="submit()"/>
        </div>
        <button class="btn primary" style="width:100%;justify-content:center" (click)="submit()" [disabled]="loading()">
          @if (loading()) {
            <span class="muted">Signing in…</span>
          } @else {
            Sign in
          }
        </button>
      </div>
    </div>
  `
})
export class LoginComponent {
  private auth = inject(AuthService);
  private data = inject(ConsentDataService);
  private router = inject(Router);

  email = '';
  password = '';
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  submit(): void {
    if (!this.email || !this.password) {
      this.error.set('Email and password are required.');
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    this.auth.login(this.email, this.password).subscribe({
      next: () => {
        this.data.loadAll();
        this.loading.set(false);
        this.router.navigate(['/dashboard']);
      },
      error: (err) => {
        this.loading.set(false);
        const body = err?.error;
        const detail = body?.detail ?? body?.message;
        const msg = Array.isArray(detail)
          ? detail.map((d: { msg?: string }) => d.msg).filter(Boolean).join('. ')
          : (typeof detail === 'string' ? detail : null);
        this.error.set(msg || 'Invalid credentials. Please try again.');
      }
    });
  }
}
