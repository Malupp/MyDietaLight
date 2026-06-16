import { Component, OnInit, OnDestroy, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet, Router } from '@angular/router';
import { SidebarComponent } from './components/sidebar/sidebar.component';
import { TopBarComponent } from './components/top-bar/top-bar.component';
import { AiChatbotComponent } from './components/ai-chatbot/ai-chatbot.component';
import { MealPlanService } from './services/meal-plan.service';
import { AuthService } from './services/auth.service';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    RouterOutlet,
    SidebarComponent,
    TopBarComponent,
    AiChatbotComponent
  ],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss']
})
export class AppComponent implements OnInit, OnDestroy {
  title = 'MyDietaLight';
  isLoggedIn = false;
  authReady = false;
  isMobileMenuOpen = false;
  private authSub!: Subscription;

  constructor(
    private mealPlanService: MealPlanService,
    private authService: AuthService,
    private router: Router
  ) {}

  ngOnInit(): void {
    const isDark = localStorage.getItem('dietalight_dark') === 'true';
    document.body.classList.toggle('dark-mode', isDark);

    this.authSub = this.authService.authReady$.subscribe(ready => {
      this.authReady = ready;
    });

    this.authSub.add(
      this.authService.isLoggedIn$.subscribe(isLoggedIn => {
        const wasLoggedIn = this.isLoggedIn;
        this.isLoggedIn = isLoggedIn;
        if (wasLoggedIn && !isLoggedIn) {
          this.router.navigate(['/login']);
        }
      })
    );
  }

  ngOnDestroy(): void {
    this.authSub.unsubscribe();
  }

  onResetPlan(): void {
    if (confirm('Sei sicuro di voler resettare il piano settimanale?')) {
      this.mealPlanService.resetPlan();
    }
  }

  onDarkModeToggle(isDark: boolean): void {
    document.body.classList.toggle('dark-mode', isDark);
  }

  toggleMobileMenu(): void {
    this.isMobileMenuOpen = !this.isMobileMenuOpen;
  }

  closeMobileMenu(): void {
    this.isMobileMenuOpen = false;
  }

  @HostListener('window:resize')
  onResize(): void {
    if (window.innerWidth > 768) {
      this.isMobileMenuOpen = false;
    }
  }
}