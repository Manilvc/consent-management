import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'formatNumber', standalone: true, pure: true })
export class FormatNumberPipe implements PipeTransform {
  transform(n: number | null | undefined): string {
    if (n == null) return '—';
    if (n >= 1e7)  return (n / 1e7).toFixed(2) + ' Cr';
    if (n >= 1e5)  return (n / 1e5).toFixed(2) + ' L';
    if (n >= 1000) return (n / 1000).toFixed(1) + 'k';
    return n.toLocaleString('en-IN');
  }
}
