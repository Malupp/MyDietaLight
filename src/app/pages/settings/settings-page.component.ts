import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { AiService, ProviderConfig } from '../../services/ai.service';
import { MealPlanService } from '../../services/meal-plan.service';
import { MealPlanPersistenceService } from '../../services/meal-plan-persistence.service';

@Component({
  selector: 'app-settings-page',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './settings-page.component.html',
  styleUrls: ['./settings-page.component.scss']
})
export class SettingsPageComponent implements OnInit {
  isDarkMode = false;
  currentUser$ = this.authService.currentUser$;

  providers: ProviderConfig[] = [];
  showApiKey: Record<string, boolean> = {};
  saveMessage = '';

  constructor(
    public authService: AuthService,
    private aiService: AiService,
    private mealPlanService: MealPlanService,
    private persistence: MealPlanPersistenceService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.isDarkMode = localStorage.getItem('dietalight_dark') === 'true';
    this.providers = this.aiService.getProviders();
    for (const p of this.providers) {
      this.showApiKey[p.id] = false;
    }
  }

  toggleDarkMode(): void {
    this.isDarkMode = !this.isDarkMode;
    localStorage.setItem('dietalight_dark', String(this.isDarkMode));
    document.body.classList.toggle('dark-mode', this.isDarkMode);
  }

  toggleApiKeyVisibility(id: string): void {
    this.showApiKey[id] = !this.showApiKey[id];
  }

  saveProviders(): void {
    for (const p of this.providers) {
      this.aiService.updateProvider(p.id, { apiKey: p.apiKey, model: p.model, enabled: p.enabled });
    }
    this.saveMessage = 'Impostazioni AI salvate con successo!';
    setTimeout(() => { this.saveMessage = ''; }, 3000);
  }

  async logout(): Promise<void> {
    await this.authService.logout();
    this.router.navigate(['/login']);
  }

  exportData(): void {
    const plan = this.persistence.loadMealPlan();
    if (!plan) {
      alert('Nessun dato da esportare.');
      return;
    }
    const data = JSON.stringify(plan, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mydietalight-piano-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  resetData(): void {
    if (confirm('Sei sicuro di voler resettare il piano settimanale? Questa azione è irreversibile.')) {
      this.mealPlanService.resetPlan();
    }
  }

  getProviderHelp(id: string): { url: string; label: string; hint: string } {
    if (id === 'openrouter') {
      return {
        url: 'https://openrouter.ai/keys',
        label: 'OpenRouter',
        hint: 'Accedi a 100+ modelli AI. La key inizia per sk-or-... Piano free e a pagamento disponibili. Consigliamo di usare google/gemma-3-27b-it:free (fare copia e incolla del modello all\'interno del campo)'
      };
    }
    return {
      url: 'https://console.groq.com/keys',
      label: 'Groq Console',
      hint: 'Gratuita, 30 richieste/minuto. La key inizia per gsk_... Salvala subito dopo la creazione!'
    };
  }
}