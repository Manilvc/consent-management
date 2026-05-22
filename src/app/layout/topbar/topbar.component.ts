import { Component, ChangeDetectionStrategy, inject, computed } from '@angular/core';
import { Router } from '@angular/router';

interface Crumb { label: string; link?: string; here?: boolean; }

@Component({
  selector: 'app-topbar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="topbar">
      <div class="tb-crumbs">
        <span class="muted" style="display:inline-flex;align-items:center;gap:6px">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" style="width:14px;height:14px"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z"/></svg>
          Consent
        </span>
        @for (crumb of crumbs(); track $index) {
          <span class="sep">/</span>
          @if (crumb.link) {
            <span style="cursor:default" (click)="router.navigate([crumb.link])">{{ crumb.label }}</span>
          } @else {
            <span class="here">{{ crumb.label }}</span>
          }
        }
      </div>

      <div class="tb-search">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" class="ic"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>
        <input placeholder="Search forms, users, audit entries…"/>
        <kbd>⌘K</kbd>
      </div>

      <button class="tb-action">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" style="width:14px;height:14px"><path d="M6 9a6 6 0 1 1 12 0c0 5 2 7 2 7H4s2-2 2-7z"/><path d="M10 21a2 2 0 0 0 4 0"/></svg>
      </button>
      <button class="tb-action primary" (click)="router.navigate(['/forms/new'])">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="width:14px;height:14px"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
        New consent form
      </button>
    </header>
  `
})
export class TopbarComponent {
  readonly router = inject(Router);

  readonly crumbs = computed<Crumb[]>(() => {
    const url = this.router.url.split('?')[0];
    if (url === '/dashboard' || url === '/') return [{ label: 'Consent Forms', here: true }];
    if (url === '/forms/new')  return [{ label: 'Consent Forms', link: '/dashboard' }, { label: 'New form', here: true }];
    if (url.startsWith('/forms/') && url.endsWith('/edit')) return [{ label: 'Consent Forms', link: '/dashboard' }, { label: 'Edit form', here: true }];
    if (url.startsWith('/forms/')) return [{ label: 'Consent Forms', link: '/dashboard' }, { label: 'Form detail', here: true }];
    if (url === '/audit')            return [{ label: 'Audit Log', here: true }];
    if (url === '/analytics')        return [{ label: 'Analytics', here: true }];
    if (url === '/settings')         return [{ label: 'Settings', here: true }];
    if (url === '/citizen-preview')  return [{ label: 'Citizen Preview', here: true }];
    return [];
  });
}
