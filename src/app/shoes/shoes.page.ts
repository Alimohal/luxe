import { Component, CUSTOM_ELEMENTS_SCHEMA, ViewChild, ElementRef } from '@angular/core';
import { IonContent, IonGrid, IonRow, IonCol, IonIcon } from '@ionic/angular/standalone';
import { FormsModule } from '@angular/forms';
import { NgFor, NgIf } from '@angular/common';
import { addIcons } from 'ionicons';
import {
  arrowBackOutline, heart, heartOutline,
  chevronDownOutline, sparklesOutline, ribbonOutline,
  shieldCheckmarkOutline, flashOutline,
  cart, cartOutline, checkmarkOutline, arrowForwardOutline, star,
  copyOutline, checkmarkCircleOutline
} from 'ionicons/icons';

import { ActivatedRoute, Router } from '@angular/router';
import { register } from 'swiper/element/bundle';
import { Data, Product, ShoeDetail } from '../data';
register();

@Component({
  selector: 'app-shoes',
  templateUrl: './shoes.page.html',
  styleUrls: ['./shoes.page.scss'],
  standalone: true,
  imports: [IonContent, IonGrid, IonRow, IonCol, IonIcon, FormsModule, NgFor, NgIf],
  schemas: [CUSTOM_ELEMENTS_SCHEMA]
})
export class ShoesPage {

  @ViewChild('reviewBox') reviewBoxEl!: ElementRef;

  favs:        boolean[] = [false, false, false];
  favPopping:  boolean[] = [false, false, false];
  favAnimating:boolean[] = [false, false, false];
  backPressing = false;
  reviewText = '';

  showAlert     = true;
  selectedSize  = 'XS';
  selectedColor = '#0f172a';
  reviewOpen    = false;
  cartAdded     = false;
  cartAnimating = false;
  descExpanded  = false;
  textCopied    = false;
  starsArr      = [1, 2, 3, 4, 5];

  descFeatures = [
    { icon: 'sparkles-outline',         label: 'Premium Quality' },
    { icon: 'ribbon-outline',           label: 'Handcrafted'     },
    { icon: 'shield-checkmark-outline', label: 'Authentic'       },
    { icon: 'flash-outline',            label: 'Fast Delivery'   },
  ];

  get product(): Product | null { return this.data.selectedProduct; }
  get detail():  ShoeDetail     { return this.data.shoeDetail; }

  get displayName():     string           { return this.product?.name     ?? this.detail.name; }
  get displayBrand():    string           { return this.product?.brand    ?? this.detail.brand; }
  get displayPrice():    number           { return this.product?.price    ?? this.detail.price; }
  get displayOldPrice(): number|undefined { return this.product?.oldPrice ?? this.detail.oldPrice; }
  get displayRating():   number           { return this.product?.rating   ?? this.detail.rating; }
  get displayReviews():  number           { return this.product?.reviews  ?? this.detail.reviews; }

  get displayDiscount(): number {
    if (this.displayOldPrice) {
      return Math.round((1 - this.displayPrice / this.displayOldPrice) * 100);
    }
    return this.detail.discount;
  }

  get displayImages(): string[] {
    return this.product?.images ?? this.detail.images;
  }

  constructor(public data: Data, private route: ActivatedRoute, private router: Router) {
    this.route.queryParams.subscribe(params => {
      const idx = Number(params['product']);
      if (!isNaN(idx) && this.data.allProducts[idx]) {
        this.data.selectedProduct = this.data.allProducts[idx];
      }
    });
    addIcons({
      'arrow-back-outline': arrowBackOutline,
      heart, 'heart-outline': heartOutline,
      'chevron-down-outline': chevronDownOutline,
      'sparkles-outline': sparklesOutline,
      'ribbon-outline': ribbonOutline,
      'shield-checkmark-outline': shieldCheckmarkOutline,
      'flash-outline': flashOutline,
      cart,
      'cart-outline': cartOutline,
      'checkmark-outline': checkmarkOutline,
      'arrow-forward-outline': arrowForwardOutline,
      'copy-outline': copyOutline,
      'checkmark-circle-outline': checkmarkCircleOutline,
      star,
    });
    this.selectedColor = this.detail.colors[0];
    this.favs          = [false, false, false];
  }

  onFav(i: number) {
    if (this.favAnimating[i]) return;
    if (!this.favs[i]) {
      this._playFavDrop(i);
    } else {
      this._playFavRise(i);
    }
  }

  private _addToFavourites() {
    if (this.data.favourites().find(f => f.name === this.displayName)) return;
    const prod: Product = this.product ?? {
      name:     this.displayName,
      brand:    this.displayBrand,
      image:    this.displayImages[0],
      images:   this.displayImages,
      price:    this.displayPrice,
      oldPrice: this.displayOldPrice,
      rating:   this.displayRating,
      reviews:  this.displayReviews,
      category: 'Shoes',
      faved:    true,
    } as Product;
    this.data.favourites.update(arr => [...arr, prod]);
    this.data.saveFavourites();
  }

  private _removeFromFavourites() {
    const idx = this.data.favourites().findIndex(f => f.name === this.displayName);
    if (idx !== -1) { this.data.favourites.update(arr => arr.filter((_, i) => i !== idx)); this.data.saveFavourites(); }
  }

  private _playFavDrop(i: number) {
    this.favAnimating[i] = true;
    this.favs[i] = true;

    const btn = document.querySelectorAll('.btn-fav')[i] as HTMLElement;
    if (!btn) { this.favAnimating[i] = false; return; }

    const br  = btn.getBoundingClientRect();
    const cx  = br.left + br.width  / 2;
    const cy  = br.top  + br.height / 2;
    const r   = br.width / 2;

    const iconEl = btn.querySelector('ion-icon') as HTMLElement;
    if (iconEl) iconEl.style.opacity = '0';

    const heartSvg = (color: string) =>
      `<svg viewBox="0 0 24 24" width="20" height="20" fill="${color}">` +
      `<path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3` +
      `c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5` +
      `c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>`;

    const makeIcon = (color: string) => {
      const el = document.createElement('div');
      el.innerHTML = heartSvg(color);
      Object.assign(el.style, {
        position: 'fixed', left: (cx - 10) + 'px', top: (cy - 10) + 'px',
        zIndex: '99999', pointerEvents: 'none', lineHeight: '0',
      });
      document.body.appendChild(el);
      return el;
    };

    const makeHole = (yPos: number) => {
      const el = document.createElement('div');
      Object.assign(el.style, {
        position: 'fixed', left: cx + 'px', top: yPos + 'px',
        transform: 'translateX(-50%) scaleX(0)',
        width: '26px', height: '10px', borderRadius: '50%',
        background: 'rgba(0,0,0,0.4)', zIndex: '99998', pointerEvents: 'none',
      });
      document.body.appendChild(el);
      return el;
    };

    const holeAnim = [
      { transform: 'translateX(-50%) scaleX(0)', opacity: '0' },
      { transform: 'translateX(-50%) scaleX(1)', opacity: '1', offset: 0.3 },
      { transform: 'translateX(-50%) scaleX(1)', opacity: '1', offset: 0.7 },
      { transform: 'translateX(-50%) scaleX(0)', opacity: '0' },
    ];

    // ── phase 1: white heart falls down ──
    const whiteHeart = makeIcon('#ffffff');
    const holeBottom = makeHole(cy + r - 6);

    holeBottom.animate(holeAnim, { duration: 620, fill: 'forwards' });
    whiteHeart.animate([
      { transform: 'translateY(0)    scale(1)',   opacity: '1' },
      { transform: 'translateY(28px) scale(0.4)', opacity: '0' },
    ], { duration: 540, delay: 60, easing: 'ease-in', fill: 'forwards' });

    // ── phase 2: red heart drops from top ──
    setTimeout(() => {
      whiteHeart.remove();
      holeBottom.remove();

      const redHeart = makeIcon('#03363D');
      const holeTop  = makeHole(cy - r - 4);

      holeTop.animate(holeAnim, { duration: 620, fill: 'forwards' });
      redHeart.animate([
        { transform: 'translateY(-32px)', opacity: '0' },
        { transform: 'translateY(4px)',   opacity: '1', offset: 0.55 },
        { transform: 'translateY(0)',     opacity: '1' },
      ], { duration: 560, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)', fill: 'forwards' });

      setTimeout(() => {
        if (iconEl) iconEl.style.opacity = '';
        redHeart.remove();
        holeTop.remove();
        this.favAnimating[i] = false;
        this._addToFavourites();
      }, 580);
    }, 640);
  }

  private _playFavRise(i: number) {
    this.favAnimating[i] = true;
    this.favs[i] = false;

    const btn = document.querySelectorAll('.btn-fav')[i] as HTMLElement;
    if (!btn) { this.favAnimating[i] = false; return; }

    const br  = btn.getBoundingClientRect();
    const cx  = br.left + br.width  / 2;
    const cy  = br.top  + br.height / 2;
    const r   = br.width / 2;

    const iconEl = btn.querySelector('ion-icon') as HTMLElement;
    if (iconEl) iconEl.style.opacity = '0';

    const heartSvg = (color: string, filled = true) =>
      `<svg viewBox="0 0 24 24" width="20" height="20" fill="${filled ? color : 'none'}" stroke="${color}" stroke-width="${filled ? 0 : 2}">` +
      `<path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3` +
      `c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5` +
      `c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>`;

    const makeIcon = (color: string, filled = true) => {
      const el = document.createElement('div');
      el.innerHTML = heartSvg(color, filled);
      Object.assign(el.style, {
        position: 'fixed', left: (cx - 10) + 'px', top: (cy - 10) + 'px',
        zIndex: '99999', pointerEvents: 'none', lineHeight: '0',
      });
      document.body.appendChild(el);
      return el;
    };

    const makeHole = (yPos: number) => {
      const el = document.createElement('div');
      Object.assign(el.style, {
        position: 'fixed', left: cx + 'px', top: yPos + 'px',
        transform: 'translateX(-50%) scaleX(0)',
        width: '26px', height: '10px', borderRadius: '50%',
        background: 'rgba(0,0,0,0.4)', zIndex: '99998', pointerEvents: 'none',
      });
      document.body.appendChild(el);
      return el;
    };

    const holeAnim = [
      { transform: 'translateX(-50%) scaleX(0)', opacity: '0' },
      { transform: 'translateX(-50%) scaleX(1)', opacity: '1', offset: 0.3 },
      { transform: 'translateX(-50%) scaleX(1)', opacity: '1', offset: 0.7 },
      { transform: 'translateX(-50%) scaleX(0)', opacity: '0' },
    ];

    // ── phase 1: red heart rises up through top hole ──
    const redHeart = makeIcon('#03363D');
    const holeTop  = makeHole(cy - r - 4);

    holeTop.animate(holeAnim, { duration: 620, fill: 'forwards' });
    redHeart.animate([
      { transform: 'translateY(0)     scale(1)',   opacity: '1' },
      { transform: 'translateY(-28px) scale(0.4)', opacity: '0' },
    ], { duration: 540, delay: 60, easing: 'ease-in', fill: 'forwards' });

    // ── phase 2: outline heart rises from bottom ──
    setTimeout(() => {
      redHeart.remove();
      holeTop.remove();

      const outlineHeart = makeIcon('#ccc', false);
      const holeBottom   = makeHole(cy + r - 6);

      holeBottom.animate(holeAnim, { duration: 620, fill: 'forwards' });
      outlineHeart.animate([
        { transform: 'translateY(32px)', opacity: '0' },
        { transform: 'translateY(-4px)', opacity: '1', offset: 0.55 },
        { transform: 'translateY(0)',    opacity: '1' },
      ], { duration: 560, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)', fill: 'forwards' });

      setTimeout(() => {
        if (iconEl) iconEl.style.opacity = '';
        outlineHeart.remove();
        holeBottom.remove();
        this.favAnimating[i] = false;
        this._removeFromFavourites();
      }, 580);
    }, 640);
  }

  onBack() {
    this.backPressing = true;
    setTimeout(() => {
      this.backPressing = false;
      window.history.back();
    }, 350);
  }

  goBack() {
    window.history.back();
  }

  next() {
    (document.querySelector('.mySwiper') as any)?.swiper?.slideNext();
  }

  prev() {
    (document.querySelector('.mySwiper') as any)?.swiper?.slidePrev();
  }

  toggleReview() {
    this.reviewOpen = !this.reviewOpen;
    if (this.reviewOpen) {
      setTimeout(() => {
        this.reviewBoxEl?.nativeElement?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 80);
    }
  }

  copyDesc() {
    navigator.clipboard.writeText(this.detail.description).then(() => {
      this.textCopied = true;
      setTimeout(() => { this.textCopied = false; }, 2000);
    });
  }

  toggleDesc() { this.descExpanded = !this.descExpanded; }

  onAddToCart(event?: MouseEvent) {
    if (this.cartAdded || this.cartAnimating) return;
    this.cartAnimating = true;
    if (event) this._animateToCartIcon();
    this._addToCart();
    // image arrives ~0.9s → slot animation plays 1.8s → total 2.7s
    setTimeout(() => {
      this.cartAnimating = false;
      this.cartAdded = true;
      setTimeout(() => { this.cartAdded = false; }, 2500);
    }, 2800);
  }

  dismissAlert() { this.showAlert = false; }

  goToCart() { this.router.navigate(['/cart']); }

  onBuyNow() {
    this._addToCart();
    this.router.navigate(['/cart']);
  }

  private _addToCart() {
    const existing = this.data.cartItems().find(
      i => i.name === this.displayName && i.size === this.selectedSize && i.color === this.selectedColor
    );
    if (existing) {
      this.data.cartItems.update(arr => arr.map(i => i === existing ? { ...i, qty: i.qty + 1 } : i));
    } else {
      this.data.cartItems.update(arr => [...arr, {
        name:     this.displayName,
        brand:    this.displayBrand,
        image:    this.displayImages[0],
        price:    this.displayPrice,
        oldPrice: this.displayOldPrice,
        qty:      1,
        size:     this.selectedSize,
        color:    this.selectedColor,
        badge:    this.product?.badge,
      }]);
    }
    this.data.saveCart();
  }

  private _animateToCartIcon() {
    const imgEl      = document.querySelector('.mySwiper .swiper-slide-active .shoe-img') as HTMLImageElement;
    const cartIconEl = document.querySelector('.atc-icon') as HTMLElement;

    if (imgEl) {
      imgEl.classList.add('jumping');
      setTimeout(() => imgEl.classList.remove('jumping'), 700);
    }

    if (!imgEl || !cartIconEl) return;

    const ir = imgEl.getBoundingClientRect();
    const cr = cartIconEl.getBoundingClientRect();

    const clone = document.createElement('img');
    clone.src = imgEl.src;
    Object.assign(clone.style, {
      position:      'fixed',
      left:          ir.left + 'px',
      top:           ir.top  + 'px',
      width:         ir.width + 'px',
      height:        ir.height + 'px',
      borderRadius:  '16px',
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
        left:         (cr.left + cr.width  / 2 - 18) + 'px',
        top:          (cr.top  + cr.height / 2 - 18) + 'px',
        width:        '36px',
        height:       '36px',
        opacity:      '0',
        transform:    'scale(0.2)',
        borderRadius: '50%',
      });
    }));

    // when image lands → burst rings + "+1" badge
    setTimeout(() => {
      const cr2   = cartIconEl.getBoundingClientRect();
      const cx    = cr2.left + cr2.width  / 2;
      const cy    = cr2.top  + cr2.height / 2;

      // ripple rings
      for (let i = 0; i < 2; i++) {
        const ring = document.createElement('div');
        Object.assign(ring.style, {
          position:     'fixed',
          left:         cx + 'px',
          top:          cy + 'px',
          width:        '10px',
          height:       '10px',
          borderRadius: '50%',
          border:       '2.5px solid rgba(3,54,61,0.75)',
          zIndex:       '99998',
          pointerEvents:'none',
        });
        document.body.appendChild(ring);
        ring.animate([
          { transform: 'translate(-50%,-50%) scale(0)', opacity: '1'  },
          { transform: 'translate(-50%,-50%) scale(5)', opacity: '0'  },
        ], { duration: 520, delay: i * 110, easing: 'ease-out', fill: 'forwards' });
        setTimeout(() => ring.remove(), 650 + i * 110);
      }

      // "+1" badge floating up
      const badge = document.createElement('div');
      badge.textContent = '+1';
      Object.assign(badge.style, {
        position:   'fixed',
        left:       cx + 'px',
        top:        (cy - 10) + 'px',
        transform:  'translateX(-50%)',
        fontSize:   '13px',
        fontWeight: '800',
        color:      '#03363D',
        zIndex:     '99999',
        pointerEvents: 'none',
        textShadow: '0 1px 6px rgba(3,54,61,0.35)',
      });
      document.body.appendChild(badge);
      badge.animate([
        { transform: 'translateX(-50%) translateY(0)   scale(0)',   opacity: '0' },
        { transform: 'translateX(-50%) translateY(-18px) scale(1.2)', opacity: '1' },
        { transform: 'translateX(-50%) translateY(-28px) scale(0.9)', opacity: '0' },
      ], { duration: 580, easing: 'ease-out', fill: 'forwards' });
      setTimeout(() => badge.remove(), 620);
    }, 950);

    setTimeout(() => clone.remove(), 1050);
  }
}
