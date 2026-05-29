import { Injectable } from '@angular/core';
import { Firestore, doc, getDoc, setDoc } from '@angular/fire/firestore';
import { MealPlan } from '../models/meal-plan.model';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class MealPlanPersistenceService {
  private readonly key = 'dietalight_mealplan';

  constructor(
    private authService: AuthService,
    private firestore: Firestore
  ) {}

  saveMealPlan(plan: MealPlan): void {
    this.saveLocal(plan);
    this.syncToCloud(plan);
  }

  loadMealPlan(): MealPlan | null {
    return this.loadLocal();
  }

  clearMealPlan(): void {
    localStorage.removeItem(this.key);
  }

  async syncToCloud(plan?: MealPlan): Promise<void> {
    const user = this.authService.currentUser;
    if (!user) return;

    const data = plan || this.loadLocal();
    if (!data) return;

    try {
      const ref = doc(this.firestore, `users/${user.uid}/mealPlan/current`);
      await setDoc(ref, {
        ...this.serializePlan(data),
        updatedAt: new Date().toISOString()
      }, { merge: true });
    } catch (err) {
      console.warn('Errore salvataggio su cloud:', err);
    }
  }

  async syncFromCloud(): Promise<MealPlan | null> {
    const user = this.authService.currentUser;
    if (!user) return null;

    try {
      const ref = doc(this.firestore, `users/${user.uid}/mealPlan/current`);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const data = snap.data();
        const plan = this.deserializePlan(data);
        if (plan) {
          this.saveLocal(plan);
        }
        return plan;
      }
      return null;
    } catch (err) {
      console.warn('Errore caricamento da cloud:', err);
      return null;
    }
  }

  private saveLocal(plan: MealPlan): void {
    try {
      localStorage.setItem(this.key, JSON.stringify(plan));
    } catch {
      console.warn('Errore salvataggio locale');
    }
  }

  private loadLocal(): MealPlan | null {
    try {
      const data = localStorage.getItem(this.key);
      return data ? (JSON.parse(data) as MealPlan) : null;
    } catch {
      return null;
    }
  }

  private serializePlan(plan: MealPlan): any {
    return JSON.parse(JSON.stringify(plan));
  }

  private deserializePlan(data: any): MealPlan | null {
    try {
      if (!data) return null;
      const { updatedAt, ...planData } = data;
      if (!planData || !planData['Lunedì']) return null;
      return planData as MealPlan;
    } catch {
      return null;
    }
  }
}