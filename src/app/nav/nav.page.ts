import { Component, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonIcon } from '@ionic/angular/standalone';

import { addIcons } from 'ionicons';
import { home, person, chatbubble, camera, settings } from 'ionicons/icons';

@Component({
  selector: 'app-nav',
  templateUrl: './nav.page.html',
  styleUrls: ['./nav.page.scss'],
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [CommonModule, FormsModule, IonContent, IonIcon],
})
export class NavPage {
  activeIndex = 0;

  // ✅ ring animation flag
  ringOn = false;

  items = [
    { icon: 'home', label: 'Home' },
    { icon: 'person', label: 'Profile' },
    { icon: 'chatbubble', label: 'Message' },
    { icon: 'camera', label: 'Camera' },
    { icon: 'settings', label: 'Settings' },
  ];

  constructor() {
    addIcons({ home, person, chatbubble, camera, settings });
  }

  get activeIcon(): string {
    return this.items[this.activeIndex]?.icon ?? 'home';
  }

  get activeLabel(): string {
    return this.items[this.activeIndex]?.label ?? '';
  }

  // ✅ FINAL LOGIC (Home & Settings excluded, others magic ring)
  setActive(index: number): void {
    this.activeIndex = index;

    const lastIndex = this.items.length - 1;

    // ❌ Home (0) & Settings (last) → no ring
    if (index === 0 || index === lastIndex) {
      this.ringOn = false;
      return;
    }

    // ✅ Others → magic ring animation (replay every click)
    this.ringOn = false;
    setTimeout(() => {
      this.ringOn = true;
    }, 0);
  }

  isActive(index: number): boolean {
    return this.activeIndex === index;
  }
} 