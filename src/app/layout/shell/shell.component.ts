import { Component, ChangeDetectionStrategy, inject, OnInit } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SidebarComponent } from '../sidebar/sidebar.component';
import { TopbarComponent } from '../topbar/topbar.component';
import { ConsentDataService } from '../../core/services/consent-data.service';

@Component({
  selector: 'app-shell',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, SidebarComponent, TopbarComponent],
  template: `
    <div class="app">
      <app-sidebar/>
      <div class="main">
        <app-topbar/>
        <div class="content">
          <router-outlet/>
        </div>
      </div>
    </div>
  `
})
export class ShellComponent implements OnInit {
  private data = inject(ConsentDataService);

  ngOnInit(): void {
    if (this.data.forms().length === 0 && !this.data.loading()) {
      this.data.loadAll();
    }
  }
}
