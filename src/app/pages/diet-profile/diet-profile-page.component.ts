import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { DietProfileService } from '../../services/diet-profile.service';
import { AiService } from '../../services/ai.service';
import { MealPlanService } from '../../services/meal-plan.service';
import { DietProfile, Day, Meal, FoodItem } from '../../models/meal-plan.model';
import { Subscription } from 'rxjs';

type GeneratedMeal = {nome: string; quantita_g: number; calorie: number; proteine_g: number; carboidrati_g: number; grassi_g: number};
type GeneratedDayPlan = Record<string, GeneratedMeal[]>;
type GeneratedPlan = {piano: Record<string, GeneratedDayPlan>};

@Component({
  selector: 'app-diet-profile-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './diet-profile-page.component.html',
  styleUrls: ['./diet-profile-page.component.scss']
})
export class DietProfilePageComponent implements OnInit {
  profile: DietProfile = this.emptyProfile();
  hasProfile = false;
  isEditing = false;

  calculated: { bmr: number; tdee: number; targetCalories: number; proteinG: number; carbsG: number; fatG: number } | null = null;
  showCalculation = false;

  isGenerating = false;
  generateError: string | null = null;
  generateSuccess = false;

  activityLevels = [
    { value: 'sedentario', label: 'Sedentario', desc: 'Poco o nessun esercizio' },
    { value: 'leggero', label: 'Leggero', desc: '1-3 giorni/settimana' },
    { value: 'moderato', label: 'Moderato', desc: '3-5 giorni/settimana' },
    { value: 'attivo', label: 'Attivo', desc: '6-7 giorni/settimana' },
    { value: 'molto_attivo', label: 'Molto attivo', desc: 'Intenso ogni giorno' }
  ];

  goals = [
    { value: 'dimagrire', label: 'Dimagrire', icon: '📉', desc: 'Deficit calorico di ~500 kcal' },
    { value: 'mantenere', label: 'Mantenere', icon: '⚖️', desc: 'Mantenere il peso attuale' },
    { value: 'aumentare_muscolo', label: 'Aumentare muscolo', icon: '💪', desc: 'Surplus calorico di ~300 kcal' },
    { value: 'ricomposizione', label: 'Ricomposizione', icon: '🔄', desc: 'Perdere grasso e guadagnare muscolo' }
  ];

  dietTypes = [
    { value: 'onnivora', label: 'Onnivora' },
    { value: 'vegetariana', label: 'Vegetariana' },
    { value: 'vegana', label: 'Vegana' },
    { value: 'cheto', label: 'Chetogenica' },
    { value: 'paleo', label: 'Paleo' },
    { value: 'mediterranea', label: 'Mediterranea' }
  ];

  commonAllergies = ['Glutine', 'Lattosio', 'Uova', 'Frutta secca', 'Pesce', 'Soia', 'Crostacei', 'Arachidi'];
  mealsOptions: (3 | 4 | 5)[] = [3, 4, 5];

  private genSub: Subscription | null = null;

  constructor(
    private dietProfileService: DietProfileService,
    private aiService: AiService,
    private mealPlanService: MealPlanService
  ) {}

  ngOnInit(): void {
    this.dietProfileService.getProfile().subscribe(p => {
      if (p) {
        this.profile = { ...p };
        this.hasProfile = true;
        this.recalculate();
      }
    });
  }

  private emptyProfile(): DietProfile {
    return {
      id: '',
      userId: '',
      age: 25,
      gender: 'maschio',
      weight_kg: 70,
      height_cm: 170,
      activity_level: 'moderato',
      goal: 'mantenere',
      diet_type: 'mediterranea',
      allergies: [],
      meals_per_day: 3,
      target_calories: undefined,
      target_weight_kg: undefined,
      notes: '',
      createdAt: '',
      updatedAt: ''
    };
  }

  toggleAllergy(allergy: string): void {
    const idx = this.profile.allergies.indexOf(allergy);
    if (idx >= 0) {
      this.profile.allergies.splice(idx, 1);
    } else {
      this.profile.allergies.push(allergy);
    }
  }

  setMealsPerDay(n: 3 | 4 | 5): void {
    this.profile.meals_per_day = n;
  }

  recalculate(): void {
    this.calculated = this.dietProfileService.calculateTDEE(this.profile);
    this.showCalculation = true;
  }

  save(): void {
    if (!this.profile.age || !this.profile.weight_kg || !this.profile.height_cm) return;
    if (!this.profile.id) {
      this.profile.id = crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2, 11);
      this.profile.createdAt = new Date().toISOString();
    }
    this.recalculate();
    this.dietProfileService.saveProfile(this.profile);
    this.hasProfile = true;
    this.isEditing = false;
  }

  edit(): void {
    this.isEditing = true;
  }

  cancelEdit(): void {
    const current = this.dietProfileService.getCurrentProfile();
    if (current) {
      this.profile = { ...current };
    }
    this.isEditing = false;
  }

  deleteProfile(): void {
    if (confirm('Sei sicuro di voler eliminare il tuo profilo dieta?')) {
      this.dietProfileService.deleteProfile();
      this.profile = this.emptyProfile();
      this.hasProfile = false;
      this.isEditing = false;
      this.calculated = null;
      this.showCalculation = false;
    }
  }

  generateMealPlan(): void {
    if (!this.calculated) return;
    if (!this.aiService.isConfigured()) {
      this.generateError = 'Configura almeno un provider AI nelle Impostazioni per generare un piano alimentare.';
      return;
    }

    this.isGenerating = true;
    this.generateError = null;
    this.generateSuccess = false;

    this.genSub?.unsubscribe();
    this.genSub = this.aiService.generateMealPlan(this.profile, this.calculated).subscribe({
      next: (response) => {
        this.isGenerating = false;
        const plan = this.parseMealPlanResponse(response);
        if (plan) {
          this.mealPlanService.resetPlan();
          const dayMap: Record<string, Day> = {
            'Lunedì': 'Lunedì', 'Martedì': 'Martedì', 'Mercoledì': 'Mercoledì',
            'Giovedì': 'Giovedì', 'Venerdì': 'Venerdì', 'Sabato': 'Sabato', 'Domenica': 'Domenica'
          };
          for (const [dayName, categories] of Object.entries(plan)) {
            const day = dayMap[dayName];
            if (!day) continue;
            for (const [category, foods] of Object.entries(categories as GeneratedDayPlan)) {
              const normalizedCategory = this.normalizeCategory(category);
              for (const food of foods as GeneratedMeal[]) {
                const foodItem: FoodItem = {
                  id: Math.random().toString(36).substring(2, 9),
                  name: food.nome || 'Alimento',
                  energy_kcal: Math.round(food.calorie),
                  proteins_g: Math.round((food.proteine_g || 0) * 10) / 10,
                  carbohydrates_g: Math.round((food.carboidrati_g || 0) * 10) / 10,
                  fat_g: Math.round((food.grassi_g || 0) * 10) / 10
                };
const meal: Meal = {
                   id: Math.random().toString(36).substring(2, 9),
                   category: normalizedCategory,
                  foodItem: foodItem,
                  quantity: Math.round(food.quantita_g || 100),
                  unit: 'g'
                };
                this.mealPlanService.addMeal(day, meal);
              }
            }
          }
          this.generateSuccess = true;
        } else {
          this.generateError = 'Non sono riuscito a interpretare il piano generato. Riprova.';
        }
      },
      error: (err) => {
        this.isGenerating = false;
        this.generateError = typeof err === 'string' ? err : 'Errore nella generazione. Riprova.';
      }
    });
  }

  private parseMealPlanResponse(response: string): Record<string, GeneratedDayPlan> | null {
    try {
      let jsonStr = response.trim();
      const codeBlockMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)```/);
      if (codeBlockMatch) {
        jsonStr = codeBlockMatch[1].trim();
      }
      jsonStr = jsonStr.replace(/,\s*([}\]])/g, '$1');
      const parsed = JSON.parse(jsonStr);
      if (parsed.piano) return parsed.piano;
      return parsed;
    } catch {
      try {
        const start = response.indexOf('{');
        const end = response.lastIndexOf('}');
        if (start >= 0 && end > start) {
          let sub = response.substring(start, end + 1);
          sub = sub.replace(/,\s*([}\]])/g, '$1');
          const parsed = JSON.parse(sub);
          if (parsed.piano) return parsed.piano;
          return parsed;
        }
      } catch {
        return null;
      }
      return null;
    }
  }

  private normalizeCategory(cat: string): string {
    const lower = cat.toLowerCase().trim();
    if (lower.includes('colazione')) return 'Colazione';
    if (lower.includes('spuntino') && lower.includes('pomeriggio')) return 'Spuntino pomeridiano';
    if (lower.includes('spuntino') && lower.includes('mattin')) return 'Spuntino mattutino';
    if (lower.includes('spuntino') || lower.includes('snack') || lower.includes('merenda')) return 'Spuntino';
    if (lower.includes('pranzo')) return 'Pranzo';
    if (lower.includes('cena')) return 'Cena';
    return cat;
  }

  private getExpectedCategories(mealsPerDay: number): string[] {
    if (mealsPerDay === 3) return ['Colazione', 'Pranzo', 'Cena'];
    if (mealsPerDay === 4) return ['Colazione', 'Spuntino', 'Pranzo', 'Cena'];
    return ['Colazione', 'Spuntino mattutino', 'Pranzo', 'Spuntino pomeridiano', 'Cena'];
  }

  getActivityLabel(value: string): string {
    return this.activityLevels.find(a => a.value === value)?.label || value;
  }

  getGoalLabel(value: string): string {
    return this.goals.find(g => g.value === value)?.label || value;
  }

  getDietTypeLabel(value: string): string {
    return this.dietTypes.find(d => d.value === value)?.label || value;
  }
}