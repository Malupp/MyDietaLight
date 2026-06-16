import { ApplicationConfig } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, Routes } from '@angular/router';
import { provideFirebaseApp, initializeApp } from '@angular/fire/app';
import { provideAuth, getAuth } from '@angular/fire/auth';
import { provideFirestore, getFirestore } from '@angular/fire/firestore';
import { authGuard } from './guards/auth.guard';
import { publicGuard } from './guards/auth.guard';
import { environment } from '../environments/environment';
import { DashboardComponent } from './components/dashboard/dashboard.component';
import { MyMealsComponent } from './components/my-meals/my-meals.component';
import { LoginPageComponent } from './pages/auth/login-page.component';
import { RegisterPageComponent } from './pages/auth/register-page.component';
import { SettingsPageComponent } from './pages/settings/settings-page.component';

import { ProgressPageComponent } from './pages/progress/progress-page.component';
import { RecipesPageComponent } from './pages/recipes/recipes-page.component';
import { DietProfilePageComponent } from './pages/diet-profile/diet-profile-page.component';

const routes: Routes = [
  { path: '', component: DashboardComponent, canActivate: [authGuard] },
  { path: 'meals', component: MyMealsComponent, canActivate: [authGuard] },
  { path: 'progress', component: ProgressPageComponent, canActivate: [authGuard] },
  { path: 'recipes', component: RecipesPageComponent, canActivate: [authGuard] },
  { path: 'diet-profile', component: DietProfilePageComponent, canActivate: [authGuard] },
  { path: 'settings', component: SettingsPageComponent, canActivate: [authGuard] },
  { path: 'login', component: LoginPageComponent, canActivate: [publicGuard] },
  { path: 'register', component: RegisterPageComponent, canActivate: [publicGuard] },
  { path: '**', redirectTo: '' }
];

export const appConfig: ApplicationConfig = {
  providers: [
    provideFirebaseApp(() => initializeApp(environment.firebase)),
    provideAuth(() => getAuth()),
    provideFirestore(() => getFirestore()),
    provideHttpClient(),
    provideRouter(routes)
  ]
};