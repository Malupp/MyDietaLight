import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { Recipe, RecipeIngredient, MealTemplate, Day, Meal, FoodItem } from '../../models/meal-plan.model';
import { RecipeService } from '../../services/recipe.service';
import { MealPlanService } from '../../services/meal-plan.service';
import { AiService } from '../../services/ai.service';
import { FoodSearchService } from '../../services/food-search.service';
import { NutritionService } from '../../services/nutrition.service';

type Tab = 'mie_ricette' | 'ai' | 'template';

const AI_COOLDOWN_MS = 15000;

@Component({
  selector: 'app-recipes-page',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './recipes-page.component.html',
  styleUrls: ['./recipes-page.component.scss']
})
export class RecipesPageComponent implements OnInit, OnDestroy {
  activeTab: Tab = 'mie_ricette';
  tabs: { key: Tab; label: string; icon: string }[] = [
    { key: 'mie_ricette', label: 'Le Mie Ricette', icon: '📖' },
    { key: 'ai', label: 'Genera con AI', icon: '🤖' },
    { key: 'template', label: 'Template Pasti', icon: '📋' }
  ];

  recipes: Recipe[] = [];
  templates: MealTemplate[] = [];
  days: Day[] = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'];
  categories = ['Colazione', 'Pranzo', 'Cena', 'Spuntino'];

  showRecipeForm = false;
  editingRecipe: Recipe | null = null;
  showApplyModal = false;
  selectedRecipeForApply: Recipe | null = null;
  selectedDayForApply: Day = 'Lunedì';
  selectedCategoryForApply: string = 'Colazione';
  selectedTemplateForApply: MealTemplate | null = null;

  recipeForm = this.emptyRecipeForm();
  instructionText = '';
  foodSearchQuery = '';
  searchResults: FoodItem[] = [];
  searchingFood = false;

  aiQuery = '';
  aiCategory: 'Colazione' | 'Pranzo' | 'Cena' | 'Spuntino' = 'Pranzo';
  aiTargetCalories: number | null = null;
  aiTargetProteins: number | null = null;
  aiMinIngredientG: number | null = null;
  aiMaxIngredientG: number | null = null;
  aiLoading = false;
  aiResult: string = '';
  aiGeneratedRecipes: Recipe[] = [];
  aiSelectedIndex = 0;
  aiRawResponse: string | null = null;
  aiCooldown = false;
  aiCooldownSeconds = 0;
  showAdvancedAi = false;
  private aiLastCallTime = 0;
  private aiCooldownTimer: any = null;

  templateName = '';
  templateCategory: 'Colazione' | 'Pranzo' | 'Cena' | 'Spuntino' = 'Pranzo';
  showTemplateSave = false;

  private sub = new Subscription();

  constructor(
    private recipeService: RecipeService,
    private mealPlanService: MealPlanService,
    private aiService: AiService,
    private foodSearchService: FoodSearchService,
    private nutritionService: NutritionService
  ) {}

  ngOnInit(): void {
    this.sub.add(this.recipeService.getRecipes().subscribe(r => this.recipes = r));
    this.sub.add(this.recipeService.getTemplates().subscribe(t => this.templates = t));
  }

  ngOnDestroy(): void {
    this.sub.unsubscribe();
    if (this.aiCooldownTimer) {
      clearInterval(this.aiCooldownTimer);
    }
  }

  emptyRecipeForm(): Omit<Recipe, 'id' | 'createdAt'> {
    return {
      name: '',
      description: '',
      category: 'Pranzo',
      ingredients: [],
      instructions: [],
      isAI: false,
      isPublic: false,
      userId: ''
    };
  }

  setTab(tab: Tab): void {
    this.activeTab = tab;
  }

  searchFood(): void {
    if (this.foodSearchQuery.trim().length < 2) {
      this.searchResults = [];
      return;
    }
    this.searchingFood = true;
    this.foodSearchService.search(this.foodSearchQuery);
    this.sub.add(
      this.foodSearchService.results$.subscribe(results => {
        this.searchResults = results;
        this.searchingFood = false;
      })
    );
    this.sub.add(
      this.foodSearchService.loading$.subscribe(loading => {
        this.searchingFood = loading;
      })
    );
  }

  addIngredient(food: FoodItem): void {
    const ingredient: RecipeIngredient = {
      foodItem: food,
      quantity: 100
    };
    this.recipeForm.ingredients = [...this.recipeForm.ingredients, ingredient];
    this.searchResults = [];
    this.foodSearchQuery = '';
  }

  removeIngredient(index: number): void {
    this.recipeForm.ingredients = this.recipeForm.ingredients.filter((_, i) => i !== index);
  }

  updateIngredientQuantity(index: number, quantity: number): void {
    const ingredients = [...this.recipeForm.ingredients];
    ingredients[index] = { ...ingredients[index], quantity };
    this.recipeForm.ingredients = ingredients;
  }

  addInstruction(): void {
    if (this.instructionText.trim()) {
      this.recipeForm.instructions = [...this.recipeForm.instructions, this.instructionText.trim()];
      this.instructionText = '';
    }
  }

  removeInstruction(index: number): void {
    this.recipeForm.instructions = this.recipeForm.instructions.filter((_, i) => i !== index);
  }

  saveRecipe(): void {
    if (!this.recipeForm.name.trim() || this.recipeForm.ingredients.length === 0) return;

    if (this.editingRecipe) {
      this.recipeService.updateRecipe(this.editingRecipe.id, {
        name: this.recipeForm.name,
        description: this.recipeForm.description,
        category: this.recipeForm.category,
        ingredients: this.recipeForm.ingredients,
        instructions: this.recipeForm.instructions
      });
      this.editingRecipe = null;
    } else {
      this.recipeService.addRecipe(this.recipeForm);
    }
    this.showRecipeForm = false;
    this.recipeForm = this.emptyRecipeForm();
  }

  editRecipe(recipe: Recipe): void {
    this.editingRecipe = recipe;
    this.recipeForm = {
      name: recipe.name,
      description: recipe.description,
      category: recipe.category,
      ingredients: [...recipe.ingredients],
      instructions: [...recipe.instructions],
      isAI: recipe.isAI,
      isPublic: recipe.isPublic,
      userId: recipe.userId
    };
    this.showRecipeForm = true;
  }

  deleteRecipe(id: string): void {
    if (confirm('Eliminare questa ricetta?')) {
      this.recipeService.deleteRecipe(id);
    }
  }

  openApplyModal(recipe: Recipe): void {
    this.selectedRecipeForApply = recipe;
    this.selectedDayForApply = 'Lunedì';
    this.selectedCategoryForApply = recipe.category;
    this.showApplyModal = true;
  }

  openApplyTemplateModal(template: MealTemplate): void {
    this.selectedTemplateForApply = template;
    this.selectedDayForApply = 'Lunedì';
    this.showApplyModal = true;
  }

  applyToPlan(): void {
    if (this.selectedRecipeForApply) {
      const meals = this.recipeService.recipeToMeals(
        this.selectedRecipeForApply,
        this.selectedDayForApply,
        this.selectedCategoryForApply
      );
      for (const meal of meals) {
        this.mealPlanService.addMeal(this.selectedDayForApply, meal);
      }
    } else if (this.selectedTemplateForApply) {
      for (const meal of this.selectedTemplateForApply.meals) {
        this.mealPlanService.addMeal(this.selectedDayForApply, meal);
      }
    }
    this.closeApplyModal();
  }

  closeApplyModal(): void {
    this.showApplyModal = false;
    this.selectedRecipeForApply = null;
    this.selectedTemplateForApply = null;
  }

  cancelRecipeForm(): void {
    this.showRecipeForm = false;
    this.editingRecipe = null;
    this.recipeForm = this.emptyRecipeForm();
    this.searchResults = [];
    this.foodSearchQuery = '';
  }

  get selectedAiRecipe(): Recipe | null {
    if (this.aiGeneratedRecipes.length === 0) return null;
    return this.aiGeneratedRecipes[this.aiSelectedIndex] || null;
  }

  generateAIRecipe(): void {
    if (!this.aiQuery.trim()) return;
    if (!this.aiService.isConfigured()) {
      this.aiResult = '⚠️ Nessun provider AI configurato. Vai su Impostazioni per inserire una API key (Gemini o Groq).';
      return;
    }

    const now = Date.now();
    const remaining = AI_COOLDOWN_MS - (now - this.aiLastCallTime);
    if (remaining > 0) {
      const sec = Math.ceil(remaining / 1000);
      this.aiResult = `⏳ Attendi ${sec} secondi prima di generare un'altra ricetta. Le API hanno limiti di richieste.`;
      return;
    }

    this.aiLoading = true;
    this.aiResult = '';
    this.aiGeneratedRecipes = [];
    this.aiSelectedIndex = 0;
    aiRawResponse: null;
    this.aiRawResponse = null;
    this.aiLastCallTime = now;

    const categoryDescriptions: Record<string, string> = {
      'Colazione': 'colazione (pasto mattutino leggero e nutriente)',
      'Pranzo': 'pranzo (pasto principale di mezzogiorno equilibrato)',
      'Cena': 'cena (pasto serale più leggero ma soddisfacente)',
      'Spuntino': 'spuntino (piccolo pasto leggero tra i pasti principali)'
    };

    const randomSeed = Math.random().toString(36).substring(2, 8);

    let constraintsText = '';
    if (this.aiTargetCalories) {
      constraintsText += `\n- Ogni ricetta deve avere circa ${this.aiTargetCalories} kcal totali`;
    }
    if (this.aiTargetProteins) {
      constraintsText += `\n- Ogni ricetta deve contenere almeno ${this.aiTargetProteins}g di proteine totali`;
    }
    if (this.aiMinIngredientG) {
      constraintsText += `\n- Ogni ingrediente deve avere almeno ${this.aiMinIngredientG}g di quantità`;
    }
    if (this.aiMaxIngredientG) {
      constraintsText += `\n- Nessun ingrediente deve superare ${this.aiMaxIngredientG}g di quantità`;
    }

    const prompt = `Sei un nutrizionista esperto di cucina italiana. Genera 3 ricette ORIGINALI e DIVERSE tra loro per ${categoryDescriptions[this.aiCategory] || this.aiCategory}.

Preferenze dell'utente: "${this.aiQuery}"
Variante: ${randomSeed}
${constraintsText}

IMPORTANTE - Regole grammaticali:
- Scrivi SOLO in italiano corretto, senza errori di battitura
- Ricontrolla ogni parola (es: "petto" non "pettto", "peperoni" non "peperonii")
- Usa nomi di ingredienti reali e corretti in italiano

RISPONDI SOLO CON IL JSON QUI SOTTO. Non aggiungere testo prima, non aggiungere testo dopo, non usare markdown, non usare \`\`\`json:

[
  {
    "name": "Nome creativo della ricetta 1",
    "description": "Descrizione breve e appetitosa",
    "instructions": ["Passo 1", "Passo 2", "Passo 3"],
    "ingredients": [
      {"name": "Nome ingrediente", "quantity_g": 150, "calories_per_100g": 120, "carbs_per_100g": 15, "proteins_per_100g": 10, "fat_per_100g": 5}
    ],
    "total_calories": 450,
    "total_proteins": 30,
    "total_carbs": 40,
    "total_fat": 15
  },
  {
    "name": "Nome creativo della ricetta 2",
    "description": "Descrizione",
    "instructions": ["Passo 1", "Passo 2"],
    "ingredients": [
      {"name": "Nome ingrediente", "quantity_g": 100, "calories_per_100g": 80, "carbs_per_100g": 10, "proteins_per_100g": 8, "fat_per_100g": 3}
    ],
    "total_calories": 350,
    "total_proteins": 25,
    "total_carbs": 35,
    "total_fat": 12
  },
  {
    "name": "Nome creativo della ricetta 3",
    "description": "Descrizione",
    "instructions": ["Passo 1", "Passo 2"],
    "ingredients": [
      {"name": "Nome ingrediente", "quantity_g": 120, "calories_per_100g": 90, "carbs_per_100g": 12, "proteins_per_100g": 7, "fat_per_100g": 4}
    ],
    "total_calories": 400,
    "total_proteins": 28,
    "total_carbs": 38,
    "total_fat": 14
  }
]

Requisiti:
- 3 ricette ORIGINALI e DIVERSE tra loro (cibi e stili diversi)
- Valori nutrizionali REALISTICI e coerenti con gli ingredienti
- Ingredienti VERI e cercabili (nomi italiani corretti, senza errori di battitura)
- Quantità ragionevoli per una singola porzione italiana
- Istruzioni chiare e ordinate
- SOLO il JSON array, niente altro testo`;

    this.aiService.chat([{ role: 'user', content: prompt }]).subscribe({
      next: (response) => {
        const recipes = this.parseAIRecipesResponse(response);
        if (recipes.length > 0) {
          this.aiGeneratedRecipes = recipes;
          this.aiSelectedIndex = 0;
          this.aiResult = '';
        } else {
          this.aiResult = '';
          this.aiRawResponse = response;
        }
        this.aiLoading = false;
        this.startAiCooldown();
      },
      error: (err: any) => {
        const errMsg = err?.message || err?.toString() || '';
        if (errMsg.includes('429') || errMsg.includes('limite') || errMsg.includes('rate')) {
          this.aiResult = '⏳ Troppe richieste. Attendi almeno 15 secondi prima di riprovare. Le API hanno limiti di utilizzo.';
        } else if (errMsg.includes('API key') || errMsg.includes('non valida')) {
          this.aiResult = '❌ API key non valida. Controlla nelle Impostazioni.';
        } else if (errMsg.includes('rete') || errMsg.includes('CORS')) {
          this.aiResult = '❌ Errore di rete. Controlla la connessione e riprova.';
        } else {
          this.aiResult = '❌ Errore nella generazione. Riprova tra qualche secondo.';
        }
        this.aiLoading = false;
        this.startAiCooldown();
      }
    });
  }

  private parseAIRecipesResponse(response: string): Recipe[] {
    let jsonStr = '';

    // 1) Try extracting from markdown code blocks: ```json ... ``` or ``` ... ```
    const codeBlockMatch = response.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (codeBlockMatch) {
      jsonStr = codeBlockMatch[1].trim();
    }

    // 2) Try to find a JSON array [ ... ]
    if (!jsonStr) {
      const firstBracket = response.indexOf('[');
      const lastBracket = response.lastIndexOf(']');
      if (firstBracket !== -1 && lastBracket > firstBracket) {
        jsonStr = response.substring(firstBracket, lastBracket + 1);
      }
    }

    // 3) Try a single JSON object { ... }
    if (!jsonStr) {
      const firstBrace = response.indexOf('{');
      const lastBrace = response.lastIndexOf('}');
      if (firstBrace !== -1 && lastBrace > firstBrace) {
        jsonStr = '[' + response.substring(firstBrace, lastBrace + 1) + ']';
      }
    }

    if (!jsonStr) {
      return [];
    }

    // Clean up common AI JSON issues
    jsonStr = jsonStr
      .replace(/,\s*([}\]])/g, '$1') // trailing commas before } or ]
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '') // remove control chars except \n \r \t
      .trim();

    // If string doesn't start with [ or {, find the first one
    if (!jsonStr.startsWith('[') && !jsonStr.startsWith('{')) {
      const idx1 = jsonStr.indexOf('[');
      const idx2 = jsonStr.indexOf('{');
      const idx = idx1 === -1 ? idx2 : (idx2 === -1 ? idx1 : Math.min(idx1, idx2));
      if (idx !== -1) {
        jsonStr = jsonStr.substring(idx);
      } else {
        return [];
      }
    }

    try {
      const parsed = JSON.parse(jsonStr);
      const items = Array.isArray(parsed) ? parsed : [parsed];
      return this.parseRecipeItems(items);
    } catch (e) {
      // Last resort: try to extract individual recipe objects by regex
      const recipeMatches = [...response.matchAll(/"name"\s*:\s*"/g)];
      if (recipeMatches.length > 0) {
        const partialRecipes: Recipe[] = [];
        for (const match of recipeMatches) {
          const start = response.lastIndexOf('{', match.index);
          if (start === -1) continue;
          const end = response.indexOf('}', response.indexOf('"ingredients"', start));
          if (end === -1) continue;
          const segment = response.substring(start, end + 1);
          try {
            let cleanSegment = segment.replace(/,\s*([}\]])/g, '$1').trim();
            if (cleanSegment.endsWith(',')) cleanSegment = cleanSegment.slice(0, -1);
            const obj = JSON.parse(cleanSegment);
            const recipe = this.parseSingleRecipeItem(obj);
            if (recipe && recipe.ingredients.length > 0) {
              partialRecipes.push(recipe);
            }
          } catch { continue; }
        }
        return partialRecipes;
      }
      return [];
    }
  }

  private parseRecipeItems(items: any[]): Recipe[] {
    return items.map((item: any) => this.parseSingleRecipeItem(item))
      .filter((r: Recipe | null): r is Recipe => r !== null && r.ingredients.length > 0);
  }

  private parseSingleRecipeItem(item: any): Recipe | null {
    if (!item || typeof item !== 'object') return null;
    try {
      const rawIngredients = Array.isArray(item.ingredients) ? item.ingredients : [];
      const ingredients: RecipeIngredient[] = rawIngredients.map((ing: any) => ({
        foodItem: {
          id: Math.random().toString(36).substring(2, 9),
          name: String(ing.name || ing.nome || 'Ingrediente'),
          energy_kcal: Number(ing.calories_per_100g || ing.kcal_per_100g || ing.calories || ing.kcal || 0),
          carbohydrates_g: Number(ing.carbs_per_100g || ing.carbohydrates_per_100g || ing.carbs || ing.carboidrati || 0),
          proteins_g: Number(ing.proteins_per_100g || ing.protein_per_100g || ing.proteins || ing.proteine || 0),
          fat_g: Number(ing.fat_per_100g || ing.fats_per_100g || ing.fat || ing.grassi || 0)
        },
        quantity: Number(ing.quantity_g || ing.quantity || ing.grams || ing.quantita || ing.grammi || 100)
      }));

      return {
        id: '',
        name: String(item.name || item.nome || 'Ricetta AI'),
        description: String(item.description || item.descrizione || ''),
        category: this.aiCategory,
        ingredients,
        instructions: Array.isArray(item.instructions || item.istruzioni)
          ? (item.instructions || item.istruzioni).map((s: any) => String(s))
          : [],
        isAI: true,
        isPublic: false,
        userId: '',
        createdAt: new Date().toISOString()
      } as Recipe;
    } catch {
      return null;
    }
  }

  selectAiRecipe(index: number): void {
    this.aiSelectedIndex = index;
  }

  private startAiCooldown(): void {
    this.aiCooldown = true;
    this.aiCooldownSeconds = Math.ceil(AI_COOLDOWN_MS / 1000);
    if (this.aiCooldownTimer) clearInterval(this.aiCooldownTimer);
    this.aiCooldownTimer = setInterval(() => {
      this.aiCooldownSeconds--;
      if (this.aiCooldownSeconds <= 0) {
        this.aiCooldown = false;
        clearInterval(this.aiCooldownTimer);
        this.aiCooldownTimer = null;
      }
    }, 1000);
  }

  saveAIRecipe(recipe?: Recipe): void {
    const r = recipe || this.selectedAiRecipe;
    if (!r) return;
    this.recipeService.addRecipe({
      name: r.name,
      description: r.description,
      category: r.category,
      ingredients: r.ingredients,
      instructions: r.instructions,
      isAI: true,
      isPublic: false,
      userId: ''
    });
  }

  saveAsTemplate(): void {
    if (!this.templateName.trim()) return;
    const meals: Meal[] = [];
    for (const recipe of this.recipes) {
      for (const ing of recipe.ingredients) {
        meals.push({
          id: Math.random().toString(36).substring(2, 9) + Date.now().toString(36),
          category: recipe.category,
          foodItem: ing.foodItem,
          quantity: ing.quantity,
          unit: 'g'
        });
      }
    }
    this.recipeService.addTemplate({
      name: this.templateName,
      category: this.templateCategory,
      meals,
      userId: '',
      isPublic: false
    });
    this.templateName = '';
    this.showTemplateSave = false;
  }

  deleteTemplate(id: string): void {
    if (confirm('Eliminare questo template?')) {
      this.recipeService.deleteTemplate(id);
    }
  }

  getRecipeCalories(recipe: Recipe): number {
    return recipe.ingredients.reduce((sum, ing) =>
      sum + Math.round(ing.foodItem.energy_kcal * ing.quantity / 100), 0
    );
  }

  getRecipeProteins(recipe: Recipe): number {
    return Math.round(recipe.ingredients.reduce((sum, ing) =>
      sum + ing.foodItem.proteins_g * ing.quantity / 100, 0
    ) * 10) / 10;
  }

  getRecipeCarbs(recipe: Recipe): number {
    return Math.round(recipe.ingredients.reduce((sum, ing) =>
      sum + ing.foodItem.carbohydrates_g * ing.quantity / 100, 0
    ) * 10) / 10;
  }

  getRecipeFat(recipe: Recipe): number {
    return Math.round(recipe.ingredients.reduce((sum, ing) =>
      sum + ing.foodItem.fat_g * ing.quantity / 100, 0
    ) * 10) / 10;
  }

  getTemplateCalories(template: MealTemplate): number {
    return template.meals.reduce((sum, m) =>
      sum + Math.round(m.foodItem.energy_kcal * m.quantity / 100), 0
    );
  }

  getIngredientCalories(ing: RecipeIngredient): number {
    return Math.round(ing.foodItem.energy_kcal * ing.quantity / 100);
  }
}