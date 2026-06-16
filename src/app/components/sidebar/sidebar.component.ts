import { Component, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  templateUrl: './sidebar.component.html',
  styleUrls: ['./sidebar.component.scss']
})
export class SidebarComponent {
  @Output() newPlan = new EventEmitter<void>();
  @Output() navClick = new EventEmitter<void>();

  isLoggedIn$ = this.authService.isLoggedIn$;
  currentUser$ = this.authService.currentUser$;

  constructor(private authService: AuthService) {}

  onNewPlan(): void {
    this.newPlan.emit();
    this.navClick.emit();
  }

  onNavClick(): void {
    this.navClick.emit();
  }

  async logout(): Promise<void> {
    await this.authService.logout();
  }
}