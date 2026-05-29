import { Meal } from '../models/meal-plan.model';
import { Day } from '../models/meal-plan.model';

function uuid(): string {
  return Math.random().toString(36).substring(2, 9);
}

function makeMeal(category: string, name: string, kcalPer100: number, carbs: number, proteins: number, fat: number, quantity: number): Meal {
  return {
    id: uuid(),
    category,
    foodItem: {
      id: uuid(),
      name,
      energy_kcal: Math.round(kcalPer100 * 10) / 10,
      carbohydrates_g: Math.round(carbs * 10) / 10,
      proteins_g: Math.round(proteins * 10) / 10,
      fat_g: Math.round(fat * 10) / 10,
    },
    quantity,
  };
}

export const initialMealPlan: Record<Day, Meal[]> = {
  Lunedì: [
    makeMeal('Colazione', 'Frullato banana, latte 200ml e proteine prozis 30gr', 113.3, 11.3, 8.5, 3.8, 300),
    makeMeal('Spuntino', 'Mandorle', 583, 21.6, 21.2, 49.9, 12),
    makeMeal('Pranzo', 'Lenticchie 240gr, spinaci 150gr, olio, dado, 2 fette pane integrale', 96.8, 9.7, 7.3, 3.2, 500),
    makeMeal('Spuntino', 'Frutto', 60, 13.5, 0.8, 0.3, 200),
    makeMeal('Cena', 'Carne di pollo 200gr, patate friggitrice ad aria, maionese light', 110, 8.3, 11.0, 3.7, 400),
  ],
  Martedì: [
    makeMeal('Colazione', 'Yogurt greco 0%, fiocchi d\'avena 30gr e proteine 30gr', 103.3, 11.6, 7.8, 2.9, 300),
    makeMeal('Spuntino', 'Mandorle', 583, 21.6, 21.2, 49.9, 12),
    makeMeal('Pranzo', 'Insalata pomodoro, tonno, mais e olio', 88.6, 8.9, 7.8, 2.5, 350),
    makeMeal('Spuntino', 'Frutto', 60, 13.5, 0.8, 0.3, 200),
    makeMeal('Cena', 'Risotto 70gr porri, fesa di tacchino, parmigiano, dado, curry, olio evo', 85.7, 8.6, 6.4, 2.9, 350),
  ],
  Mercoledì: [
    makeMeal('Colazione', 'Frullato banana, latte 200ml e proteine prozis 30gr', 113.3, 11.3, 8.5, 3.8, 300),
    makeMeal('Spuntino', 'Mandorle', 583, 21.6, 21.2, 49.9, 12),
    makeMeal('Pranzo', 'Frittata 2 uova, insalata pomodori e due fette pancarrè con sottiletta', 111.1, 9.7, 9.7, 3.7, 450),
    makeMeal('Spuntino', 'Frutto', 60, 13.5, 0.8, 0.3, 200),
    makeMeal('Cena', 'Vitello con insalata, pomodori, olio e carote bollite / Vitello con patate in friggitrice ad aria', 111.3, 8.4, 12.5, 3.1, 400),
  ],
  Giovedì: [
    makeMeal('Colazione', 'Yogurt greco 0%, fiocchi d\'avena 30gr e proteine 30gr', 103.3, 11.6, 7.8, 2.9, 300),
    makeMeal('Spuntino', 'Mandorle', 583, 21.6, 21.2, 49.9, 12),
    makeMeal('Pranzo', '1 mozzarella proteica, pomodori, hamburger vegetale/pesce/pollo', 120, 10.5, 10.5, 4.0, 500),
    makeMeal('Spuntino', 'Frutto', 60, 13.5, 0.8, 0.3, 200),
    makeMeal('Cena', '70gr pasta con zucchine e gamberetti e 2 cucchiaini di olio', 107.9, 12.1, 8.1, 3.0, 380),
  ],
  Venerdì: [
    makeMeal('Colazione', 'Frullato banana, latte 200ml e proteine prozis 30gr', 113.3, 11.3, 8.5, 3.8, 300),
    makeMeal('Spuntino', 'Mandorle', 583, 21.6, 21.2, 49.9, 12),
    makeMeal('Pranzo', '70gr pasta pesto e zucchine', 120, 10.5, 10.5, 4.0, 500),
    makeMeal('Spuntino', 'Frutto', 60, 13.5, 0.8, 0.3, 200),
    makeMeal('Cena', 'Tacchino e puré di patate / Piadine con fesa etc...', 112.5, 9.8, 11.3, 3.1, 400),
  ],
  Sabato: [
    makeMeal('Colazione', 'Yogurt greco 0%, fiocchi d\'avena 30gr e proteine 30gr', 103.3, 11.6, 7.8, 2.9, 300),
    makeMeal('Spuntino', 'Mandorle', 583, 21.6, 21.2, 49.9, 12),
    makeMeal('Pranzo', 'Insalata pomodoro, tonno, mais e olio', 88.6, 8.9, 7.8, 2.5, 350),
    // Nessun frutto -> 0 kcal
    makeMeal('Cena', 'SGARRO (Pizza/kebab/panino/sushi...)', 200, 22.5, 10.0, 7.8, 500),
  ],
  Domenica: [
    makeMeal('Colazione', 'Random', 105.2, 10.5, 7.9, 3.5, 250),
    makeMeal('Spuntino', 'Mandorle', 583, 21.6, 21.2, 49.9, 12),
    makeMeal('Pranzo', '1 mozzarella di bufala, pomodori, hamburger di pesce/pollo/Poké fatto in casa', 128, 9.6, 12.8, 4.3, 500),
    makeMeal('Spuntino', 'Frutto', 60, 13.5, 0.8, 0.3, 200),
    makeMeal('Cena', 'Cena dai genitori di Giulia', 160, 16.0, 12.0, 5.3, 500),
  ],
};
