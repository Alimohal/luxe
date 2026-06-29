import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'search',
  standalone: true
})
export class SearchPipe implements PipeTransform {
  transform(items: any[], query: string, fields: string[] = ['name', 'brand', 'category']): any[] {
    if (!items) return [];
    if (!query || !query.trim()) return items;
    const q = query.toLowerCase().trim();
    return items.filter(item =>
      fields.some(field => {
        const val = item[field];
        return typeof val === 'string' && val.toLowerCase().includes(q);
      })
    );
  }
}
