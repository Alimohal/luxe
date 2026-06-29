import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent } from '@ionic/angular/standalone';
import { Router } from '@angular/router';
import { getApps, initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, Unsubscribe } from 'firebase/auth';
import { environment } from '../../environments/environment';

@Component({
  selector: 'app-splash',
  templateUrl: './splash.page.html',
  styleUrls: ['./splash.page.scss'],
  standalone: true,
  imports: [IonContent, CommonModule, FormsModule]
})
export class SplashPage implements OnInit, OnDestroy {

  progress: number = 0;
  private interval!: ReturnType<typeof setInterval>;
  isFinished = false;

  // Whether Firebase has finished restoring the persisted session, and
  // whether that session is signed in - until both this and the loading
  // animation are done, we don't know where to navigate yet.
  private authResolved = false;
  private isLoggedIn = false;
  private authUnsubscribe: Unsubscribe | null = null;

  constructor(private router: Router) {}

  ngOnInit() {
    this.startLoading();

    const app = getApps().length ? getApps()[0] : initializeApp(environment.firebaseConfig);
    this.authUnsubscribe = onAuthStateChanged(getAuth(app), user => {
      this.authResolved = true;
      this.isLoggedIn = !!user;
      this.authUnsubscribe?.();
      this.authUnsubscribe = null;
      // The loading animation already finished and was waiting on us.
      if (this.isFinished) this.navigateNext();
    });
  }

  startLoading() {
    this.interval = setInterval(() => {
      if (this.progress < 100) {
        this.progress += 1;
      } else {
        this.finishLoading();
      }
    }, 40);
  }

  // ✅ SKIP → go straight to whichever page the user belongs on
  skip() {
    if (this.isFinished) return;

    this.isFinished = true;
    clearInterval(this.interval);
    this.navigateNext();
  }

  finishLoading() {
    if (this.isFinished) return;

    this.isFinished = true;
    clearInterval(this.interval);

    console.log('Splash finished');
    this.navigateNext();
  }

  // Signed-in users (until they explicitly log out) skip sign-in entirely
  // and land on the home page; everyone else sees sign-in as before. If
  // Firebase hasn't restored the session yet, wait for onAuthStateChanged
  // to call this again rather than guessing.
  private navigateNext() {
    if (!this.authResolved) return;
    this.router.navigateByUrl(this.isLoggedIn ? '/home1' : '/sign-in');
  }

  ngOnDestroy() {
    clearInterval(this.interval);
    this.authUnsubscribe?.();
  }
}