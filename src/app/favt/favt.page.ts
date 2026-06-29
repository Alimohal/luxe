import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { Router } from '@angular/router';
import { Data, CartItem } from '../data';
import { SearchPipe } from '../search-pipe';
import { NavbarComponent } from '../navbar/navbar.component';
import { addIcons } from 'ionicons';
import {
  menuOutline, searchOutline, bagHandle, heartOutline,
  home, compass, heart, cart, cartOutline, person,
  closeOutline, star, optionsOutline, micOutline, gridOutline, pricetagOutline,
  diamondOutline, helpCircleOutline, logOutOutline
} from 'ionicons/icons';

@Component({
  selector: 'app-favt',
  templateUrl: './favt.page.html',
  styleUrls: ['./favt.page.scss'],
  standalone: true,
  imports: [IonContent, IonIcon, CommonModule, FormsModule, SearchPipe, NavbarComponent]
})
export class FavtPage {

  constructor(private router: Router, public data: Data) {
    addIcons({ star, closeOutline, bagHandle, menuOutline, optionsOutline, searchOutline, micOutline, gridOutline, pricetagOutline, heartOutline, home, compass, heart, cart, cartOutline, person, diamondOutline, helpCircleOutline, logOutOutline });
  }

  get products()   { return this.data.favourites(); }

  searchQuery = '';
  menuOpen = false;
  openMenu()  { this.menuOpen = true; }
  closeMenu() { this.menuOpen = false; }
  navigate(route: string | null) { if (route) this.router.navigate([route]); }

  goToProduct(product: any) {
    const index = this.data.allProducts.findIndex(p => p.name === product.name);
    this.router.navigate(['/shoes'], { queryParams: { product: index } });
  }

  isInCart(p: any): boolean {
    return this.data.cartItems().some(item => item.name === p.name);
  }

  toggleCart(p: any, event?: MouseEvent): void {
    const index = this.data.cartItems().findIndex(item => item.name === p.name);
    if (index !== -1) {
      this.data.cartItems.update(arr => arr.filter((_, i) => i !== index));
    } else {
      this.data.cartItems.update(arr => [...arr, {
        name: p.name, brand: p.brand, image: p.image,
        price: p.price, oldPrice: p.oldPrice, qty: 1,
        size: 'M', color: 'Default', badge: p.badge, removing: false
      } as CartItem]);
      if (event) this._animateToCart(p, event);
    }
    this.data.saveCart();
  }

  private _animateToCart(p: any, event: MouseEvent) {
    const cardEl  = (event.target as HTMLElement).closest('.product-card');
    const imgWrap = cardEl?.querySelector('.card-img-wrap') as HTMLElement;
    const imgEl   = cardEl?.querySelector('.card-img-wrap img') as HTMLImageElement;
    const btnEl    = cardEl?.querySelector('.card-cart-btn') as HTMLElement;
    const iconEl   = cardEl?.querySelector('.card-cart-btn ion-icon') as HTMLElement;

    if (imgWrap) {
      imgWrap.classList.add('jumping');
      setTimeout(() => imgWrap.classList.remove('jumping'), 700);
    }

    if (!imgEl || !btnEl) return;

    const ir   = imgEl.getBoundingClientRect();
    const iconR = (iconEl ?? btnEl).getBoundingClientRect();
    const cx0  = iconR.left + iconR.width  / 2;
    const cy0  = iconR.top  + iconR.height / 2;

    const clone = document.createElement('img');
    clone.src = p.image;
    Object.assign(clone.style, {
      position:      'fixed',
      left:          ir.left + 'px',
      top:           ir.top  + 'px',
      width:         ir.width + 'px',
      height:        ir.height + 'px',
      borderRadius:  '14px',
      zIndex:        '99999',
      pointerEvents: 'none',
      transition:    'all 0.95s cubic-bezier(0.25, 0.46, 0.45, 0.94)',
      objectFit:     'cover',
      opacity:       '1',
      transform:     'scale(1)',
    });
    document.body.appendChild(clone);

    requestAnimationFrame(() => requestAnimationFrame(() => {
      Object.assign(clone.style, {
        left:         (cx0 - 18) + 'px',
        top:          (cy0 - 18) + 'px',
        width:        '36px',
        height:       '36px',
        opacity:      '0',
        transform:    'scale(0.2)',
        borderRadius: '50%',
      });
    }));

    // ripple rings + "+1" badge at the cart icon
    setTimeout(() => {
      const iconR2 = (iconEl ?? btnEl).getBoundingClientRect();
      const cx  = iconR2.left + iconR2.width  / 2;
      const cy  = iconR2.top  + iconR2.height / 2;

      for (let i = 0; i < 2; i++) {
        const ring = document.createElement('div');
        Object.assign(ring.style, {
          position: 'fixed', left: cx + 'px', top: cy + 'px',
          width: '10px', height: '10px', borderRadius: '50%',
          border: '2.5px solid rgba(3,54,61,0.75)',
          zIndex: '99998', pointerEvents: 'none',
        });
        document.body.appendChild(ring);
        ring.animate([
          { transform: 'translate(-50%,-50%) scale(0)', opacity: '1' },
          { transform: 'translate(-50%,-50%) scale(4)', opacity: '0' },
        ], { duration: 520, delay: i * 110, easing: 'ease-out', fill: 'forwards' });
        setTimeout(() => ring.remove(), 650 + i * 110);
      }

      const badge = document.createElement('div');
      badge.textContent = '+1';
      Object.assign(badge.style, {
        position: 'fixed', left: cx + 'px', top: (cy - 10) + 'px',
        transform: 'translateX(-50%)',
        fontSize: '13px', fontWeight: '900', color: '#ffffff',
        zIndex: '99999', pointerEvents: 'none',
        background: 'linear-gradient(135deg,#03363D,#325F64)',
        padding: '2px 7px', borderRadius: '20px',
        boxShadow: '0 3px 10px rgba(3,54,61,0.55)',
        letterSpacing: '0.3px',
      });
      document.body.appendChild(badge);
      badge.animate([
        { transform: 'translateX(-50%) translateY(0)     scale(0)',   opacity: '0' },
        { transform: 'translateX(-50%) translateY(-18px) scale(1.2)', opacity: '1' },
        { transform: 'translateX(-50%) translateY(-28px) scale(0.9)', opacity: '0' },
      ], { duration: 580, easing: 'ease-out', fill: 'forwards' });
      setTimeout(() => badge.remove(), 620);
    }, 950);

    setTimeout(() => clone.remove(), 1050);
  }

  removeFav(product: any) {
    this.data.favourites.update(arr => arr.filter(p => p !== product));
    product.faved = false;
    this.data.saveFavourites();
  }

  isScrolled = false;

  onScroll(event: any) {
    this.isScrolled = event.detail.scrollTop > 50;
  }

}
