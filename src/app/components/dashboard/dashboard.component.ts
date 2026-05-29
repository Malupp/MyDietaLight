import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { Day, Meal, MealPlan, NutritionTotals } from '../../models/meal-plan.model';
import { MealPlanService } from '../../services/meal-plan.service';
import { NutritionService } from '../../services/nutrition.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss']
})
export class DashboardComponent implements OnInit, OnDestroy {
  days: Day[] = ['Lunedì','Martedì','Mercoledì','Giovedì','Venerdì','Sabato','Domenica'];
  activeDay: Day = 'Lunedì';

  plan: Record<Day, Meal[]> = {} as any;
  totals: Record<Day, NutritionTotals> = {} as any;

  waterIntake = 0;
  waterGoal = 3000;
  nutritionTips: string[] = [
    'Aggiungi fibre alla colazione per saziarti più a lungo.',
    'Bevi un bicchiere d\'acqua prima di ogni pasto.',
    'Le proteine magre aiutano a mantenere la massa muscolare.',
    'Frutta e verdura di stagione sono più nutrienti.',
    'Non saltare i pasti: meglio 5 piccoli pasti al giorno.',
    'Limita i cibi processati e preferisci ingredienti freschi.',
    'Lo zenzero e il limone possono aiutare la digestione.'
  ];
  nutritionTip = '';
  workoutInfo = '';

  private sub = new Subscription();

  constructor(
    private mealPlanService: MealPlanService,
    private nutritionService: NutritionService
  ) {}

  ngOnInit(): void {
    this.sub.add(
      this.mealPlanService.getPlan().subscribe((plan: MealPlan) => {
        for (const day of this.days) {
          this.plan[day] = plan[day]?.meals || [];
          this.totals[day] = this.nutritionService.calculateTotals(this.plan[day]);
        }
      })
    );

    const savedWater = localStorage.getItem('dietalight_water');
    if (savedWater) this.waterIntake = parseInt(savedWater, 10);

    const savedWorkout = localStorage.getItem('dietalight_workout');
    if (savedWorkout) this.workoutInfo = savedWorkout;

    this.nutritionTip = this.nutritionTips[Math.floor(Math.random() * this.nutritionTips.length)];
  }

  ngOnDestroy(): void {
    this.sub.unsubscribe();
  }

  setActiveDay(day: Day): void {
    this.activeDay = day;
  }

  onWaterChange(): void {
    localStorage.setItem('dietalight_water', this.waterIntake.toString());
  }

  onWorkoutChange(): void {
    localStorage.setItem('dietalight_workout', this.workoutInfo);
  }

  onToggleUnit(day: Day, mealId: string): void {
    this.mealPlanService.toggleMealUnit(day, mealId);
  }

  getDayTotalMeals(day: Day): number {
    return this.plan[day]?.length || 0;
  }

  getMealKcal(meal: Meal): number {
    return Math.round(meal.foodItem.energy_kcal * (meal.quantity / 100));
  }

  getMealMacro(meal: Meal, key: 'carbohydrates_g' | 'proteins_g' | 'fat_g'): number {
    return Math.round(meal.foodItem[key] * (meal.quantity / 100) * 10) / 10;
  }

  getMealUnit(meal: Meal): string {
    return meal.unit || 'g';
  }
}
