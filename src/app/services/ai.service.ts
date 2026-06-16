import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of, timer, switchMap, catchError, map, throwError } from 'rxjs';
import { DietProfile } from '../models/meal-plan.model';

export interface AiMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ProviderConfig {
  id: string;
  label: string;
  apiKey: string;
  model: string;
  enabled: boolean;
  baseUrl: string;
}

@Injectable({ providedIn: 'root' })
export class AiService {
  private providers: ProviderConfig[] = [];
  private lastRequestTime = 0;
  private readonly MIN_INTERVAL_MS = 3000;
  private readonly MAX_RETRIES = 2;
  private readonly RETRY_DELAYS_MS = [5000, 15000];

  constructor(private http: HttpClient) {
    this.loadProviders();
  }

  private loadProviders(): void {
    const saved = localStorage.getItem('dietalight_ai_providers');
    if (saved) {
      try {
        const parsed: ProviderConfig[] = JSON.parse(saved);
        const valid = parsed.filter(p => p.id === 'groq' || p.id === 'openrouter');
        const hasOpenRouter = valid.some(p => p.id === 'openrouter');
        if (!hasOpenRouter) {
          valid.push(this.defaultOpenRouterProvider());
        }
        this.providers = valid;
      } catch {
        this.providers = this.defaultProviders();
      }
    } else {
      this.providers = this.defaultProviders();
    }
  }

  private defaultOpenRouterProvider(): ProviderConfig {
    return {
      id: 'openrouter',
      label: 'OpenRouter',
      apiKey: '',
      model: 'google/gemini-2.0-flash-001',
      enabled: false,
      baseUrl: 'https://openrouter.ai/api/v1/chat/completions'
    };
  }

  private defaultProviders(): ProviderConfig[] {
    return [
      {
        id: 'groq',
        label: 'Groq',
        apiKey: '',
        model: 'llama-3.3-70b-versatile',
        enabled: false,
        baseUrl: 'https://api.groq.com/openai/v1/chat/completions'
      },
      this.defaultOpenRouterProvider()
    ];
  }

  private saveProviders(): void {
    localStorage.setItem('dietalight_ai_providers', JSON.stringify(this.providers));
  }

  getProviders(): ProviderConfig[] {
    return this.providers.map(p => ({ ...p }));
  }

  updateProvider(id: string, config: Partial<ProviderConfig>): void {
    const idx = this.providers.findIndex(p => p.id === id);
    if (idx !== -1) {
      this.providers[idx] = { ...this.providers[idx], ...config };
      this.saveProviders();
    }
  }

  isConfigured(): boolean {
    return this.providers.some(p => p.enabled && !!p.apiKey);
  }

  buildFoodContext(foods: any[]): string {
    if (!foods || foods.length === 0) return '';
    return foods.slice(0, 6).map((f, i) =>
      `${i + 1}. ${f.name} — ${f.kcal} kcal/100g | Proteine: ${f.protein}g | Carboidrati: ${f.carbs}g | Grassi: ${f.fat}g`
    ).join('\n');
  }

  chat(messages: AiMessage[], foodContext?: string): Observable<string> {
    const activeProviders = this.providers.filter(p => p.enabled && !!p.apiKey);
    if (activeProviders.length === 0) {
      return of('⚠️ Nessun provider AI configurato. Vai su Impostazioni per inserire almeno una API key (Groq o OpenRouter).');
    }

    const now = Date.now();
    const elapsed = now - this.lastRequestTime;
    if (elapsed < this.MIN_INTERVAL_MS) {
      const wait = this.MIN_INTERVAL_MS - elapsed;
      return timer(wait).pipe(
        switchMap(() => this.tryProviders(activeProviders, messages, foodContext, 0))
      );
    }

    return this.tryProviders(activeProviders, messages, foodContext, 0);
  }

  private tryProviders(
    providers: ProviderConfig[],
    messages: AiMessage[],
    foodContext: string | undefined,
    retryCount: number
  ): Observable<string> {
    if (providers.length === 0) {
      return of('❌ Nessun provider AI disponibile. Abilitalo nelle impostazioni inserendo una API key.');
    }

    const [first, ...rest] = providers;
    this.lastRequestTime = Date.now();

    return this.sendRequest(first, messages, foodContext).pipe(
      catchError(err => {
        const errMsg = err?.message || 'Errore sconosciuto';
        const is429 = err?.status === 429;

        if (is429 && retryCount < this.MAX_RETRIES) {
          const delayMs = this.RETRY_DELAYS_MS[retryCount] || 10000;
          console.warn(`${first.label} 429, retry ${retryCount + 1}/${this.MAX_RETRIES} tra ${delayMs}ms...`);
          return timer(delayMs).pipe(
            switchMap(() => this.tryProviders(providers, messages, foodContext, retryCount + 1))
          );
        }

        if (is429 && retryCount >= this.MAX_RETRIES && rest.length > 0) {
          console.warn(`${first.label} 429 esaurito, passo a ${rest[0].label}...`);
          return this.tryProviders(rest, messages, foodContext, 0);
        }

        if (rest.length > 0) {
          console.warn(`Provider ${first.id} fallito, passo a ${rest[0].id}...`);
          return this.tryProviders(rest, messages, foodContext, 0);
        }
        return of(errMsg);
      })
    );
  }

  private sendRequest(provider: ProviderConfig, messages: AiMessage[], foodContext?: string): Observable<string> {
    if (provider.id === 'groq' || provider.id === 'openrouter') {
      return this.sendOpenAiCompatible(provider, messages, foodContext);
    }
    return of('❌ Provider non supportato.');
  }

  private sendOpenAiCompatible(provider: ProviderConfig, messages: AiMessage[], foodContext?: string): Observable<string> {
    const isRecipeRequest = messages.some(m =>
      m.content.includes('Genera 3 ricette') || m.content.includes('RISPONDI SOLO CON IL JSON')
    );

    const systemPrompt = this.buildSystemPrompt();

    const apiMessages: any[] = [{ role: 'system', content: systemPrompt }];
    for (const m of messages) {
      apiMessages.push({ role: m.role, content: m.content });
    }

    if (foodContext) {
      const lastMsg = apiMessages[apiMessages.length - 1];
      apiMessages[apiMessages.length - 1] = {
        ...lastMsg,
        content: lastMsg.content + `\n\nAlimenti trovati su Open Food Facts:\n${foodContext}`
      };
    }

    const body: any = {
      model: provider.model,
      messages: apiMessages,
      temperature: 0.7,
      max_tokens: isRecipeRequest ? 4096 : 512
    };

    const headers: Record<string, string> = {
      'Authorization': `Bearer ${provider.apiKey}`,
      'Content-Type': 'application/json'
    };
    if (provider.id === 'openrouter') {
      headers['HTTP-Referer'] = 'https://dietalight.app';
      headers['X-Title'] = 'DietaLight';
    }

    return this.http.post<any>(provider.baseUrl, body, { headers }).pipe(
      map(res => {
        const text = res?.choices?.[0]?.message?.content;
        return text || 'Non ho potuto generare una risposta. Riprova!';
      }),
      catchError(err => {
        console.warn(`${provider.label} error:`, err.status, err.message);
        const label = provider.label;
        const msg =
          err.status === 401 ? `❌ ${label}: API key non valida.` :
          err.status === 429 ? `⏳ ${label}: limite richieste raggiunto.` :
          err.status === 402 ? `❌ ${label}: credito insufficiente. Ricarica su ${label}.` :
          err.status === 0   ? `❌ ${label}: errore di rete.` :
          `❌ ${label}: errore (codice ${err.status || '?'}).`;
        const error: any = new Error(msg);
        error.status = err.status;
        return throwError(() => error);
      })
    );
  }

  private buildSystemPrompt(): string {
    return `Sei MyDietaLight, un assistente nutrizionale esperto e amichevole.

Regole:
- Rispondi SEMPRE in italiano
- Sii conciso ma informativo (max 150 parole per chat, max 4000 token per ricette)
- Usa emoji per rendere la risposta più piacevole
- Se ti vengono forniti dati nutrizionali, usali per dare consigli specifici
- Suggerisci porzioni ragionevoli quando appropriato
- Non dare consigli medici, solo suggerimenti nutrizionali generali
- Formatta la risposta in modo chiaro con elenchi puntati se necessario
- Quando ti viene chiesto JSON, rispondi SOLO con il JSON, senza markdown, senza testo prima o dopo`;
  }

  generateNutritionAdvice(userQuery: string, foods: any[]): Observable<string> {
    const foodContext = this.buildFoodContext(foods);
    const messages: AiMessage[] = [{ role: 'user', content: userQuery }];
    return this.chat(messages, foodContext || undefined);
  }

  generateMealPlan(
    profile: DietProfile,
    macros: { targetCalories: number; proteinG: number; carbsG: number; fatG: number }
  ): Observable<string> {
    const categories = profile.meals_per_day === 3
      ? ['Colazione', 'Pranzo', 'Cena']
      : profile.meals_per_day === 4
        ? ['Colazione', 'Spuntino', 'Pranzo', 'Cena']
        : ['Colazione', 'Spuntino mattutino', 'Pranzo', 'Spuntino pomeridiano', 'Cena'];

    const days = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'];

    const categoriesStr = categories.join(', ');
    const exampleDay: Record<string, object[]> = {};
    for (const cat of categories) {
      exampleDay[cat] = [{ "nome": "alimento esempio", "quantita_g": 100, "calorie": 200, "proteine_g": 10, "carboidrati_g": 25, "grassi_g": 8 }];
    }

    const goalMap: Record<string, string> = {
      'dimagrire': 'dimagrire (deficit calorico)',
      'mantenere': 'mantenere il peso',
      'aumentare_muscolo': 'aumentare la massa muscolare (surplus calorico)',
      'ricomposizione': 'ricomposizione corporea (perdere grasso e guadagnare muscolo)'
    };
    const goalDesc = goalMap[profile.goal] || profile.goal;

    const dietMap: Record<string, string> = {
      'onnivora': 'onnivora (tutti i cibi permessi)',
      'vegetariana': 'vegetariana (no carne/pesce, sì uova e latticini)',
      'vegana': 'vegana (nessun prodotto animale)',
      'cheto': 'chetogenica (alta quota grassi, bassa quota carboidrati <30g)',
      'paleo': 'paleo (no cereali, legumi, latticini, zuccheri raffinati)',
      'mediterranea': 'mediterranea (frutta, verdura, cereali integrali, olio d\'oliva, pesce)'
    };
    const dietDesc = dietMap[profile.diet_type] || profile.diet_type;

    const prompt = `Genera un piano alimentare settimanale VARIATO e REALISTICO per una persona con questo profilo:
- Età: ${profile.age} anni, Sesso: ${profile.gender}, Peso: ${profile.weight_kg} kg, Altezza: ${profile.height_cm} cm
- Livello attività: ${profile.activity_level}
- Obiettivo: ${goalDesc}
- Tipo dieta: ${dietDesc}
- Allergie: ${profile.allergies.length > 0 ? profile.allergies.join(', ') : 'Nessuna'}
- Pasti al giorno: ${profile.meals_per_day} (${categoriesStr})
- Calorie obiettivo giornaliere: ~${macros.targetCalories} kcal
- Macronutrienti: Proteine ${macros.proteinG}g, Carboidrati ${macros.carbsG}g, Grassi ${macros.fatG}g

RISPONDI SOLO CON IL JSON, senza markdown, senza testo prima o dopo. Formato OBBLIGATORIO:

{
  "piano": {
    "${days[0]}": ${JSON.stringify(exampleDay)},
    "${days[1]}": { ... },
    ...tutti i 7 giorni...
  }
}

REGOLE OBBLIGATORIE:
1. OGNI giorno DEVE avere ESATTAMENTE ${profile.meals_per_day} pasti con queste chiavi: ${categories.map(c => `"${c}"`).join(', ')}
2. OGNI pasto DEVE avere 2-4 alimenti diversi
3. Le calorie totali di ogni giorno DEVONO essere vicine a ${macros.targetCalories} kcal (±10%)
4. VARIA i pasti tra i giorni — NON ripetere gli stessi alimenti ogni giorno
5. Distribuisci le calorie: colazione ~25%, pranzo ~35%, cena ~30%, spuntini ~5-10% ciascuno
6. NON includere alimenti a cui la persona è allergica (${profile.allergies.length > 0 ? profile.allergies.join(', ') : 'nessuna'})
7. Usa alimenti realistici e comuni nella dieta ${dietDesc}
8. Le quantità sono in grammi (g), varia porzioni tra 50g e 300g a seconda dell'alimento
9. Sii creativo: usa frutta di stagione, cereali integrali, legumi, pesce, carni diverse, verdure varie`;

    const messages: AiMessage[] = [{ role: 'user', content: prompt }];
    return this.chat(messages);
  }
}
