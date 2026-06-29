import { Component, CUSTOM_ELEMENTS_SCHEMA, OnDestroy } from '@angular/core';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { Router } from '@angular/router';
import { Data } from '../data';
import { NavbarComponent } from '../navbar/navbar.component';
import { addIcons } from 'ionicons';
import {
  menuOutline, searchOutline, bagHandle,
  sparklesOutline, chatbubbleEllipsesOutline,
  home, compass, heart, heartOutline, cart, cartOutline, person,
  locationOutline, arrowForwardOutline, flashOutline,
  closeOutline, diamondOutline, helpCircleOutline, logOutOutline
} from 'ionicons/icons';

import { register } from 'swiper/element/bundle';
register();

@Component({
  selector: 'app-home1',
  templateUrl: './home1.page.html',
  styleUrls: ['./home1.page.scss'],
  standalone: true,
  imports: [IonContent, IonIcon, NavbarComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA]
})
export class Home1Page implements OnDestroy {

  menuOpen = false;
  openMenu()  { this.menuOpen = true; }
  closeMenu() { this.menuOpen = false; }
  navigate(route: string | null) { if (route) this.router.navigate([route]); }

  isScrolled  = false;

  // Countdown
  cdH = '00'; cdM = '00'; cdS = '00';
  private cdTimer: any;

  constructor(private router: Router, public data: Data) {
    addIcons({
      menuOutline, bagHandle, searchOutline, sparklesOutline,
      chatbubbleEllipsesOutline, arrowForwardOutline, locationOutline, flashOutline,
      home, compass, heart, heartOutline, cart, cartOutline, person,
      closeOutline, diamondOutline, helpCircleOutline, logOutOutline
    });
  }

  greeting = this.getGreeting();
  private greetingTimer: any;

  private getGreeting(): string {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    if (h < 21) return 'Good evening';
    return 'Good night';
  }

  private startCountdown() {
    const tick = () => {
      const now = new Date();
      const end = new Date();
      end.setHours(24, 0, 0, 0);
      let diff = Math.floor((end.getTime() - now.getTime()) / 1000);
      const h = Math.floor(diff / 3600); diff -= h * 3600;
      const m = Math.floor(diff / 60);
      const s = diff % 60;
      this.cdH = h.toString().padStart(2, '0');
      this.cdM = m.toString().padStart(2, '0');
      this.cdS = s.toString().padStart(2, '0');
    };
    tick();
    this.cdTimer = setInterval(tick, 1000);
  }

  ionViewWillEnter() {
    this.startCountdown();
    this.greeting = this.getGreeting();
    this.greetingTimer = setInterval(() => { this.greeting = this.getGreeting(); }, 60000);
  }

  ionViewWillLeave() {
    clearInterval(this.cdTimer);
    clearInterval(this.greetingTimer);
  }

  ngOnDestroy() {
    clearInterval(this.cdTimer);
    clearInterval(this.greetingTimer);
  }

  onScroll(event: any) {
    this.isScrolled = event.detail.scrollTop > 50;
  }

  goToCategory(exploreIndex: number) {
    this.router.navigate(['/explore1'], { state: { activeCat: exploreIndex } });
  }

  goToExplore() {
    this.router.navigate(['/explore1']);
  }

}
