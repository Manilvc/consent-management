import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'relativeTime', standalone: true, pure: true })
export class RelativeTimePipe implements PipeTransform {
  transform(iso: string | null | undefined): string {
    if (!iso) return '—';
    const now = Date.now();
    const delta = Math.max(0, now - new Date(iso).getTime()) / 1000;
    if (delta < 60)           return `${Math.floor(delta)}s ago`;
    if (delta < 3600)         return `${Math.floor(delta / 60)}m ago`;
    if (delta < 86400)        return `${Math.floor(delta / 3600)}h ago`;
    if (delta < 86400 * 30)   return `${Math.floor(delta / 86400)}d ago`;
    if (delta < 86400 * 365)  return `${Math.floor(delta / (86400 * 30))}mo ago`;
    return `${Math.floor(delta / (86400 * 365))}y ago`;
  }
}
