import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { ProgressEntry, ProgressGoal } from '../models/meal-plan.model';

@Injectable({ providedIn: 'root' })
export class ProgressService {
  private entriesSubject = new BehaviorSubject<ProgressEntry[]>([]);
  private goalSubject = new BehaviorSubject<ProgressGoal | null>(null);

  entries$: Observable<ProgressEntry[]> = this.entriesSubject.asObservable();
  goal$: Observable<ProgressGoal | null> = this.goalSubject.asObservable();

  private readonly ENTRIES_KEY = 'dietalight_progress_entries';
  private readonly GOAL_KEY = 'dietalight_progress_goal';

  constructor() {
    this.loadFromStorage();
  }

  private loadFromStorage(): void {
    const savedEntries = localStorage.getItem(this.ENTRIES_KEY);
    if (savedEntries) {
      try {
        this.entriesSubject.next(JSON.parse(savedEntries));
      } catch {
        this.entriesSubject.next([]);
      }
    }

    const savedGoal = localStorage.getItem(this.GOAL_KEY);
    if (savedGoal) {
      try {
        this.goalSubject.next(JSON.parse(savedGoal));
      } catch {
        this.goalSubject.next(null);
      }
    }
  }

  private saveEntries(): void {
    localStorage.setItem(this.ENTRIES_KEY, JSON.stringify(this.entriesSubject.value));
  }

  private saveGoal(): void {
    const goal = this.goalSubject.value;
    if (goal) {
      localStorage.setItem(this.GOAL_KEY, JSON.stringify(goal));
    } else {
      localStorage.removeItem(this.GOAL_KEY);
    }
  }

  getEntries(): ProgressEntry[] {
    return this.entriesSubject.value;
  }

  getGoal(): ProgressGoal | null {
    return this.goalSubject.value;
  }

  addEntry(entry: Omit<ProgressEntry, 'id'>): void {
    const newEntry: ProgressEntry = {
      ...entry,
      id: Date.now().toString(36) + Math.random().toString(36).substring(2, 7)
    };
    const entries = [...this.entriesSubject.value, newEntry].sort((a, b) =>
      a.date.localeCompare(b.date)
    );
    this.entriesSubject.next(entries);
    this.saveEntries();
  }

  updateEntry(id: string, updates: Partial<ProgressEntry>): void {
    const entries = this.entriesSubject.value.map(e =>
      e.id === id ? { ...e, ...updates } : e
    ).sort((a, b) => a.date.localeCompare(b.date));
    this.entriesSubject.next(entries);
    this.saveEntries();
  }

  deleteEntry(id: string): void {
    const entries = this.entriesSubject.value.filter(e => e.id !== id);
    this.entriesSubject.next(entries);
    this.saveEntries();
  }

  setGoal(goal: ProgressGoal): void {
    this.goalSubject.next(goal);
    this.saveGoal();
  }

  clearGoal(): void {
    this.goalSubject.next(null);
    localStorage.removeItem(this.GOAL_KEY);
  }

  getWeightProgress(): { date: string; weight: number }[] {
    return this.entriesSubject.value
      .filter(e => e.weight_kg > 0)
      .map(e => ({ date: e.date, weight: e.weight_kg }));
  }

  getBodyFatProgress(): { date: string; body_fat: number }[] {
    return this.entriesSubject.value
      .filter(e => e.body_fat_pct != null && e.body_fat_pct > 0)
      .map(e => ({ date: e.date, body_fat: e.body_fat_pct! }));
  }

  getLatestEntry(): ProgressEntry | null {
    const entries = this.entriesSubject.value;
    return entries.length > 0 ? entries[entries.length - 1] : null;
  }

  getWeightChange(): number | null {
    const entries = this.entriesSubject.value;
    if (entries.length < 2) return null;
    const latest = entries[entries.length - 1].weight_kg;
    const previous = entries[entries.length - 2].weight_kg;
    return Math.round((latest - previous) * 10) / 10;
  }

  getDaysRemaining(): number | null {
    const goal = this.goalSubject.value;
    if (!goal) return null;
    const target = new Date(goal.target_date);
    const today = new Date();
    const diff = target.getTime() - today.getTime();
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  }

  getGoalWeightDiff(): number | null {
    const goal = this.goalSubject.value;
    if (!goal) return null;
    const latest = this.getLatestEntry();
    if (!latest) return null;
    return Math.round((latest.weight_kg - goal.target_weight_kg) * 10) / 10;
  }
}