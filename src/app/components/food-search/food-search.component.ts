import { Component, EventEmitter, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FoodSearchService } from '../../services/food-search.service';
import { FoodItem } from '../../models/meal-plan.model';

@Component({
  selector: 'app-food-search',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './food-search.component.html',
  styleUrls: ['./food-search.component.scss']
})
export class FoodSearchComponent {
  query = '';
  results$ = this.foodSearch.results$;
  loading$ = this.foodSearch.loading$;
  error$ = this.foodSearch.error$;

  @Output() foodSelected = new EventEmitter<FoodItem>();

  constructor(private foodSearch: FoodSearchService) {}

  onSearch(): void {
    this.foodSearch.search(this.query);
  }

  select(item: FoodItem): void {
    this.foodSelected.emit(item);
    this.query = '';
    this.foodSearch.clear();
  }
}
