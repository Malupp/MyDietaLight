import { Component, Output, EventEmitter, HostListener, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { AppUser } from '../../services/auth.service';
import { FoodSearchService } from '../../services/food-search.service';
import { MealPlanService } from '../../services/meal-plan.service';
import { FoodItem, Day } from '../../models/meal-plan.model';

@Component({
  selector: 'app-top-bar',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './top-bar.component.html',
  styleUrls: ['./top-bar.component.scss']
})
export class TopBarComponent implements OnInit {
  @Output() darkModeToggle = new EventEmitter<boolean>();
  @Output() menuToggle = new EventEmitter<void>();

  showDropdown = false;
  isDarkMode = localStorage.getItem('dietalight_dark') === 'true';
  currentUser: AppUser | null = null;
  isLoggedIn = false;

  searchQuery = '';
  searchResults: FoodItem[] = [];
  searchLoading = false;
  searchError: string | null = null;
  showSearch = false;

  categories = ['Colazione', 'Spuntino 1', 'Pranzo', 'Spuntino 2', 'Cena'];
  days: Day[] = ['Lunedì','Martedì','Mercoledì','Giovedì','Venerdì','Sabato','Domenica'];
  selectedDay: Day = 'Lunedì';
  selectedCategory = 'Pranzo';
  showDayPicker = false;

  compareList: FoodItem[] = [];
  showCompare = false;

  private searchSub: any;

  constructor(
    private authService: AuthService,
    private router: Router,
    private foodSearch: FoodSearchService,
    private mealPlanService: MealPlanService
  ) {}

  ngOnInit(): void {
    this.authService.currentUser$.subscribe(user => {
      this.currentUser = user;
    });
    this.authService.isLoggedIn$.subscribe(isLoggedIn => {
      this.isLoggedIn = isLoggedIn;
    });

    this.foodSearch.results$.subscribe(results => {
      this.searchResults = results;
      this.showSearch = results.length > 0;
    });
    this.foodSearch.loading$.subscribe(loading => {
      this.searchLoading = loading;
    });
    this.foodSearch.error$.subscribe(error => {
      this.searchError = error;
    });

    const today = new Date().getDay();
    const dayMap: Record<number, Day> = { 1: 'Lunedì', 2: 'Martedì', 3: 'Mercoledì', 4: 'Giovedì', 5: 'Venerdì', 6: 'Sabato', 0: 'Domenica' };
    this.selectedDay = dayMap[today] || 'Lunedì';
  }

  onSearchInput(): void {
    if (this.searchQuery.trim().length >= 2) {
      this.foodSearch.search(this.searchQuery);
    } else {
      this.foodSearch.clear();
      this.searchResults = [];
      this.showSearch = false;
    }
  }

  addToPlan(food: FoodItem): void {
    const isLiquid = this.isLiquidFood(food.name);
    const meal = {
      id: Math.random().toString(36).substring(2, 9),
      category: this.selectedCategory,
      foodItem: food,
      quantity: 100,
      unit: isLiquid ? 'ml' as const : 'g' as const
    };
    this.mealPlanService.addMeal(this.selectedDay, meal);
    this.closeSearch();
  }

  addToCompare(food: FoodItem): void {
    if (this.compareList.length >= 3) return;
    if (this.compareList.some(f => f.id === food.id)) return;
    this.compareList.push(food);
    if (this.compareList.length === 2) {
      this.showCompare = true;
    }
  }

  removeFromCompare(food: FoodItem): void {
    this.compareList = this.compareList.filter(f => f.id !== food.id);
    if (this.compareList.length < 2) {
      this.showCompare = false;
    }
  }

  isInCompare(food: FoodItem): boolean {
    return this.compareList.some(f => f.id === food.id);
  }

  toggleCompare(food: FoodItem): void {
    if (this.isInCompare(food)) {
      this.removeFromCompare(food);
    } else {
      this.addToCompare(food);
    }
  }

  getCompareMacro(food: FoodItem, key: 'energy_kcal' | 'proteins_g' | 'carbohydrates_g' | 'fat_g'): number {
    return Math.round(food[key] * 10) / 10;
  }

  closeSearch(): void {
    this.searchQuery = '';
    this.searchResults = [];
    this.showSearch = false;
    this.foodSearch.clear();
  }

  closeCompare(): void {
    this.showCompare = false;
    this.compareList = [];
  }

  private isLiquidFood(name: string): boolean {
    const liquids = ['latte', 'yogurt da bere', 'succo', 'acqua', 'the', 'tè', 'kefir', 'frullato', 'birra', 'vino', 'spremuta'];
    const lower = name.toLowerCase();
    return liquids.some(l => lower.includes(l));
  }

  toggleDropdown(): void {
    this.showDropdown = !this.showDropdown;
  }

  closeDropdown(): void {
    this.showDropdown = false;
  }

  toggleDarkMode(): void {
    this.isDarkMode = !this.isDarkMode;
    localStorage.setItem('dietalight_dark', String(this.isDarkMode));
    this.darkModeToggle.emit(this.isDarkMode);
    this.applyDarkMode();
  }

  private applyDarkMode(): void {
    document.body.classList.toggle('dark-mode', this.isDarkMode);
  }

  getUserInitials(): string {
    if (this.currentUser?.displayName) {
      return this.currentUser.displayName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
    }
    if (this.currentUser?.email) {
      return this.currentUser.email[0].toUpperCase();
    }
    return '?';
  }

  async logout(): Promise<void> {
    this.showDropdown = false;
    try {
      await this.authService.logout();
      this.router.navigate(['/login']);
    } catch {
      console.error('Errore durante il logout');
    }
  }

  goToSettings(): void {
    this.showDropdown = false;
    this.router.navigate(['/settings']);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event): void {
    const target = event.target as HTMLElement;
    if (!target.closest('.avatar-wrapper')) {
      this.showDropdown = false;
    }
    if (!target.closest('.search-wrapper') && !target.closest('.compare-overlay')) {
      this.showSearch = false;
    }
  }
}