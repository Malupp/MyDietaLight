import { Injectable } from '@angular/core';
import { Auth, signInWithEmailAndPassword, createUserWithEmailAndPassword, signInWithPopup, GoogleAuthProvider, signOut, onAuthStateChanged, User, updateProfile } from '@angular/fire/auth';
import { BehaviorSubject, Observable } from 'rxjs';

export interface AppUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private currentUserSubject = new BehaviorSubject<AppUser | null>(null);
  private isAuthenticatedSubject = new BehaviorSubject<boolean>(false);
  private authReadySubject = new BehaviorSubject<boolean>(false);

  currentUser$: Observable<AppUser | null> = this.currentUserSubject.asObservable();
  isLoggedIn$: Observable<boolean> = this.isAuthenticatedSubject.asObservable();
  authReady$: Observable<boolean> = this.authReadySubject.asObservable();

  constructor(private auth: Auth) {
    onAuthStateChanged(auth, (user: User | null) => {
      if (user) {
        const appUser: AppUser = {
          uid: user.uid,
          email: user.email,
          displayName: user.displayName,
          photoURL: user.photoURL
        };
        this.currentUserSubject.next(appUser);
        this.isAuthenticatedSubject.next(true);
      } else {
        this.currentUserSubject.next(null);
        this.isAuthenticatedSubject.next(false);
      }
      this.authReadySubject.next(true);
    });
  }

  get currentUser(): AppUser | null {
    return this.currentUserSubject.value;
  }

  async login(email: string, password: string): Promise<AppUser> {
    const credential = await signInWithEmailAndPassword(this.auth, email, password);
    return this.mapUser(credential.user);
  }

  async register(email: string, password: string, displayName?: string): Promise<AppUser> {
    const credential = await createUserWithEmailAndPassword(this.auth, email, password);
    if (displayName && credential.user) {
      await updateProfile(credential.user, { displayName });
    }
    return this.mapUser(credential.user);
  }

  async loginWithGoogle(): Promise<AppUser> {
    const provider = new GoogleAuthProvider();
    const credential = await signInWithPopup(this.auth, provider);
    return this.mapUser(credential.user);
  }

  async logout(): Promise<void> {
    this.isAuthenticatedSubject.next(false);
    this.currentUserSubject.next(null);
    await signOut(this.auth);
  }

  private mapUser(user: User): AppUser {
    return {
      uid: user.uid,
      email: user.email,
      displayName: user.displayName,
      photoURL: user.photoURL
    };
  }
}