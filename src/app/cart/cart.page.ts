import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { Router } from '@angular/router';
import { LottieDirective, AnimationOptions } from 'ngx-lottie';
import { Alert } from '../alert';
import { Data, CartItem } from '../data';
import { SearchPipe } from '../search-pipe';
import { NavbarComponent } from '../navbar/navbar.component';

import { addIcons } from 'ionicons';
import {
  searchOutline, menuOutline, micOutline, optionsOutline,
  closeOutline, bagHandle, pricetagOutline,
  lockClosedOutline, shieldCheckmarkOutline,
  home, compass, heart, heartOutline, cart, cartOutline, person,
  diamondOutline, helpCircleOutline, logOutOutline,
  copyOutline, arrowUpOutline, arrowDownOutline, trashOutline, checkmarkOutline,
  arrowBackOutline, cardOutline, locationOutline,
} from 'ionicons/icons';

@Component({
  selector: 'app-cart',
  templateUrl: './cart.page.html',
  styleUrls: ['./cart.page.scss'],
  standalone: true,
  imports: [CommonModule, FormsModule, IonContent, IonIcon, LottieDirective, SearchPipe, NavbarComponent]
})
export class CartPage {

  private readonly removeRobotOptions: AnimationOptions = { path: 'assets/lottie/shredder.json',   loop: true, autoplay: true };
  private readonly addRobotOptions:    AnimationOptions = { path: 'assets/lottie/brainstorm.json', loop: true, autoplay: true };
  robotOptions: AnimationOptions = this.removeRobotOptions;

  constructor(private router: Router, public alert: Alert, public data: Data) {
    addIcons({
      searchOutline, menuOutline, micOutline, optionsOutline,
      closeOutline, bagHandle, pricetagOutline,
      lockClosedOutline, shieldCheckmarkOutline,
      home, compass, heart, heartOutline, cart, cartOutline, person,
      diamondOutline, helpCircleOutline, logOutOutline,
      copyOutline, arrowUpOutline, arrowDownOutline, trashOutline, checkmarkOutline,
      arrowBackOutline, cardOutline, locationOutline,
    });
  }

  // ── STEP PROGRESS ──────────────────────────────────────────────
  get steps()     { return this.data.checkoutSteps; }
  currentStep     = 1;
  stepIcons       = ['cart-outline', 'location-outline', 'card-outline'];
  stepRoutes      = [null, '/checkout', '/payment'];

  goToStep(i: number) {
    if (i === 0) return;                          // already on cart
    if (i === 1 && this.cartItems.length > 0) { this.router.navigate(['/checkout']); return; }
    if (i === 2 && this.cartItems.length > 0) { this.router.navigate(['/payment']);  return; }
  }

  menuOpen = false;
  openMenu()  { this.menuOpen = true; }
  closeMenu() { this.menuOpen = false; }
  navigate(route: string | null) { if (route) this.router.navigate([route]); }
  goBack() { window.history.back(); }

  optionsOpen   = false;
  activeSortDir: 'asc' | 'desc' | null = null;
  saveAllMsg    = '';
  saveAllPulse  = false;

  toggleOptions() { this.optionsOpen = !this.optionsOpen; }
  closeOptions()  { this.optionsOpen = false; }

  sortByPrice(dir: 'asc' | 'desc') {
    this.activeSortDir = dir;
    this.data.cartItems.update(arr => [...arr].sort((a, b) => dir === 'asc' ? a.price - b.price : b.price - a.price));
    this.closeOptions();
  }

  saveAllToWishlist() {
    let count = 0;
    this.cartItems.forEach(item => {
      this.favSaved.add(item.name);
      const prod = this.data.allProducts.find(p => p.name === item.name);
      if (prod && !this.data.favourites().find(f => f.name === prod.name)) {
        this.data.favourites.update(arr => [...arr, prod]); count++;
      } else if (!prod && !this.data.favourites().find(f => f.name === item.name)) {
        this.data.favourites.update(arr => [...arr, {
          name: item.name, brand: item.brand,
          image: item.image, images: [item.image, item.image, item.image],
          price: item.price, oldPrice: item.oldPrice,
          rating: 0, reviews: 0, badge: item.badge,
          faved: true, category: 'Shoes',
        }]); count++;
      }
    });
    this.data.saveFavourites();
    this.saveAllPulse = true;
    setTimeout(() => { this.saveAllPulse = false; }, 900);
    this.saveAllMsg = count > 0 ? `✓ ${count} Saved!` : '✓ Already Saved';
    setTimeout(() => { this.saveAllMsg = ''; }, 2200);
    this.closeOptions();
  }

  clearCart() {
    this.closeOptions();
    this.robotOptions = this.removeRobotOptions;
    this.alertType    = 'remove';
    this.alert.showConfirm(
      'Clear Cart?',
      'Remove all items from your cart?',
      'Yes, Clear',
      () => { this.data.cartItems.set([]); this.data.saveCart(); }
    );
  }

  isScrolled  = false;
  searchQuery = '';

  onScroll(event: any) {
    this.isScrolled = event.detail.scrollTop > 50;
  }

  // ── ALERT ──────────────────────────────────────────────────────
  alertType: 'remove' | 'add' = 'add';

  get membershipTier() { return this.data.membershipTier; }
  get userName()       { return this.data.userName; }
  get userPhoto()      { return this.data.userPhoto; }

  // ── CART ITEMS ─────────────────────────────────────────────────
  get cartItems(): CartItem[] { return this.data.cartItems(); }

  cartIndex(item: CartItem): number {
    return this.data.cartItems().indexOf(item);
  }

  incQty(index: number) {
    this.cartItems[index].qty++;
    this.data.saveCart();
  }

  decQty(index: number) {
    this.data.saveCart();
    if (this.cartItems[index].qty === 1) {
      this.robotOptions = this.removeRobotOptions;
      this.alertType    = 'remove';
      this.alert.showConfirm(
        'Remove Item?',
        `Remove "${this.cartItems[index].name}" from your cart?`,
        'Yes, Remove',
        () => this.removeItem(index)
      );
    } else {
      this.cartItems[index].qty--;
    }
  }

  removeItem(index: number) {
    this.cartItems[index].removing = true;
    setTimeout(() => { this.data.cartItems.update(arr => arr.filter((_, i) => i !== index)); this.data.saveCart(); }, 300);
  }

  favSaved = new Set<string>();

  isSavedToFav(item: CartItem): boolean {
    return this.favSaved.has(item.name) || this.data.favourites().some(f => f.name === item.name);
  }

  saveToFav(i: number, event: MouseEvent) {
    const item = this.cartItems[i];
    if (this.isSavedToFav(item)) return;
    this.favSaved.add(item.name);
    this._burstHearts(event);
    const prod = this.data.allProducts.find(p => p.name === item.name);
    if (prod) {
      if (!this.data.favourites().find(f => f.name === prod.name)) {
        this.data.favourites.update(arr => [...arr, prod]);
        this.data.saveFavourites();
      }
    } else {
      this.data.favourites.update(arr => [...arr, {
        name: item.name, brand: item.brand,
        image: item.image, images: [item.image, item.image, item.image],
        price: item.price, oldPrice: item.oldPrice,
        rating: 0, reviews: 0, badge: item.badge,
        faved: true, category: 'Shoes',
      }]);
      this.data.saveFavourites();
    }
  }

  private _burstHearts(event: MouseEvent) {
    const btn = event.currentTarget as HTMLElement;
    const br  = btn.getBoundingClientRect();
    const cx  = br.left + br.width  / 2;
    const cy  = br.top  + br.height / 2;

    const heartSvg = (color: string) =>
      `<svg viewBox="0 0 24 24" width="14" height="14" fill="${color}">` +
      `<path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3` +
      `c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5` +
      `c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>`;

    const palette = ['#03363D', '#325F64', '#60888A', '#8FB0B1', '#03363D', '#022B31'];

    for (let j = 0; j < 6; j++) {
      const el = document.createElement('div');
      el.innerHTML = heartSvg(palette[j]);
      Object.assign(el.style, {
        position: 'fixed', left: cx + 'px', top: cy + 'px',
        zIndex: '99999', pointerEvents: 'none', lineHeight: '0',
      });
      document.body.appendChild(el);

      const angle = (j / 6) * 2 * Math.PI - Math.PI / 2;
      const dist  = 28 + Math.random() * 18;
      const dx    = Math.cos(angle) * dist;
      const dy    = Math.sin(angle) * dist;

      el.animate([
        { transform: `translate(-50%,-50%) scale(0)`,                                                              opacity: 0 },
        { transform: `translate(calc(-50% + ${dx * .6}px),calc(-50% + ${dy * .6}px)) scale(1.3)`, opacity: 1, offset: 0.35 },
        { transform: `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(0.2)`,                           opacity: 0 },
      ], { duration: 560, delay: j * 40, easing: 'ease-out', fill: 'forwards' });

      setTimeout(() => el.remove(), 630 + j * 40);
    }
  }

  promoCode    = '';
  promoMsg     = '';
  promoSuccess = false;
  discount     = 0;

  applyPromo() {
    const code  = this.promoCode.trim().toUpperCase();
    const promo = this.data.promoCodes.find(p => p.code === code);
    if (promo) {
      this.discount     = this.subtotal * promo.discount;
      this.promoMsg     = promo.message;
      this.promoSuccess = true;
    } else if (code === '') {
      this.promoMsg     = 'Please enter a promo code.';
      this.promoSuccess = false;
    } else {
      this.discount     = 0;
      this.promoMsg     = 'Invalid promo code.';
      this.promoSuccess = false;
    }
  }

  get subtotal(): number { return this.cartItems.reduce((sum, item) => sum + item.price * item.qty, 0); }
  get shipping(): number { return this.subtotal >= 100 ? 0 : 9.99; }
  get total():    number { return Math.max(0, this.subtotal + this.shipping - this.discount); }

  checkout() { this.router.navigate(['/checkout']); }

  ionViewWillEnter() {
    this.alert.close();
  }
}
