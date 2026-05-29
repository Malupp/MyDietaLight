import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { jsPDF } from 'jspdf';
import { Day, Meal, MealPlan, NutritionTotals, FoodItem } from '../../models/meal-plan.model';
import { MealPlanService } from '../../services/meal-plan.service';
import { NutritionService } from '../../services/nutrition.service';
import { FoodSearchComponent } from '../food-search/food-search.component';

@Component({
  selector: 'app-my-meals',
  standalone: true,
  imports: [CommonModule, FormsModule, FoodSearchComponent],
  templateUrl: './my-meals.component.html',
  styleUrls: ['./my-meals.component.scss']
})
export class MyMealsComponent implements OnInit {
  days: Day[] = ['Lunedì','Martedì','Mercoledì','Giovedì','Venerdì','Sabato','Domenica'];
  categories = ['Colazione', 'Spuntino 1', 'Pranzo', 'Spuntino 2', 'Cena'];
  activeDay: Day = 'Lunedì';
  activeCategory = '';

  plan: Record<Day, Meal[]> = {} as any;
  totals: Record<Day, NutritionTotals> = {} as any;

  showModal = false;
  selectedDay: Day | null = null;
  selectedCategory = '';

  constructor(
    private mealPlanService: MealPlanService,
    private nutritionService: NutritionService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.mealPlanService.getPlan().subscribe((plan: MealPlan) => {
      for (const day of this.days) {
        this.plan[day] = plan[day]?.meals || [];
        this.totals[day] = this.nutritionService.calculateTotals(this.plan[day]);
      }
    });
  }

  setActiveDay(day: Day): void {
    this.activeDay = day;
  }

  openAddMeal(day: Day, category: string): void {
    this.selectedDay = day;
    this.selectedCategory = category;
    this.showModal = true;
  }

  onFoodSelected(food: FoodItem): void {
    if (!this.selectedDay) return;
    const isLiquid = this.isLiquidFood(food.name);
    const meal: Meal = {
      id: Math.random().toString(36).substring(2, 9),
      category: this.selectedCategory,
      foodItem: food,
      quantity: 100,
      unit: isLiquid ? 'ml' : 'g',
    };
    this.mealPlanService.addMeal(this.selectedDay, meal);
    this.closeModal();
  }

  private isLiquidFood(name: string): boolean {
    const liquids = ['latte', 'yogurt da bere', 'succo', 'acqua', 'the', 'tè', 'kefir', 'frullato', 'birra', 'vino', 'spremuta'];
    const lower = name.toLowerCase();
    return liquids.some(l => lower.includes(l));
  }

  toggleUnit(meal: Meal): void {
    meal.unit = meal.unit === 'g' ? 'ml' : 'g';
    this.mealPlanService.updateMealQuantity(this.activeDay, meal.id, meal.quantity);
  }

  closeModal(): void {
    this.showModal = false;
    this.selectedDay = null;
    this.selectedCategory = '';
  }

  onRemoveMeal(day: Day, mealId: string): void {
    this.mealPlanService.removeMeal(day, mealId);
  }

  onEditMeal(day: Day, mealId: string, quantity: number): void {
    this.mealPlanService.updateMealQuantity(day, mealId, quantity);
  }

  resetPlan(): void {
    if (confirm('Sei sicuro di voler resettare il piano settimanale?')) {
      this.mealPlanService.resetPlan();
    }
  }

  exportPDF(): void {
    const doc = new jsPDF();

    doc.setFontSize(18);
    doc.setTextColor(5, 150, 105);
    doc.text('Piano Settimanale - MyDietaLight', 14, 20);

    doc.setFontSize(9);
    doc.setTextColor(107, 114, 128);
    doc.text(`Generato il ${new Date().toLocaleDateString('it-IT')}`, 14, 28);

    let y = 38;

    for (const day of this.days) {
      if (y > 250) {
        doc.addPage();
        y = 20;
      }

      doc.setFontSize(12);
      doc.setTextColor(17, 24, 39);
      doc.text(day.toUpperCase(), 14, y);
      y += 6;

      doc.setFontSize(8);
      doc.setTextColor(107, 114, 128);
      doc.text('Categoria', 14, y);
      doc.text('Alimento', 50, y);
      doc.text('Quantità', 110, y);
      doc.text('Kcal', 135, y);
      doc.text('Prot', 150, y);
      doc.text('Carb', 165, y);
      doc.text('Grassi', 180, y);
      y += 2;
      doc.setDrawColor(229, 231, 235);
      doc.line(14, y, 196, y);
      y += 5;

      const meals = this.plan[day] || [];
      if (meals.length === 0) {
        doc.setFontSize(8);
        doc.setTextColor(156, 163, 175);
        doc.text('Nessun pasto', 14, y);
        y += 6;
      } else {
        for (const meal of meals) {
          if (y > 270) {
            doc.addPage();
            y = 20;
          }
          const kcal = Math.round(meal.foodItem.energy_kcal * (meal.quantity / 100));
          const prot = Math.round(meal.foodItem.proteins_g * (meal.quantity / 100) * 10) / 10;
          const carb = Math.round(meal.foodItem.carbohydrates_g * (meal.quantity / 100) * 10) / 10;
          const fat = Math.round(meal.foodItem.fat_g * (meal.quantity / 100) * 10) / 10;

          doc.setFontSize(8);
          doc.setTextColor(5, 150, 105);
          doc.text(meal.category, 14, y);
          doc.setTextColor(17, 24, 39);

          const name = doc.splitTextToSize(meal.foodItem.name, 55);
          doc.text(name, 50, y);

          doc.text(`${meal.quantity}g`, 110, y);
          doc.text(`${kcal}`, 135, y);
          doc.text(`${prot}g`, 150, y);
          doc.text(`${carb}g`, 165, y);
          doc.text(`${fat}g`, 180, y);
          y += name.length * 4 + 3;
        }
      }

      const t = this.totals[day];
      if (y > 270) { doc.addPage(); y = 20; }
      doc.setDrawColor(5, 150, 105);
      doc.line(14, y, 196, y);
      y += 5;
      doc.setFontSize(9);
      doc.setTextColor(5, 150, 105);
      doc.text(`TOTALE: ${t.calories} kcal | P: ${t.proteins}g | C: ${t.carbs}g | G: ${t.fat}g`, 14, y);
      y += 10;
    }

    doc.save(`piano-settimanale-${new Date().toISOString().split('T')[0]}.pdf`);
  }

  getMealKcal(meal: Meal): number {
    return Math.round(meal.foodItem.energy_kcal * (meal.quantity / 100));
  }

  getMealMacro(meal: Meal, key: 'carbohydrates_g' | 'proteins_g' | 'fat_g'): number {
    return Math.round(meal.foodItem[key] * (meal.quantity / 100) * 10) / 10;
  }

  getMealsByCategory(day: Day, category: string): Meal[] {
    return (this.plan[day] || []).filter(m => m.category === category);
  }

  getFoodFactUrl(meal: Meal): string {
    if (meal.foodItem.barcode) {
      return `https://world.openfoodfacts.org/product/${meal.foodItem.barcode}`;
    }
    return `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(meal.foodItem.name)}`;
  }
}
