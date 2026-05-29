export type Day = 'Lunedì' | 'Martedì' | 'Mercoledì' | 'Giovedì' | 'Venerdì' | 'Sabato' | 'Domenica';

export interface FoodItem {
  id: string;
  name: string;
  energy_kcal: number;
  carbohydrates_g: number;
  proteins_g: number;
  fat_g: number;
  fiber_g?: number;
  salt_g?: number;
  barcode?: string;
}

export interface Meal {
  id: string;
  category: string;
  foodItem: FoodItem;
  quantity: number;
  unit: 'g' | 'ml';
  timestamp?: Date;
}

export interface NutritionTotals {
  calories: number;
  carbs: number;
  proteins: number;
  fat: number;
}

export interface DayPlan {
  meals: Meal[];
  totals: NutritionTotals;
}

export type MealPlan = Record<Day, DayPlan>;
