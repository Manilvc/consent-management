import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login/login.component').then(m => m.LoginComponent),
  },
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/shell/shell.component').then(m => m.ShellComponent),
    children: [
      {
        path: 'dashboard',
        loadComponent: () => import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent)
      },
      {
        path: 'forms/new',
        loadComponent: () => import('./features/form-builder/form-builder.component').then(m => m.FormBuilderComponent)
      },
      {
        path: 'forms/:id/edit',
        loadComponent: () => import('./features/form-builder/form-builder.component').then(m => m.FormBuilderComponent)
      },
      {
        path: 'forms/:id',
        loadComponent: () => import('./features/form-detail/form-detail.component').then(m => m.FormDetailComponent)
      },
      {
        path: 'audit',
        loadComponent: () => import('./features/audit-log/audit-log.component').then(m => m.AuditLogComponent)
      },
      {
        path: 'analytics',
        loadComponent: () => import('./features/analytics/analytics.component').then(m => m.AnalyticsComponent)
      },
      {
        path: 'settings',
        loadComponent: () => import('./features/settings/settings.component').then(m => m.SettingsComponent)
      },
      {
        path: 'citizen-preview',
        loadComponent: () => import('./features/citizen-preview/citizen-preview.component').then(m => m.CitizenPreviewComponent)
      },
    ]
  },
  { path: '**', redirectTo: 'dashboard' }
];
