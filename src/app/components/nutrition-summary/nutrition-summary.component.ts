import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NutritionTotals } from '../../models/meal-plan.model';

@Component({
  selector: 'app-nutrition-summary',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './nutrition-summary.component.html',
  styleUrls: ['./nutrition-summary.component.scss']
})
export class NutritionSummaryComponent {
  @Input() totals: NutritionTotals | null = null;
}
