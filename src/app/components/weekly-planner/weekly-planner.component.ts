import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Day, Meal, NutritionTotals } from '../../models/meal-plan.model';
import { MealCardComponent } from '../meal-card/meal-card.component';
import { NutritionSummaryComponent } from '../nutrition-summary/nutrition-summary.component';

@Component({
  selector: 'app-weekly-planner',
  standalone: true,
  imports: [CommonModule, MealCardComponent, NutritionSummaryComponent],
  templateUrl: './weekly-planner.component.html',
  styleUrls: ['./weekly-planner.component.scss']
})
export class WeeklyPlannerComponent {
  @Input() days: Day[] = [];
  @Input() plan: Record<Day, Meal[]> = {} as any;
  @Input() totals: Record<Day, NutritionTotals> = {} as any;
  @Input() activeDay: Day | null = null;

  @Output() activeDayChange = new EventEmitter<Day>();
  @Output() addMealClick = new EventEmitter<{ day: Day; category: string }>();
  @Output() removeMeal = new EventEmitter<{ day: Day; mealId: string }>();
  @Output() editMeal = new EventEmitter<{ day: Day; mealId: string; quantity: number }>();
  @Output() toggleUnit = new EventEmitter<{ day: Day; mealId: string }>();

  setActiveDay(day: Day): void {
    this.activeDayChange.emit(day);
  }

  onAdd(day: Day, category: string): void {
    this.addMealClick.emit({ day, category });
  }

  onRemove(day: Day, mealId: string): void {
    this.removeMeal.emit({ day, mealId });
  }

  onEdit(day: Day, mealId: string, quantity: number): void {
    this.editMeal.emit({ day, mealId, quantity });
  }

  onToggleUnit(day: Day, mealId: string): void {
    this.toggleUnit.emit({ day, mealId });
  }

  trackByMealId(index: number, meal: Meal): string {
    return meal.id;
  }
}
