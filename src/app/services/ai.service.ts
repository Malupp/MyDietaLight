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
  private readonly MIN_INTERVAL_MS = 5000;

  constructor(private http: HttpClient) {
    this.loadProviders();
  }

  private loadProviders(): void {
    const saved = localStorage.getItem('dietalight_ai_providers');
    if (saved) {
      try {
        this.providers = JSON.parse(saved);
      } catch {
        this.providers = this.defaultProviders();
      }
    } else {
      this.providers = this.defaultProviders();
    }
  }

  private defaultProviders(): ProviderConfig[] {
    const oldKey = localStorage.getItem('dietalight_ai_key') || '';
    const oldModel = localStorage.getItem('dietalight_ai_model') || 'gemini-2.0-flash';

    const groqKey = '';
    const geminiKey = oldKey;

    return [
      {
        id: 'groq',
        label: 'Groq',
        apiKey: groqKey,
        model: 'llama-3.3-70b-versatile',
        enabled: !!groqKey,
        baseUrl: 'https://api.groq.com/openai/v1/chat/completions'
      },
      {
        id: 'gemini',
        label: 'Gemini',
        apiKey: geminiKey,
        model: oldModel,
        enabled: !!geminiKey,
        baseUrl: 'https://generativelanguage.googleapis.com/v1beta/models'
      }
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
      return of('⚠️ Nessun provider AI configurato. Clicca ⚙️ per inserire almeno una API key (Gemini o Groq).');
    }

    const now = Date.now();
    const elapsed = now - this.lastRequestTime;
    if (elapsed < this.MIN_INTERVAL_MS) {
      const wait = this.MIN_INTERVAL_MS - elapsed;
      return timer(wait).pipe(
        switchMap(() => this.tryProviders(activeProviders, messages, foodContext))
      );
    }

    return this.tryProviders(activeProviders, messages, foodContext);
  }

  private tryProviders(providers: ProviderConfig[], messages: AiMessage[], foodContext?: string): Observable<string> {
    if (providers.length === 0) {
      return of('❌ Nessun provider AI disponibile. Abilitalo nelle impostazioni inserendo una API key.');
    }

    const [first, ...rest] = providers;
    this.lastRequestTime = Date.now();

    return this.sendRequest(first, messages, foodContext).pipe(
      catchError(err => {
        const errMsg = err?.message || 'Errore sconosciuto';
        if (rest.length > 0) {
          return this.tryProviders(rest, messages, foodContext);
        }
        return of(errMsg);
      })
    );
  }

  private sendRequest(provider: ProviderConfig, messages: AiMessage[], foodContext?: string): Observable<string> {
    if (provider.id === 'gemini') {
      return this.sendGemini(provider, messages, foodContext);
    } else if (provider.id === 'groq') {
      return this.sendGroq(provider, messages, foodContext);
    }
    return of('❌ Provider non supportato.');
  }

  private sendGemini(provider: ProviderConfig, messages: AiMessage[], foodContext?: string): Observable<string> {
    const isRecipeRequest = messages.some(m => m.content.includes('Genera 3 ricette') || m.content.includes('RISPONDI SOLO CON IL JSON'));
    const systemPrompt = `Sei MyDietaLight, un assistente nutrizionale esperto e amichevole.

Regole:
- Rispondi SEMPRE in italiano
- Sii conciso ma informativo (max 150 parole per chat, max 4000 token per ricette)
- Usa emoji per rendere la risposta più piacevole
- Se ti vengono forniti dati nutrizionali, usali per dare consigli specifici
- Suggerisci porzioni ragionevoli quando appropriato
- Non dare consigli medici, solo suggerimenti nutrizionali generali
- Formatta la risposta in modo chiaro con elenchi puntati se necessario
- Quando ti viene chiesto JSON, rispondi SOLO con il JSON, senza markdown, senza testo prima o dopo`;

    let contents: any[];
    if (messages.length > 1) {
      contents = messages.map(m => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }]
      }));
    } else {
      contents = [{ role: 'user', parts: [{ text: messages[0]?.content || '' }] }];
    }

    if (foodContext && contents.length > 0) {
      const lastContent = contents[contents.length - 1].parts[0].text;
      contents[contents.length - 1].parts[0].text = lastContent + `\n\nAlimenti trovati su Open Food Facts:\n${foodContext}`;
    }

    const body: any = {
      contents,
      systemInstruction: {
        parts: [{ text: systemPrompt }]
      },
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: isRecipeRequest ? 4096 : 500
      }
    };

    const url = `${provider.baseUrl}/${provider.model}:generateContent?key=${provider.apiKey}`;

    return this.http.post<any>(url, body).pipe(
      map(res => {
        const text = res?.candidates?.[0]?.content?.parts?.[0]?.text;
        return text || 'Non ho potuto generare una risposta. Riprova!';
      }),
      catchError(err => {
        console.warn('Gemini error:', err.status, err.message);
        const msg = err.status === 400 ? '❌ Gemini: modello non valido. Controlla nelle impostazioni.'
          : err.status === 403 ? '❌ Gemini: API key non valida o disabilitata.'
          : err.status === 429 ? '⏳ Gemini: limite richieste raggiunto (15/min). Attenda 1 minuto.'
          : err.status === 0 ? '❌ Gemini: errore di rete o CORS.'
          : '❌ Gemini: errore (codice ' + (err.status || '?') + ').';
        return throwError(() => new Error(msg));
      })
    );
  }

  private sendGroq(provider: ProviderConfig, messages: AiMessage[], foodContext?: string): Observable<string> {
    const isRecipeRequest = messages.some(m => m.content.includes('Genera 3 ricette') || m.content.includes('RISPONDI SOLO CON IL JSON'));
    const systemPrompt = `Sei MyDietaLight, un assistente nutrizionale esperto e amichevole.

Regole:
- Rispondi SEMPRE in italiano
- Sii conciso ma informativo (max 150 parole per chat, max 4000 token per ricette)
- Usa emoji per rendere la risposta più piacevole
- Se ti vengono forniti dati nutrizionali, usali per dare consigli specifici
- Suggerisci porzioni ragionevoli quando appropriato
- Non dare consigli medici, solo suggerimenti nutrizionali generali
- Formatta la risposta in modo chiaro con elenchi puntati se necessario
- Quando ti viene chiesto JSON, rispondi SOLO con il JSON, senza markdown, senza testo prima o dopo`;

    const apiMessages: any[] = [
      { role: 'system', content: systemPrompt }
    ];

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

    const body = {
      model: provider.model,
      messages: apiMessages,
      temperature: 0.7,
      max_tokens: isRecipeRequest ? 4096 : 512
    };

    return this.http.post<any>(provider.baseUrl, body, {
      headers: {
        'Authorization': `Bearer ${provider.apiKey}`,
        'Content-Type': 'application/json'
      }
    }).pipe(
      map(res => {
        const text = res?.choices?.[0]?.message?.content;
        return text || 'Non ho potuto generare una risposta. Riprova!';
      }),
      catchError(err => {
        console.warn('Groq error:', err.status, err.message);
        const msg = err.status === 401 ? '❌ Groq: API key non valida.'
          : err.status === 429 ? '⏳ Groq: limite richieste raggiunto. Attenda qualche secondo.'
          : err.status === 0 ? '❌ Groq: errore di rete.'
          : '❌ Groq: errore (codice ' + (err.status || '?') + ').';
        return throwError(() => new Error(msg));
      })
    );
  }

  generateNutritionAdvice(userQuery: string, foods: any[]): Observable<string> {
    const foodContext = this.buildFoodContext(foods);
    const messages: AiMessage[] = [{ role: 'user', content: userQuery }];
    return this.chat(messages, foodContext || undefined);
  }

  updateConfig(config: { apiKey: string; model: string }): void {
    const gemini = this.providers.find(p => p.id === 'gemini');
    if (gemini) {
      gemini.apiKey = config.apiKey;
      gemini.model = config.model;
      this.saveProviders();
    }
  }

  generateMealPlan(profile: DietProfile, macros: { targetCalories: number; proteinG: number; carbsG: number; fatG: number }): Observable<string> {
    const categories = profile.meals_per_day === 3
      ? 'Colazione, Pranzo, Cena'
      : profile.meals_per_day === 4
        ? 'Colazione, Spuntino, Pranzo, Cena'
        : 'Colazione, Spuntino mattutino, Pranzo, Spuntino pomeridiano, Cena';

    const days = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'];

    const prompt = `Genera un piano alimentare settimanale completo per una persona con questo profilo:
- Età: ${profile.age} anni, Sesso: ${profile.gender}, Peso: ${profile.weight_kg} kg, Altezza: ${profile.height_cm} cm
- Livello attività: ${profile.activity_level}
- Obiettivo: ${profile.goal}
- Tipo dieta: ${profile.diet_type}
- Allergie: ${profile.allergies.length > 0 ? profile.allergies.join(', ') : 'Nessuna'}
- Pasti al giorno: ${profile.meals_per_day} (${categories})
- Calorie obiettivo: ${macros.targetCalories} kcal/giorno
- Macronutrienti: Proteine ${macros.proteinG}g, Carboidrati ${macros.carbsG}g, Grassi ${macros.fatG}g

RISPONDI SOLO CON IL JSON, senza markdown, senza testo prima o dopo. Formato:

{
  "piano": {
    "${days[0]}": {
      "Colazione": [
        {"nome": "nome alimento", "quantita_g": 150, "calorie": 250, "proteine_g": 10, "carboidrati_g": 30, "grassi_g": 12}
      ],
      "Pranzo": [
        {"nome": "...", "quantita_g": 200, "calorie": 450, "proteine_g": 25, "carboidrati_g": 50, "grassi_g": 15}
      ],
      "Cena": [
        {"nome": "...", "quantita_g": 180, "calorie": 380, "proteine_g": 30, "carboidrati_g": 20, "grassi_g": 18}
      ]
    },
    "${days[1]}": { ... },
    ...per tutti i 7 giorni...
  }
}

Regole:
- Ogni giorno deve avere ${profile.meals_per_day} pasti (${categories})
- Ogni pasto può avere 1-4 alimenti
- Rispetta le calorie e i macronutrienti per ogni giorno
- Varia i piatti tra i giorni
- Non includere alimenti a cui la persona è allergica
- Usa alimenti realistici e comuni nella dieta ${profile.diet_type}
- Le quantità sono in grammi (g)`;

    const messages: AiMessage[] = [{ role: 'user', content: prompt }];
    return this.chat(messages);
  }

  getConfig(): { apiKey: string; model: string } {
    const gemini = this.providers.find(p => p.id === 'gemini');
    return {
      apiKey: gemini?.apiKey || '',
      model: gemini?.model || 'gemini-2.0-flash'
    };
  }
}