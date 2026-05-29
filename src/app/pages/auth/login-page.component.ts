import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './login-page.component.html',
  styleUrls: ['./login-page.component.scss']
})
export class LoginPageComponent {
  email = '';
  password = '';
  error = '';
  loading = false;

  constructor(
    private authService: AuthService,
    private router: Router
  ) {}

  async onSubmit(): Promise<void> {
    if (!this.email || !this.password) {
      this.error = 'Inserisci email e password.';
      return;
    }

    this.loading = true;
    this.error = '';

    try {
      await this.authService.login(this.email, this.password);
      this.router.navigate(['']);
    } catch (err: any) {
      this.loading = false;
      switch (err.code) {
        case 'auth/user-not-found':
          this.error = 'Nessun utente trovato con questa email.';
          break;
        case 'auth/wrong-password':
          this.error = 'Password non corretta.';
          break;
        case 'auth/invalid-email':
          this.error = 'Email non valida.';
          break;
        case 'auth/too-many-requests':
          this.error = 'Troppi tentativi. Riprova più tardi.';
          break;
        case 'auth/invalid-credential':
          this.error = 'Credenziali non valide.';
          break;
        default:
          this.error = 'Errore di accesso. Riprova.';
      }
    }
  }

  async loginWithGoogle(): Promise<void> {
    this.loading = true;
    this.error = '';

    try {
      await this.authService.loginWithGoogle();
      this.router.navigate(['']);
    } catch (err: any) {
      this.loading = false;
      if (err.code === 'auth/popup-closed-by-user') {
        this.error = '';
      } else {
        this.error = 'Errore di accesso con Google. Riprova.';
      }
    }
  }
}