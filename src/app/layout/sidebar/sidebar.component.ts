import { Component, ChangeDetectionStrategy, inject, computed } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ConsentDataService } from '../../core/services/consent-data.service';
import { AuthService } from '../../core/services/auth.service';

interface NavItem {
  section?: string;
  id?: string;
  label?: string;
  icon?: string;
  countKey?: 'forms' | 'audit';
}

const ICONS: Record<string, string> = {
  list: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/></svg>`,
  audit: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="1"/><path d="M4 9h16"/><path d="M9 4v16"/></svg>`,
  bar: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 20h18"/><path d="M6 16V9"/><path d="M11 16V5"/><path d="M16 16v-7"/><path d="M20 16v-4"/></svg>`,
  user: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 20c1-4 5-6 8-6s7 2 8 6"/></svg>`,
  gear: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .4 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.4 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.4l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .4-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.4-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.4H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.4l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.4 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>`,
};

@Component({
  selector: 'app-sidebar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <aside class="sb">
      <div class="sb-brand">
        <div class="sb-brand-mark">DL</div>
        <div style="flex:1;min-width:0">
          <div class="sb-brand-name">DigiLocker</div>
          <div class="sb-brand-sub">Consent Manager</div>
        </div>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="width:14px;height:14px;color:var(--fg-subtle)"><path d="M6 9l6 6 6-6"/></svg>
      </div>

      @for (item of NAV; track $index) {
        @if (item.section) {
          <div class="sb-section">{{ item.section }}</div>
        } @else {
          <div class="sb-item" [class.active]="isActive(item.id!)" (click)="navigate(item.id!)">
            <span class="ic" [innerHTML]="getIcon(item.icon!)"></span>
            <span>{{ item.label }}</span>
            @if (item.countKey) {
              <span class="count">{{ counts()[item.countKey] }}</span>
            }
          </div>
        }
      }

      <div class="sb-org">
        <span class="sb-org-avatar" [style.background]="profile().color">{{ profile().initials }}</span>
        <div style="flex:1;min-width:0;line-height:1.25">
          <div style="font-size:12.5px;font-weight:500">{{ profile().name }}</div>
          <div style="font-size:11px;color:var(--fg-subtle)">{{ profile().subtitle }}</div>
        </div>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="width:13px;height:13px;color:var(--fg-subtle)"><path d="M6 9l6 6 6-6"/></svg>
      </div>
    </aside>
  `
})
export class SidebarComponent {
  private router = inject(Router);
  private data = inject(ConsentDataService);
  private auth = inject(AuthService);

  readonly profile = computed(() => {
    const me = this.data.me();
    const role = this.auth.currentUser()?.role ?? 'user';
    const org = this.data.orgs().find(o => o.id === this.auth.currentUser()?.orgId);
    const roleLabel = role.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
    return {
      name: me?.name || 'Signed in',
      initials: me?.initials || role.slice(0, 2).toUpperCase() || '??',
      color: me?.color || '#4f46e5',
      subtitle: org ? `${roleLabel} · ${org.name}` : roleLabel,
    };
  });

  readonly NAV: NavItem[] = [
    { section: 'Workspace' },
    { id: 'dashboard',       label: 'Consent Forms',  icon: 'list',  countKey: 'forms' },
    { id: 'audit',           label: 'Audit Log',      icon: 'audit', countKey: 'audit' },
    { id: 'analytics',       label: 'Analytics',      icon: 'bar' },
    { section: 'Citizen' },
    { id: 'citizen-preview', label: 'Citizen Preview',icon: 'user' },
    { section: 'Org' },
    { id: 'settings',        label: 'Settings',       icon: 'gear' },
  ];

  readonly counts = computed(() => ({
    forms: this.data.forms().length,
    audit: this.data.audit().length,
  }));

  isActive(id: string): boolean {
    const url = this.router.url;
    if (id === 'dashboard') return url === '/dashboard' || url.startsWith('/forms');
    return url.startsWith('/' + id);
  }

  navigate(id: string): void {
    this.router.navigate(['/' + id]);
  }

  getIcon(name: string): string {
    return ICONS[name] ?? '';
  }
}
