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

export interface ProgressEntry {
  id: string;
  date: string;
  weight_kg: number;
  body_fat_pct?: number;
  muscle_mass_kg?: number;
  waist_cm?: number;
  chest_cm?: number;
  arms_cm?: number;
  thighs_cm?: number;
  neck_cm?: number;
  hydration_ml?: number;
  calories_consumed?: number;
  notes?: string;
}

export interface ProgressGoal {
  target_weight_kg: number;
  target_body_fat_pct?: number;
  target_date: string;
}

export interface RecipeIngredient {
  foodItem: FoodItem;
  quantity: number;
}

export interface Recipe {
  id: string;
  name: string;
  description: string;
  category: 'Colazione' | 'Pranzo' | 'Cena' | 'Spuntino';
  ingredients: RecipeIngredient[];
  instructions: string[];
  isAI: boolean;
  isPublic: boolean;
  userId: string;
  createdAt: string;
}

export interface MealTemplate {
  id: string;
  name: string;
  category: 'Colazione' | 'Pranzo' | 'Cena' | 'Spuntino';
  meals: Meal[];
  userId: string;
  isPublic: boolean;
}

export interface DietProfile {
  id: string;
  userId: string;
  age: number;
  gender: 'maschio' | 'femmina' | 'altro';
  weight_kg: number;
  height_cm: number;
  activity_level: 'sedentario' | 'leggero' | 'moderato' | 'attivo' | 'molto_attivo';
  goal: 'dimagrire' | 'mantenere' | 'aumentare_muscolo' | 'ricomposizione';
  diet_type: 'onnivora' | 'vegetariana' | 'vegana' | 'cheto' | 'paleo' | 'mediterranea';
  allergies: string[];
  meals_per_day: 3 | 4 | 5;
  target_calories?: number;
  target_weight_kg?: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}
