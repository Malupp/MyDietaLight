import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, map } from 'rxjs';
import { Day, Meal, MealPlan, NutritionTotals } from '../models/meal-plan.model';
import { MealPlanPersistenceService } from './meal-plan-persistence.service';
import { NutritionService } from './nutrition.service';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class MealPlanService {
  private readonly days: Day[] = ['Lunedì','Martedì','Mercoledì','Giovedì','Venerdì','Sabato','Domenica'];

  private mealPlan$ = new BehaviorSubject<MealPlan>(this.createEmptyPlan());
  selectedDay$ = new BehaviorSubject<Day | null>(null);
  private synced = false;

  constructor(
    private persistence: MealPlanPersistenceService,
    private nutrition: NutritionService,
    private authService: AuthService
  ) {
    this.loadInitialPlan();

    this.authService.isLoggedIn$.subscribe(async isLoggedIn => {
      if (isLoggedIn && !this.synced) {
        this.synced = true;
        const cloudPlan = await this.persistence.syncFromCloud();
        if (cloudPlan) {
          this.mealPlan$.next(cloudPlan);
        }
      } else if (!isLoggedIn) {
        this.synced = false;
      }
    });
  }

  private loadInitialPlan(): void {
    const saved = this.persistence.loadMealPlan();
    if (saved) {
      this.mealPlan$.next(saved);
    } else {
      this.persistence.saveMealPlan(this.mealPlan$.value);
    }
  }

  getPlan(): Observable<MealPlan> {
    return this.mealPlan$.asObservable();
  }

  getDayMeals(day: Day): Observable<Meal[]> {
    return this.mealPlan$.pipe(map((plan) => plan[day]?.meals || []));
  }

  getDayTotals(day: Day): Observable<NutritionTotals> {
    return this.mealPlan$.pipe(
      map((plan) => {
        const meals = plan[day]?.meals || [];
        return this.nutrition.calculateTotals(meals);
      })
    );
  }

  addMeal(day: Day, meal: Meal): void {
    const plan = { ...this.mealPlan$.value };
    plan[day] = { ...plan[day], meals: [...plan[day].meals, meal] };
    this.update(plan);
  }

  removeMeal(day: Day, mealId: string): void {
    const plan = { ...this.mealPlan$.value };
    plan[day] = { ...plan[day], meals: plan[day].meals.filter((m) => m.id !== mealId) };
    this.update(plan);
  }

  updateMealQuantity(day: Day, mealId: string, quantity: number): void {
    const plan = { ...this.mealPlan$.value };
    plan[day] = {
      ...plan[day],
      meals: plan[day].meals.map((m) => (m.id === mealId ? { ...m, quantity } : m)),
    };
    this.update(plan);
  }

  toggleMealUnit(day: Day, mealId: string): void {
    const plan = { ...this.mealPlan$.value };
    plan[day] = {
      ...plan[day],
      meals: plan[day].meals.map((m) => {
        if (m.id === mealId) {
          return { ...m, unit: m.unit === 'g' ? 'ml' : 'g' };
        }
        return m;
      }),
    };
    this.update(plan);
  }

  selectDay(day: Day | null): void {
    this.selectedDay$.next(day);
  }

  resetPlan(): void {
    const empty = this.createEmptyPlan();
    this.update(empty);
    this.persistence.clearMealPlan();
  }

  private update(plan: MealPlan): void {
    this.mealPlan$.next(plan);
    this.persistence.saveMealPlan(plan);
  }

  private createEmptyPlan(): MealPlan {
    return this.days.reduce((acc, day) => {
      acc[day] = { meals: [], totals: { calories: 0, carbs: 0, proteins: 0, fat: 0 } };
      return acc;
    }, {} as MealPlan);
  }
}