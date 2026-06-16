import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { ProgressEntry, ProgressGoal } from '../../models/meal-plan.model';
import { ProgressService } from '../../services/progress.service';

interface NutritionTip {
  title: string;
  icon: string;
  content: string;
  expanded: boolean;
}

@Component({
  selector: 'app-progress-page',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './progress-page.component.html',
  styleUrls: ['./progress-page.component.scss']
})
export class ProgressPageComponent implements OnInit, OnDestroy {
  entries: ProgressEntry[] = [];
  goal: ProgressGoal | null = null;

  newEntry: Omit<ProgressEntry, 'id'> = this.emptyEntry();

  goalForm: ProgressGoal = {
    target_weight_kg: 0,
    target_body_fat_pct: undefined,
    target_date: ''
  };

  showEntryForm = false;
  showGoalForm = false;
  showAdvancedFields = false;
  editingEntryId: string | null = null;

  weightChart: { date: string; weight: number }[] = [];

  tips: NutritionTip[] = [
    {
      title: 'Come Dimagrire in Modo Sano',
      icon: '🏋️',
      expanded: false,
      content: `Per dimagrire in modo sostenibile, crea un **deficit calorico moderato** di 300-500 kcal sotto il tuo fabbisogno giornaliero. Non scendere mai sotto le 1200 kcal (donne) o 1500 kcal (uomini).\n\n**Regole d'oro:**\n• Mangia proteine ad ogni pasto (0.8-1g per kg di peso corporeo)\n• Aumenta gradualmente l\'attività fisica\n• Bevi almeno 2L di acqua al giorno\n• Dormi 7-8 ore per notte\n• Pesati sempre alla stessa ora, preferibilmente al mattino\n\n**Non fare:** digiuno estremo, diete fad, eliminare interi gruppi alimentari. La perdita di peso sana è 0.5-1 kg a settimana.`
    },
    {
      title: 'Proteine: Quante e Perché',
      icon: '🥩',
      expanded: false,
      content: `Le proteine sono essenziali per **mantenere la massa muscolare** durante il deficit calorico e aumentare il senso di sazietà.\n\n**Fabbisogno giornaliero:**\n• Persona sedentaria: 0.8g per kg di peso\n• Attività moderata: 1.2-1.6g per kg\n• Allenamento di forza: 1.6-2.2g per kg\n• Deficit calorico: almeno 1.6g per kg (per preservare muscolo)\n\n**Fonti proteiche consigliate:**\n• Pollo, tacchino, pesce (20-25g per 100g)\n• Uova (6g per uovo)\n• Legumi (7-9g per 100g cotti)\n• Yogurt greco (10g per 100g)\n• Tofu (12g per 100g)\n\n**Distribuzione:** spalma le proteine in 3-4 pasti (25-40g ciascuno) per ottimizzare la sintesi muscolare.`
    },
    {
      title: 'Creatina: Guida Completa',
      icon: '⚡',
      expanded: false,
      content: `La creatina è l\'integratore più studiato e sicuro al mondo. Aumenta forza, potenza e volume muscolare.\n\n**Cos'è:** un composto naturale prodotto da fegato, reni e pancreca. Si trova anche in carne e pesce.\n\n**Dosaggio:**\n• Carico: 20g/giorno per 5-7 giorni (4 dosi da 5g) — opzionale\n• Mantenimento: 3-5g/giorno (approccio raccomandato)\n• Non serve caricare, basta prendere 3-5g al giorno costantemente\n\n**Quando prenderla:** in qualsiasi momento, ma dopo l\'allenamento con carboidrati potrebbe avere leggermente migliore assorbimento.\n\n**Effetti collaterali:** praticamente nessuno a dosi normali. Possibile ritenzione idrica iniziale (1-2kg, tutta acqua intramuscolare = muscoli più pieni).\n\n**Chi dovrebbe prenderla:** chiunque faccia allenamento di forza, sport di potenza, o voglia preservare muscolo in deficit.`
    },
    {
      title: 'Aminoacidi Essenziali (EAA) e BCAA',
      icon: '🔮',
      expanded: false,
      content: `Il corpo umano ha bisogno di 20 aminoacidi per costruire proteine. Di questi, **9 sono essenziali** (EAA): il corpo non può produrli, devi assumerli con l\'alimentazione.\n\n**I 9 aminoacidi essenziali:**\n• Istidina, Isoleucina, Leucina, Lisina, Metionina, Fenilalanina, Treonina, Triptofano, Valina\n\n**BCAA** (Leucina, Isoleucina, Valina): sono i 3 aminoacidi ramificati più importanti per la sintesi muscolare. La **leucina** è il trigger principale.\n\n**Servono integratori?**\n• Se mangi abbastanza proteine complete (carne, pesce, uova, latticini), probabilmente no\n• Se sei vegano o in forte deficit calorico, possono aiutare\n• Costo/beneficio: le proteine del siero di latte (whey) sono più economiche e altrettanto efficace\n\n**Fonti alimentari di EAA:** carne, pesce, uova, latticini, quinoa, soia, гречка (grano saraceno).`
    },
    {
      title: 'Macronutrienti e Calorie',
      icon: '📊',
      expanded: false,
      content: `**Calorie = energia.** Il bilancio calorico determina se perdi, guadagni o mantieni peso.\n\n• 1g proteine = 4 kcal\n• 1g carboidrati = 4 kcal\n• 1g grassi = 9 kcal\n• 1g alcol = 7 kcal\n\n**Per perdere peso:** deficit calorico di 300-500 kcal sotto il mantimento\n**Per muscolo:** piccolo surplus (200-300 kcal) + allenamento di forza\n**Per ricomposizione:** mantieni calorie, aumenta proteine, allenati\n\n**Come calcolare il mantimento (TDEE):**\n1. Calcola il BMR con la formula Mifflin-St Jeor\n2. Moltiplica per il fattore attività (1.2 sedentario, 1.55 moderato, 1.725 attivo)\n3. Il risultato è il tuo TDEE\n\n**Distribuzione macro consigliata:**\n• Proteine: 25-30% delle calorie\n• Grassi: 25-35% delle calorie\n• Carboidrati: il resto (40-45%)`
    },
    {
      title: 'Idratazione e Perdita di Peso',
      icon: '💧',
      expanded: false,
      content: `L\'acqua è fondamentale per il metabolismo, la digestione e l\'eliminazione delle scorie.\n\n**Quanta acqua bere:**\n• Base: 30-35ml per kg di peso corporeo\n• Con attività fisica: +500-1000ml per ora di esercizio\n• In clima caldo: +20-30%\n\n**Acqua e perdita di peso:**\n• Bere 500ml prima dei pasti riduce l\'apporto calorico del 13%\n• L\'acqua aumenta il metabolismo del 24-30% per 30-60 minuti\n• Spesso la sete viene confusa con la fame\n• La ritenzione idrica può mascherare la perdita di grasso\n\n**Variazioni di peso normali:**\n• ±1-2 kg al giorno per idratazione, sale, carboidrati\n• Pesati sempre nello stesso momento (meglio al mattino a digiuno)\n• Valuta la tendenza settimanale, non il singolo giorno`
    },
    {
      title: 'Allenamento e Composizione Corporea',
      icon: '💪',
      expanded: false,
      content: `Per cambiare composizione corporea, l\'allenamento di forza è superiore al solo cardio.\n\n**Perché i pesi battono il cardio (per dimagrire):**\n• Aumentano il metabolismo basale (più muscolo = più calorie a riposo)\n• Effetto EPOC: bruci calorie anche dopo l\'allenamento\n• Preservano la massa muscolare durante il deficit\n• Migliorano postura, forza e salute delle ossa\n\n**Programma minimo efficace:**\n• 3 sedute a settimana di 45-60 minuti\n• Focus sui compound: squat, stacchi, panca, trazioni, military press\n• 3-4 serie x 6-12 ripetizioni per esercizio\n• Progressive overload: aumenta peso o ripetizioni nel tempo\n\n**Cardio:** usalo per salute cardiovascolare, non come strumento primario per dimagrire. 2-3 sedute di 20-30 minuti a settimana sono sufficienti.`
    }
  ];

  private sub = new Subscription();

  constructor(private progressService: ProgressService) {}

  ngOnInit(): void {
    this.sub.add(
      this.progressService.entries$.subscribe(entries => {
        this.entries = entries;
        this.weightChart = this.progressService.getWeightProgress();
      })
    );
    this.sub.add(
      this.progressService.goal$.subscribe(goal => {
        this.goal = goal;
        if (goal) {
          this.goalForm = { ...goal };
        }
      })
    );
  }

  ngOnDestroy(): void {
    this.sub.unsubscribe();
  }

  private emptyEntry(): Omit<ProgressEntry, 'id'> {
    return {
      date: new Date().toISOString().split('T')[0],
      weight_kg: null as any,
      body_fat_pct: undefined,
      muscle_mass_kg: undefined,
      waist_cm: undefined,
      chest_cm: undefined,
      arms_cm: undefined,
      thighs_cm: undefined,
      neck_cm: undefined,
      hydration_ml: undefined,
      calories_consumed: undefined,
      notes: ''
    };
  }

  openNewEntryForm(): void {
    this.editingEntryId = null;
    this.newEntry = {
      ...this.emptyEntry(),
      weight_kg: null as any
    };
    this.showAdvancedFields = false;
    this.showEntryForm = true;
  }

  addEntry(): void {
    if (!this.newEntry.weight_kg || this.newEntry.weight_kg <= 0) return;
    const entry = {
      ...this.newEntry,
      weight_kg: Number(this.newEntry.weight_kg),
      body_fat_pct: this.newEntry.body_fat_pct ? Number(this.newEntry.body_fat_pct) : undefined,
      muscle_mass_kg: this.newEntry.muscle_mass_kg ? Number(this.newEntry.muscle_mass_kg) : undefined,
      waist_cm: this.newEntry.waist_cm ? Number(this.newEntry.waist_cm) : undefined,
      chest_cm: this.newEntry.chest_cm ? Number(this.newEntry.chest_cm) : undefined,
      arms_cm: this.newEntry.arms_cm ? Number(this.newEntry.arms_cm) : undefined,
      thighs_cm: this.newEntry.thighs_cm ? Number(this.newEntry.thighs_cm) : undefined,
      neck_cm: this.newEntry.neck_cm ? Number(this.newEntry.neck_cm) : undefined,
      hydration_ml: this.newEntry.hydration_ml ? Number(this.newEntry.hydration_ml) : undefined,
      calories_consumed: this.newEntry.calories_consumed ? Number(this.newEntry.calories_consumed) : undefined
    };

    if (this.editingEntryId) {
      this.progressService.updateEntry(this.editingEntryId, entry);
      this.editingEntryId = null;
    } else {
      this.progressService.addEntry(entry);
    }
    this.showEntryForm = false;
    this.newEntry = this.emptyEntry();
  }

  editEntry(entry: ProgressEntry): void {
    this.editingEntryId = entry.id;
    this.newEntry = {
      date: entry.date,
      weight_kg: entry.weight_kg,
      body_fat_pct: entry.body_fat_pct,
      muscle_mass_kg: entry.muscle_mass_kg,
      waist_cm: entry.waist_cm,
      chest_cm: entry.chest_cm,
      arms_cm: entry.arms_cm,
      thighs_cm: entry.thighs_cm,
      neck_cm: entry.neck_cm,
      hydration_ml: entry.hydration_ml,
      calories_consumed: entry.calories_consumed,
      notes: entry.notes || ''
    };
    this.showAdvancedFields = !!(entry.waist_cm || entry.chest_cm || entry.arms_cm || entry.thighs_cm || entry.neck_cm || entry.hydration_ml || entry.calories_consumed);
    this.showEntryForm = true;
  }

  deleteEntry(id: string): void {
    if (confirm('Eliminare questa misurazione?')) {
      this.progressService.deleteEntry(id);
    }
  }

  cancelEdit(): void {
    this.editingEntryId = null;
    this.showEntryForm = false;
    this.newEntry = this.emptyEntry();
  }

  saveGoal(): void {
    if (this.goalForm.target_weight_kg <= 0 || !this.goalForm.target_date) return;
    this.progressService.setGoal({
      target_weight_kg: Number(this.goalForm.target_weight_kg),
      target_body_fat_pct: this.goalForm.target_body_fat_pct ? Number(this.goalForm.target_body_fat_pct) : undefined,
      target_date: this.goalForm.target_date
    });
    this.showGoalForm = false;
  }

  deleteGoal(): void {
    if (confirm('Eliminare l\'obiettivo?')) {
      this.progressService.clearGoal();
      this.goalForm = { target_weight_kg: 0, target_body_fat_pct: undefined, target_date: '' };
    }
  }

  toggleTip(index: number): void {
    this.tips[index].expanded = !this.tips[index].expanded;
  }

  getWeightChange(): number | null {
    return this.progressService.getWeightChange();
  }

  getDaysRemaining(): number | null {
    return this.progressService.getDaysRemaining();
  }

  getGoalWeightDiff(): number | null {
    return this.progressService.getGoalWeightDiff();
  }

  getLatestWeight(): number | null {
    const latest = this.progressService.getLatestEntry();
    return latest ? latest.weight_kg : null;
  }

  getMaxWeight(): number {
    if (this.entries.length === 0) return 100;
    return Math.max(...this.entries.map(e => e.weight_kg)) + 5;
  }

  getMinWeight(): number {
    if (this.entries.length === 0) return 0;
    return Math.max(0, Math.min(...this.entries.map(e => e.weight_kg)) - 5);
  }

  get chartWidth(): number {
    return Math.max(100, this.entries.length * 60);
  }

  getPointX(date: string): number {
    const idx = this.weightChart.findIndex(p => p.date === date);
    if (idx < 0 || this.weightChart.length <= 1) return 10;
    return (idx / (this.weightChart.length - 1)) * this.chartWidth;
  }

  getPointY(weight: number): number {
    const min = this.getMinWeight();
    const max = this.getMaxWeight();
    const range = max - min || 1;
    return 200 - ((weight - min) / range) * 180 - 10;
  }

  getChartPoints(): string {
    return this.weightChart.map(p =>
      `${this.getPointX(p.date)},${this.getPointY(p.weight)}`
    ).join(' ');
  }

  formatDate(dateStr: string): string {
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('it-IT', { day: '2-digit', month: 'short' });
  }
}