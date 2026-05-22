import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { ExpiryReminderRequest, TestNotificationRequest } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private http = inject(HttpClient);
  private base = `${environment.apiBaseUrl}/api/v1/notifications`;

  sendExpiryReminder(body: ExpiryReminderRequest) {
    return this.http.post<any>(`${this.base}/expiry-reminder`, body);
  }

  getJobStatus(jobId: string) {
    return this.http.get<any>(`${this.base}/jobs/${jobId}`);
  }

  sendTestNotification(body: TestNotificationRequest) {
    return this.http.post<any>(`${this.base}/test`, body);
  }
}
