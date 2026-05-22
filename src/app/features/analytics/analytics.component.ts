import { Component, ChangeDetectionStrategy, inject, computed } from '@angular/core';
import { ConsentDataService } from '../../core/services/consent-data.service';
import { FormatNumberPipe } from '../../shared/pipes/format-number.pipe';

@Component({
  selector: 'app-analytics',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormatNumberPipe],
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h1 class="page-title">Analytics</h1>
          <p class="page-subtitle">Consent activity trends, form performance, and DPDP compliance metrics for your organisation.</p>
        </div>
        <div class="row">
          <button class="btn sm">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" style="width:14px;height:14px"><path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M4 21h16"/></svg>
            Export report
          </button>
        </div>
      </div>

      <!-- Summary stats -->
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:20px">
        <div class="stat">
          <div class="stat-label">Total consents (30d)</div>
          <div class="stat-value">{{ totalGranted30d() | formatNumber }}</div>
          <div class="stat-delta up"><span>▲ +8.4%</span> <span class="muted">vs prev. 30d</span></div>
        </div>
        <div class="stat">
          <div class="stat-label">Withdrawals (30d)</div>
          <div class="stat-value">{{ totalWithdrawn30d() | formatNumber }}</div>
          <div class="stat-delta down"><span>▼ 1.4%</span> <span class="muted">of granted</span></div>
        </div>
        <div class="stat">
          <div class="stat-label">Peak day</div>
          <div class="stat-value">{{ peakDay().value | formatNumber }}</div>
          <div class="stat-delta"><span class="muted">{{ peakDay().date }}</span></div>
        </div>
        <div class="stat">
          <div class="stat-label">Daily avg. grants</div>
          <div class="stat-value">{{ dailyAvg() | formatNumber }}</div>
          <div class="stat-delta"><span class="muted">Last 30 days</span></div>
        </div>
      </div>

      <!-- Main charts row -->
      <div style="display:grid;grid-template-columns:1fr 280px;gap:16px;margin-bottom:16px">

        <!-- Bar chart — daily consents -->
        <div class="card">
          <div class="row" style="justify-content:space-between;align-items:center;margin-bottom:16px">
            <div class="sect-title" style="margin-bottom:0">Daily consents granted · last 30 days</div>
            <div class="row" style="gap:12px;font-size:11.5px;color:var(--fg-muted)">
              <span class="row" style="gap:4px;align-items:center"><span style="width:10px;height:10px;border-radius:2px;background:var(--accent);display:inline-block"></span>Granted</span>
              <span class="row" style="gap:4px;align-items:center"><span style="width:10px;height:10px;border-radius:2px;background:var(--c-warn);display:inline-block"></span>Withdrawn</span>
            </div>
          </div>
          <div style="position:relative;height:180px">
            <svg [attr.viewBox]="'0 0 ' + chartW + ' 180'" style="width:100%;height:100%">
              <!-- Y-axis grid lines -->
              @for (line of yLines(); track line.y) {
                <line [attr.x1]="40" [attr.y1]="line.y" [attr.x2]="chartW - 8" [attr.y2]="line.y"
                      stroke="var(--border)" stroke-width="0.8"/>
                <text [attr.x]="36" [attr.y]="line.y + 3" text-anchor="end"
                      fill="var(--fg-subtle)" font-size="9">{{ line.label }}</text>
              }
              <!-- Bars -->
              @for (b of bars(); track b.i) {
                <!-- Granted bar -->
                <rect [attr.x]="b.x" [attr.y]="b.y" [attr.width]="barW() - 2" [attr.height]="b.h"
                      fill="var(--accent)" rx="2" opacity="0.85"/>
                <!-- Withdrawn bar stacked on top would overlap; show as overlay -->
                <rect [attr.x]="b.x" [attr.y]="b.y - b.wh" [attr.width]="barW() - 2" [attr.height]="b.wh"
                      fill="var(--c-warn)" rx="2" opacity="0.7"/>
              }
              <!-- X-axis labels (every 5th day) -->
              @for (b of bars(); track b.i) {
                @if (b.i % 5 === 0) {
                  <text [attr.x]="b.x + (barW() - 2) / 2" [attr.y]="178" text-anchor="middle"
                        fill="var(--fg-subtle)" font-size="9">{{ b.label }}</text>
                }
              }
            </svg>
          </div>
        </div>

        <!-- Donut — forms by status -->
        <div class="card">
          <div class="sect-title" style="margin-bottom:16px">Forms by status</div>
          <div style="display:flex;flex-direction:column;align-items:center">
            <svg viewBox="0 0 120 120" style="width:120px;height:120px;margin-bottom:12px">
              @for (seg of donutSegments(); track seg.status) {
                <path [attr.d]="seg.d" [attr.fill]="seg.color" stroke="var(--bg-surface)" stroke-width="2"/>
              }
              <text x="60" y="56" text-anchor="middle" font-size="18" font-weight="600" fill="var(--fg-default)">{{ totalForms() }}</text>
              <text x="60" y="70" text-anchor="middle" font-size="9" fill="var(--fg-muted)">forms</text>
            </svg>
            <div style="width:100%;display:flex;flex-direction:column;gap:6px">
              @for (seg of donutSegments(); track seg.status) {
                <div class="row" style="justify-content:space-between;align-items:center;font-size:12px">
                  <div class="row" style="gap:6px;align-items:center">
                    <span style="width:8px;height:8px;border-radius:50%;flex-shrink:0" [style.background]="seg.color"></span>
                    <span>{{ seg.label }}</span>
                  </div>
                  <span class="mono fw-500">{{ seg.value }}</span>
                </div>
              }
            </div>
          </div>
        </div>
      </div>

      <!-- Top forms + pending re-consent -->
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px">

        <!-- Top forms by consents -->
        <div class="card">
          <div class="sect-title" style="margin-bottom:12px">Top forms by consents granted</div>
          <div style="display:flex;flex-direction:column;gap:10px">
            @for (f of topForms(); track f.id) {
              <div>
                <div class="row" style="justify-content:space-between;margin-bottom:3px;font-size:12.5px">
                  <span class="fw-500">{{ f.name }}</span>
                  <span class="muted mono">{{ f.granted | formatNumber }}</span>
                </div>
                <div style="height:6px;background:var(--bg-field);border-radius:3px;overflow:hidden">
                  <div style="height:100%;background:var(--accent);border-radius:3px;transition:width .4s"
                       [style.width]="f.pct + '%'"></div>
                </div>
              </div>
            }
          </div>
        </div>

        <!-- Pending re-consent table -->
        <div class="card">
          <div class="sect-title" style="margin-bottom:12px">Pending re-consent</div>
          <table class="table" style="margin:0">
            <thead>
              <tr>
                <th>Form</th>
                <th style="width:110px;text-align:right">Pending</th>
                <th style="width:80px;text-align:right">% of grants</th>
              </tr>
            </thead>
            <tbody>
              @for (r of pendingTable(); track r.id) {
                <tr>
                  <td style="font-size:12.5px">{{ r.name }}</td>
                  <td class="text-right">
                    @if (r.pending > 0) {
                      <span class="pill warn" style="font-size:11px"><span class="dot"></span>{{ r.pending | formatNumber }}</span>
                    } @else {
                      <span class="subtle" style="font-size:12px">—</span>
                    }
                  </td>
                  <td class="text-right muted mono" style="font-size:12px">{{ r.pct }}%</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `
})
export class AnalyticsComponent {
  private data = inject(ConsentDataService);

  readonly chartW = 560;
  readonly barW = computed(() => (this.chartW - 48) / 30);
  readonly chartH = 160;

  readonly totalGranted30d = computed(() =>
    this.data.consentTrend().reduce((s, p) => s + p.granted, 0)
  );

  readonly totalWithdrawn30d = computed(() =>
    this.data.consentTrend().reduce((s, p) => s + p.withdrawn, 0)
  );

  readonly peakDay = computed(() => {
    const trend = this.data.consentTrend();
    const max = trend.reduce((best, p) => p.granted > best.granted ? p : best, trend[0]);
    return { value: max.granted, date: max.date.slice(5) };
  });

  readonly dailyAvg = computed(() => {
    const trend = this.data.consentTrend();
    return Math.round(trend.reduce((s, p) => s + p.granted, 0) / trend.length);
  });

  readonly yLines = computed(() => {
    const maxVal = Math.max(...this.data.consentTrend().map(p => p.granted));
    const step = Math.ceil(maxVal / 4 / 5000) * 5000;
    const lines = [];
    for (let v = 0; v <= maxVal; v += step) {
      const y = this.chartH - (v / maxVal) * this.chartH + 10;
      lines.push({ y, label: v >= 1000 ? (v / 1000).toFixed(0) + 'k' : String(v) });
    }
    return lines;
  });

  readonly bars = computed(() => {
    const trend = this.data.consentTrend();
    const maxVal = Math.max(...trend.map(p => p.granted));
    const bw = this.barW();
    return trend.map((p, i) => {
      const h = Math.max(2, (p.granted / maxVal) * this.chartH);
      const wh = Math.max(1, (p.withdrawn / maxVal) * this.chartH);
      return {
        i,
        x: 42 + i * bw,
        y: 10 + this.chartH - h,
        h,
        wh,
        label: p.date.slice(5),
      };
    });
  });

  readonly totalForms = computed(() => this.data.forms().length);

  readonly donutSegments = computed(() => {
    const forms = this.data.forms();
    const counts: Record<string, number> = { active: 0, draft: 0, in_review: 0, deactivated: 0 };
    for (const f of forms) {
      if (counts[f.status] !== undefined) counts[f.status]++;
    }
    const colors: Record<string, string> = {
      active: 'var(--c-active)', draft: '#94a3b8',
      in_review: 'var(--c-review)', deactivated: 'var(--c-deact)',
    };
    const labels: Record<string, string> = {
      active: 'Active', draft: 'Draft', in_review: 'In Review', deactivated: 'Deactivated',
    };
    const total = Object.values(counts).reduce((s, v) => s + v, 0) || 1;
    const segments: { status: string; label: string; value: number; color: string; d: string }[] = [];
    let angle = -Math.PI / 2;
    const cx = 60, cy = 60, r = 46, ir = 30;
    for (const [status, value] of Object.entries(counts)) {
      if (!value) continue;
      const slice = (value / total) * 2 * Math.PI;
      const x1 = cx + r * Math.cos(angle);
      const y1 = cy + r * Math.sin(angle);
      const x2 = cx + r * Math.cos(angle + slice);
      const y2 = cy + r * Math.sin(angle + slice);
      const ix1 = cx + ir * Math.cos(angle);
      const iy1 = cy + ir * Math.sin(angle);
      const ix2 = cx + ir * Math.cos(angle + slice);
      const iy2 = cy + ir * Math.sin(angle + slice);
      const large = slice > Math.PI ? 1 : 0;
      const d = `M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} L ${ix2} ${iy2} A ${ir} ${ir} 0 ${large} 0 ${ix1} ${iy1} Z`;
      segments.push({ status, label: labels[status], value, color: colors[status], d });
      angle += slice;
    }
    return segments;
  });

  readonly topForms = computed(() => {
    const forms = [...this.data.forms()].sort((a, b) => b.consents.granted - a.consents.granted);
    const max = forms[0]?.consents.granted || 1;
    return forms.slice(0, 5).map(f => ({
      id: f.id,
      name: f.name,
      granted: f.consents.granted,
      pct: Math.round((f.consents.granted / max) * 100),
    }));
  });

  readonly pendingTable = computed(() =>
    this.data.forms()
      .filter(f => f.consents.granted > 0)
      .map(f => ({
        id: f.id,
        name: f.name,
        pending: f.pendingReConsent,
        pct: f.consents.granted ? ((f.pendingReConsent / f.consents.granted) * 100).toFixed(1) : '0.0',
      }))
      .sort((a, b) => b.pending - a.pending)
      .slice(0, 6)
  );
}
