import { Injectable } from '@angular/core';
import { Meal, NutritionTotals } from '../models/meal-plan.model';

@Injectable({ providedIn: 'root' })
export class NutritionService {
  calculateTotals(meals: Meal[]): NutritionTotals {
    const totals: NutritionTotals = { calories: 0, carbs: 0, proteins: 0, fat: 0 };
    for (const meal of meals) {
      const ratio = meal.quantity / 100;
      totals.calories += meal.foodItem.energy_kcal * ratio;
      totals.carbs += meal.foodItem.carbohydrates_g * ratio;
      totals.proteins += meal.foodItem.proteins_g * ratio;
      totals.fat += meal.foodItem.fat_g * ratio;
    }
    return {
      calories: Math.round(totals.calories),
      carbs: Math.round(totals.carbs * 10) / 10,
      proteins: Math.round(totals.proteins * 10) / 10,
      fat: Math.round(totals.fat * 10) / 10,
    };
  }

  calculateMealValues(meal: Meal): { kcal: number; carbs: number; proteins: number; fat: number } {
    const ratio = meal.quantity / 100;
    return {
      kcal: Math.round(meal.foodItem.energy_kcal * ratio),
      carbs: Math.round(meal.foodItem.carbohydrates_g * ratio * 10) / 10,
      proteins: Math.round(meal.foodItem.proteins_g * ratio * 10) / 10,
      fat: Math.round(meal.foodItem.fat_g * ratio * 10) / 10,
    };
  }
}
