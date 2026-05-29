import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map, catchError, of } from 'rxjs';
import { FoodItem } from '../models/meal-plan.model';

@Injectable({ providedIn: 'root' })
export class FoodFactsApiService {
  private readonly searchUrl = 'https://world.openfoodfacts.org/cgi/search.pl';
  private readonly productUrl = 'https://world.openfoodfacts.org/api/v0/product';
  private readonly corsProxy = 'https://corsproxy.io/?';

  constructor(private http: HttpClient) {}

  search(query: string): Observable<FoodItem[]> {
    const params = new HttpParams()
      .set('search_terms', query)
      .set('page_size', '20')
      .set('action', 'process')
      .set('json', '1');

    const url = `${this.corsProxy}${encodeURIComponent(this.searchUrl + '?' + params.toString())}`;

    return this.http.get<any>(url).pipe(
      map((res) => {
        const products = res?.products || [];
        return products.map((p: any) => this.mapProduct(p));
      }),
      catchError(() => of([]))
    );
  }

  getProduct(barcode: string): Observable<FoodItem> {
    const url = `${this.corsProxy}${encodeURIComponent(`${this.productUrl}/${barcode}.json`)}`;

    return this.http.get<any>(url).pipe(
      map((res) => this.mapProduct(res?.product)),
      catchError(() => of({
        id: '', name: '', energy_kcal: 0, carbohydrates_g: 0, proteins_g: 0, fat_g: 0
      }))
    );
  }

  private mapProduct(p: any): FoodItem {
    const nutriments = p?.nutriments || {};
    return {
      id: p?.code || p?.id || Math.random().toString(36).substring(2, 9),
      name: p?.product_name || p?.product_name_en || 'Sconosciuto',
      energy_kcal: nutriments['energy-kcal_100g'] || nutriments['energy-kcal'] || 0,
      carbohydrates_g: nutriments['carbohydrates_100g'] || 0,
      proteins_g: nutriments['proteins_100g'] || 0,
      fat_g: nutriments['fat_100g'] || 0,
      fiber_g: nutriments['fiber_100g'] || 0,
      salt_g: nutriments['salt_100g'] || 0,
      barcode: p?.code,
    };
  }
}
