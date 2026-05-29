import { Injectable } from '@angular/core';
import { BehaviorSubject, Subject, Observable, debounceTime, distinctUntilChanged, switchMap, of, catchError } from 'rxjs';
import { FoodItem } from '../models/meal-plan.model';
import { FoodFactsApiService } from './food-facts-api.service';

@Injectable({ providedIn: 'root' })
export class FoodSearchService {
  private query$ = new Subject<string>();
  private results = new BehaviorSubject<FoodItem[]>([]);
  private loading = new BehaviorSubject<boolean>(false);
  private error = new BehaviorSubject<string | null>(null);

  results$: Observable<FoodItem[]> = this.results.asObservable();
  loading$: Observable<boolean> = this.loading.asObservable();
  error$: Observable<string | null> = this.error.asObservable();

  constructor(private api: FoodFactsApiService) {
    this.query$.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      switchMap((query) => {
        if (!query || query.trim().length < 2) {
          this.results.next([]);
          this.loading.next(false);
          this.error.next(null);
          return of([]);
        }
        this.loading.next(true);
        this.error.next(null);
        return this.api.search(query).pipe(
          catchError((err) => {
            this.error.next('Errore nella ricerca');
            this.loading.next(false);
            return of([]);
          })
        );
      })
    ).subscribe((items) => {
      this.results.next(items);
      this.loading.next(false);
    });
  }

  search(query: string): void {
    this.query$.next(query);
  }

  clear(): void {
    this.results.next([]);
    this.loading.next(false);
    this.error.next(null);
  }
}
