import { Component, EventEmitter, Input, Output, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Meal } from '../../models/meal-plan.model';

@Component({
  selector: 'app-meal-card',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './meal-card.component.html',
  styleUrls: ['./meal-card.component.scss']
})
export class MealCardComponent {
  @Input() meal!: Meal;
  @Output() remove = new EventEmitter<string>();
  @Output() edit = new EventEmitter<{ mealId: string; quantity: number }>();
  @Output() unitToggle = new EventEmitter<void>();

  quantity = 0;

  ngOnInit() {
    this.quantity = this.meal.quantity;
  }

  get kcal(): number {
    return Math.round(this.meal.foodItem.energy_kcal * (this.quantity / 100));
  }

  onQuantityChange(): void {
    this.edit.emit({ mealId: this.meal.id, quantity: this.quantity });
  }

  onRemove(): void {
    this.remove.emit(this.meal.id);
  }

  onUnitToggle(): void {
    this.unitToggle.emit();
  }
}
