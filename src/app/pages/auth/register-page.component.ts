import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-register-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './register-page.component.html',
  styleUrls: ['./register-page.component.scss']
})
export class RegisterPageComponent {
  displayName = '';
  email = '';
  password = '';
  confirmPassword = '';
  error = '';
  loading = false;

  constructor(
    private authService: AuthService,
    private router: Router
  ) {}

  async onSubmit(): Promise<void> {
    if (!this.displayName || !this.email || !this.password) {
      this.error = 'Compila tutti i campi.';
      return;
    }

    if (this.password.length < 6) {
      this.error = 'La password deve avere almeno 6 caratteri.';
      return;
    }

    if (this.password !== this.confirmPassword) {
      this.error = 'Le password non coincidono.';
      return;
    }

    this.loading = true;
    this.error = '';

    try {
      await this.authService.register(this.email, this.password, this.displayName);
      this.router.navigate(['']);
    } catch (err: any) {
      this.loading = false;
      switch (err.code) {
        case 'auth/email-already-in-use':
          this.error = 'Questa email è già registrata.';
          break;
        case 'auth/invalid-email':
          this.error = 'Email non valida.';
          break;
        case 'auth/weak-password':
          this.error = 'La password è troppo debole. Usa almeno 6 caratteri.';
          break;
        default:
          this.error = 'Errore nella registrazione. Riprova.';
      }
    }
  }
}