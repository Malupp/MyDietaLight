import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Observable, of, switchMap, catchError, Subscription, finalize } from 'rxjs';
import { AiService, AiMessage, ProviderConfig } from '../../services/ai.service';
import { FoodFactsApiService } from '../../services/food-facts-api.service';

interface ChatMessage {
  role: 'user' | 'bot';
  text: string;
  timestamp: Date;
}

@Component({
  selector: 'app-ai-chatbot',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './ai-chatbot.component.html',
  styleUrls: ['./ai-chatbot.component.scss']
})
export class AiChatbotComponent implements OnInit, OnDestroy {
  messages: ChatMessage[] = [];
  userInput = '';
  isLoading = false;
  isCollapsed = true;
  showSettings = false;

  providers: ProviderConfig[] = [];

  private conversationHistory: AiMessage[] = [];
  private readonly MAX_HISTORY = 6;
  private requestSub: Subscription | null = null;

  constructor(
    private aiService: AiService,
    private foodApi: FoodFactsApiService,
    private router: Router
  ) {}

ngOnInit(): void {
    this.providers = this.aiService.getProviders();

    this.messages.push({
      role: 'bot',
      text: this.aiService.isConfigured()
        ? 'Ciao! Sono MyDietaLight 🥗\nChiedimi di confrontare alimenti, calcolare dosi o suggerire varianti!'
        : '👋 Benvenuto in MyDietaLight!\n\nPer usare l\'assistente AI, serve almeno una API key.\n\nVai su ⚙️ Impostazioni nella sidebar per configurare Gemini o Groq.\n\n📋 COME OTTENERE LE KEY:\n\n🟢 GEMINI (Consigliato)\n1. Vai su aistudio.google.com/api-keys\n2. Crea una API key (inizia per AIza...)\n3. Incollala in Impostazioni\n→ Gratis, 15 richieste/minuto\n\n🟣 GROQ (Alternativa veloce)\n1. Vai su console.groq.com/keys\n2. Crea una API key (inizia per gsk_...)\n3. Incollala in Impostazioni\n→ Gratis, 30 richieste/minuto\n\n💡 Comunque posso cercare alimenti su Open Food Facts anche senza API key!',
      timestamp: new Date()
    });
  }

  ngOnDestroy(): void {
    this.requestSub?.unsubscribe();
  }

  toggleChat(): void {
    this.isCollapsed = !this.isCollapsed;
  }

  toggleSettings(): void {
    this.isCollapsed = true;
    this.router.navigate(['/settings']);
  }

  saveSettings(): void {
    for (const p of this.providers) {
      this.aiService.updateProvider(p.id, { apiKey: p.apiKey, model: p.model, enabled: p.enabled });
    }
    this.showSettings = false;
    const configured = this.providers.filter(p => p.enabled && p.apiKey).map(p => p.label);
    this.messages.push({
      role: 'bot',
      text: configured.length
        ? `✅ Salvato! Provider attivi: ${configured.join(' → ')}\nFallback automatico abilitato.`
        : '⚠️ Nessun provider configurato. Inserisci almeno una API key.',
      timestamp: new Date()
    });
  }

  quickAsk(type: string): void {
    const prompts: Record<string, string> = {
      confronto: 'Confronta pasta e riso: quale scegliere e quando?',
      dosi: 'Quanta pasta posso mangiare al giorno senza esagerare con i carboidrati?',
      colazione: 'Cosa mi consigli per una colazione sana e proteica?',
      pranzo: 'Quali alimenti mi consigli per un pranzo equilibrato?',
      cena: 'Cosa posso mangiare per una cena leggera ma saziante?'
    };
    this.userInput = prompts[type] || prompts['pranzo'];
    this.sendMessage();
  }

  sendMessage(): void {
    if (!this.userInput.trim() || this.isLoading) return;

    const userText = this.userInput;
    this.messages.push({ role: 'user', text: userText, timestamp: new Date() });
    this.conversationHistory.push({ role: 'user', content: userText });

    const query = this.userInput;
    this.userInput = '';
    this.isLoading = true;

    this.requestSub?.unsubscribe();

    this.requestSub = this.foodApi.search(this.extractSearchTerms(query)).pipe(
      switchMap(foods => {
        const foodContext = this.aiService.buildFoodContext(
          foods
            .filter(f => f.energy_kcal > 0)
            .slice(0, 6)
            .map(f => ({
              name: f.name,
              kcal: Math.round(f.energy_kcal),
              protein: Math.round(f.proteins_g * 10) / 10,
              carbs: Math.round(f.carbohydrates_g * 10) / 10,
              fat: Math.round(f.fat_g * 10) / 10
            }))
        );

        if (this.aiService.isConfigured()) {
          const history = this.conversationHistory.slice(-this.MAX_HISTORY);
          return this.aiService.chat(history, foodContext || undefined);
        } else {
          return of(this.generateFallbackResponse(query, foods));
        }
      }),
      catchError(err => {
        console.warn('Food search failed, trying AI without context:', err);
        if (this.aiService.isConfigured()) {
          const history = this.conversationHistory.slice(-this.MAX_HISTORY);
          return this.aiService.chat(history);
        }
        return of('Non sono riuscito a cercare alimenti. Configura una API key per un\'assistenza completa.');
      }),
      finalize(() => {
        this.isLoading = false;
      })
    ).subscribe({
      next: (response: string) => {
        this.messages.push({ role: 'bot', text: response, timestamp: new Date() });
        this.conversationHistory.push({ role: 'assistant', content: response });
        if (this.conversationHistory.length > this.MAX_HISTORY * 2) {
          this.conversationHistory = this.conversationHistory.slice(-this.MAX_HISTORY);
        }
        this.providers = this.aiService.getProviders();
      },
      error: (err: string) => {
        this.messages.push({ role: 'bot', text: err || '❌ Errore imprevisto. Riprova.', timestamp: new Date() });
      }
    });
  }

  private extractSearchTerms(query: string): string {
    const lowerQuery = query.toLowerCase();

    const matchConfronto = lowerQuery.match(/confronta?\s+([\w\s]+?)\s+(?:e|vs|con|versus)\s+([\w\s]+)/i);
    if (matchConfronto) {
      return `${matchConfronto[1].trim()} ${matchConfronto[2].trim()}`;
    }

    if (lowerQuery.includes('proteic') || lowerQuery.includes('proteine')) return 'chicken eggs greek yogurt';
    if (lowerQuery.includes('legger') || lowerQuery.includes('light')) return 'salad vegetables fruit';
    if (lowerQuery.includes('carboidrat') || lowerQuery.includes('energia')) return 'pasta rice bread oats';
    if (lowerQuery.includes('colazione')) return 'yogurt oats cereal milk';
    if (lowerQuery.includes('pranzo')) return 'pasta rice chicken salad';
    if (lowerQuery.includes('cena')) return 'fish vegetables chicken';
    if (lowerQuery.includes('spuntino') || lowerQuery.includes('snack')) return 'nuts fruit yogurt bar';
    if (lowerQuery.includes('pasta')) return 'pasta spaghetti';
    if (lowerQuery.includes('riso')) return 'rice basmati';
    if (lowerQuery.includes('frutta')) return 'fruit apple banana';
    if (lowerQuery.includes('verdura') || lowerQuery.includes('insalata')) return 'vegetables salad';
    if (lowerQuery.includes('carne') || lowerQuery.includes('pollo')) return 'chicken beef meat';
    if (lowerQuery.includes('pesce')) return 'fish salmon tuna';

    const words = query.split(' ').filter(w => w.length > 3).slice(0, 3);
    return words.join(' ') || 'healthy food';
  }

  private generateFallbackResponse(query: string, foods: any[]): string {
    if (!foods || foods.length === 0) {
      return 'Nessun alimento trovato. Prova termini più generici!\n\n💡 Configura una API key per risposte personalizzate.';
    }

    let response = '🔍 Trovato su Open Food Facts:\n\n';
    const topFoods = foods.filter(f => f.energy_kcal > 0).slice(0, 5);

    for (const food of topFoods) {
      response += `• ${food.name}\n`;
      response += `  ${Math.round(food.energy_kcal)} kcal | P: ${Math.round(food.proteins_g * 10) / 10}g | C: ${Math.round(food.carbohydrates_g * 10) / 10}g | G: ${Math.round(food.fat_g * 10) / 10}g\n\n`;
    }

    response += '💡 Configura Gemini o Groq nelle impostazioni per consigli personalizzati!';
    return response;
  }
}