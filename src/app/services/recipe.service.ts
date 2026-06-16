import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { Recipe, RecipeIngredient, MealTemplate, Day, Meal, FoodItem } from '../models/meal-plan.model';

@Injectable({ providedIn: 'root' })
export class RecipeService {
  private readonly STORAGE_KEY = 'dietalight_recipes';
  private readonly TEMPLATES_KEY = 'dietalight_meal_templates';

  private recipes$ = new BehaviorSubject<Recipe[]>([]);
  private templates$ = new BehaviorSubject<MealTemplate[]>([]);

  constructor() {
    this.loadFromStorage();
  }

  getRecipes(): Observable<Recipe[]> {
    return this.recipes$.asObservable();
  }

  getRecipesByCategory(category: string): Observable<Recipe[]> {
    return new Observable(observer => {
      this.recipes$.subscribe(recipes => {
        observer.next(recipes.filter(r => r.category === category));
      });
    });
  }

  getRecipeById(id: string): Recipe | undefined {
    return this.recipes$.value.find(r => r.id === id);
  }

  addRecipe(recipe: Omit<Recipe, 'id' | 'createdAt'>): Recipe {
    const newRecipe: Recipe = {
      ...recipe,
      id: Math.random().toString(36).substring(2, 9) + Date.now().toString(36),
      createdAt: new Date().toISOString()
    };
    const updated = [...this.recipes$.value, newRecipe];
    this.recipes$.next(updated);
    this.saveToStorage();
    return newRecipe;
  }

  updateRecipe(id: string, updates: Partial<Recipe>): void {
    const updated = this.recipes$.value.map(r =>
      r.id === id ? { ...r, ...updates } : r
    );
    this.recipes$.next(updated);
    this.saveToStorage();
  }

  deleteRecipe(id: string): void {
    const updated = this.recipes$.value.filter(r => r.id !== id);
    this.recipes$.next(updated);
    this.saveToStorage();
  }

  getTemplates(): Observable<MealTemplate[]> {
    return this.templates$.asObservable();
  }

  addTemplate(template: Omit<MealTemplate, 'id'>): MealTemplate {
    const newTemplate: MealTemplate = {
      ...template,
      id: Math.random().toString(36).substring(2, 9) + Date.now().toString(36)
    };
    const updated = [...this.templates$.value, newTemplate];
    this.templates$.next(updated);
    this.saveTemplatesToStorage();
    return newTemplate;
  }

  deleteTemplate(id: string): void {
    const updated = this.templates$.value.filter(t => t.id !== id);
    this.templates$.next(updated);
    this.saveTemplatesToStorage();
  }

  recipeToMeals(recipe: Recipe, day: Day, category: string): Meal[] {
    return recipe.ingredients.map(ing => ({
      id: Math.random().toString(36).substring(2, 9) + Date.now().toString(36),
      category,
      foodItem: ing.foodItem,
      quantity: ing.quantity,
      unit: 'g' as const
    }));
  }

  private loadFromStorage(): void {
    const savedRecipes = localStorage.getItem(this.STORAGE_KEY);
    if (savedRecipes) {
      try {
        this.recipes$.next(JSON.parse(savedRecipes));
      } catch {
        this.recipes$.next([]);
      }
    }

    const savedTemplates = localStorage.getItem(this.TEMPLATES_KEY);
    if (savedTemplates) {
      try {
        this.templates$.next(JSON.parse(savedTemplates));
      } catch {
        this.templates$.next([]);
      }
    }
  }

  private saveToStorage(): void {
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.recipes$.value));
  }

  private saveTemplatesToStorage(): void {
    localStorage.setItem(this.TEMPLATES_KEY, JSON.stringify(this.templates$.value));
  }
}