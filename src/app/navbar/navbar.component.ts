import { Component, OnDestroy, OnInit } from '@angular/core';
import { IonIcon } from '@ionic/angular/standalone';
import { NavigationEnd, Router } from '@angular/router';
import { Subscription, filter } from 'rxjs';
import { Data } from '../data';
import { addIcons } from 'ionicons';
import { home, compass, heart, cart, person } from 'ionicons/icons';

// Shared bottom tab bar used by every top-level page (home1, explore1, favt,
// cart, profile). Figures out which tab is active from the current route
// itself, so a page just drops in <app-navbar></app-navbar> with no inputs.
@Component({
  selector: 'app-navbar',
  templateUrl: './navbar.component.html',
  styleUrls: ['./navbar.component.scss'],
  standalone: true,
  imports: [IonIcon],
})
export class NavbarComponent implements OnInit, OnDestroy {

  activeIndex = 0;
  ringOn      = false;
  navMoving   = false;
  navDir      = 0;
  navSnap     = true;

  private waveTimer: any;
  private routeTimer: any;
  private snapTimer: any;
  private ringTimer: any;
  private navSub?: Subscription;

  constructor(public data: Data, private router: Router) {
    addIcons({ home, compass, heart, cart, person });
  }

  ngOnInit(): void {
    this.snapToRoute();
    this.navSub = this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe(() => this.snapToRoute());
  }

  ngOnDestroy(): void {
    this.navSub?.unsubscribe();
    clearTimeout(this.waveTimer);
    clearTimeout(this.routeTimer);
    clearTimeout(this.snapTimer);
    clearTimeout(this.ringTimer);
  }

  get activeIcon(): string { return this.data.navIcons[this.activeIndex] ?? 'home'; }

  isActive(index: number): boolean { return this.activeIndex === index; }

  // Resyncs to whatever route we're actually on - covers fresh page loads,
  // Ionic's cached-page reactivation, deep links and the browser back button.
  // A no-op when the index already matches (e.g. we just navigated here
  // ourselves via setActive(), which already updated activeIndex), so it
  // never cuts off the tab-click slide animation below.
  private snapToRoute(): void {
    const idx = this.data.navRoutes.findIndex(r => this.router.url.startsWith(r));
    if (idx === -1 || idx === this.activeIndex) return;
    this.navSnap     = true;
    this.activeIndex = idx;
    this.ringOn      = false;
    this.navMoving   = false;
    this.navDir      = 0;
    clearTimeout(this.snapTimer);
    this.snapTimer = setTimeout(() => { this.navSnap = false; }, 50);
    clearTimeout(this.ringTimer);
    this.ringTimer = setTimeout(() => { this.ringOn = true; }, 80);
  }

  setActive(index: number): void {
    if (index === this.activeIndex) return;
    this.navDir      = index > this.activeIndex ? 1 : -1;
    this.activeIndex = index;
    this.ringOn      = false;
    clearTimeout(this.ringTimer);
    this.ringTimer = setTimeout(() => { this.ringOn = true; }, 380);
    clearTimeout(this.waveTimer);
    clearTimeout(this.routeTimer);
    this.navMoving = true;
    this.waveTimer = setTimeout(() => { this.navMoving = false; this.navDir = 0; }, 560);
    const route = this.data.navRoutes[index];
    if (route) this.routeTimer = setTimeout(() => { this.router.navigate([route]); }, 220);
  }
}
