import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { DietProfile } from '../models/meal-plan.model';

const STORAGE_KEY = 'dietalight_diet_profile';

@Injectable({ providedIn: 'root' })
export class DietProfileService {
  private profile$: BehaviorSubject<DietProfile | null>;

  constructor() {
    const saved = localStorage.getItem(STORAGE_KEY);
    this.profile$ = new BehaviorSubject<DietProfile | null>(saved ? JSON.parse(saved) : null);
  }

  getProfile() {
    return this.profile$.asObservable();
  }

  getCurrentProfile(): DietProfile | null {
    return this.profile$.value;
  }

  saveProfile(profile: DietProfile): void {
    const updated = { ...profile, updatedAt: new Date().toISOString() };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    this.profile$.next(updated);
  }

  deleteProfile(): void {
    localStorage.removeItem(STORAGE_KEY);
    this.profile$.next(null);
  }

  calculateTDEE(profile: DietProfile): { bmr: number; tdee: number; targetCalories: number; proteinG: number; carbsG: number; fatG: number } {
    let bmr: number;
    if (profile.gender === 'maschio') {
      bmr = 10 * profile.weight_kg + 6.25 * profile.height_cm - 5 * profile.age + 5;
    } else {
      bmr = 10 * profile.weight_kg + 6.25 * profile.height_cm - 5 * profile.age - 161;
    }

    const activityMultipliers: Record<string, number> = {
      sedentario: 1.2,
      leggero: 1.375,
      moderato: 1.55,
      attivo: 1.725,
      molto_attivo: 1.9
    };
    const multiplier = activityMultipliers[profile.activity_level] || 1.55;
    const tdee = Math.round(bmr * multiplier);

    const goalAdjustments: Record<string, number> = {
      dimagrire: -500,
      mantenere: 0,
      aumentare_muscolo: 300,
      ricomposizione: -200
    };
    const adjustment = goalAdjustments[profile.goal] || 0;
    const targetCalories = profile.target_calories || Math.max(1200, tdee + adjustment);

    const macroRatios: Record<string, { proteinPct: number; carbsPct: number; fatPct: number }> = {
      onnivora: { proteinPct: 0.30, carbsPct: 0.40, fatPct: 0.30 },
      vegetariana: { proteinPct: 0.25, carbsPct: 0.45, fatPct: 0.30 },
      vegana: { proteinPct: 0.20, carbsPct: 0.50, fatPct: 0.30 },
      cheto: { proteinPct: 0.25, carbsPct: 0.05, fatPct: 0.70 },
      paleo: { proteinPct: 0.30, carbsPct: 0.25, fatPct: 0.45 },
      mediterranea: { proteinPct: 0.20, carbsPct: 0.45, fatPct: 0.35 }
    };
    const ratios: Record<string, { proteinPct: number; carbsPct: number; fatPct: number }> = {
      onnivora: { proteinPct: 0.30, carbsPct: 0.40, fatPct: 0.30 },
      vegetariana: { proteinPct: 0.25, carbsPct: 0.45, fatPct: 0.30 },
      vegana: { proteinPct: 0.20, carbsPct: 0.50, fatPct: 0.30 },
      cheto: { proteinPct: 0.25, carbsPct: 0.05, fatPct: 0.70 },
      paleo: { proteinPct: 0.30, carbsPct: 0.25, fatPct: 0.45 },
      mediterranea: { proteinPct: 0.20, carbsPct: 0.45, fatPct: 0.35 }
    };
    const ratio = ratios[profile.diet_type as keyof typeof ratios] || ratios['onnivora'];

    const proteinG = Math.round((targetCalories * ratio.proteinPct) / 4);
    const carbsG = Math.round((targetCalories * ratio.carbsPct) / 4);
    const fatG = Math.round((targetCalories * ratio.fatPct) / 9);

    return { bmr: Math.round(bmr), tdee, targetCalories, proteinG, carbsG, fatG };
  }
}