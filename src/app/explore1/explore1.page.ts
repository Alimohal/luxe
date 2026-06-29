import { Component, OnInit, NO_ERRORS_SCHEMA, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { Router } from '@angular/router';

import { addIcons } from 'ionicons';
import {
  searchOutline, menuOutline, micOutline, optionsOutline,
  star, heart, heartOutline, bagHandle,
  home, compass, cart, cartOutline, person, gridOutline,
  chevronDownOutline, chevronUpOutline,
  flashOutline, trendingUpOutline, ribbonOutline, shirtOutline,
  bagOutline, watchOutline, footstepsOutline, diamondOutline,
  pricetagOutline, sparklesOutline, peopleOutline,
  womanOutline, manOutline, barbellOutline, sunnyOutline, flaskOutline,
  closeOutline, helpCircleOutline, logOutOutline, eyeOutline,
  arrowUpOutline, arrowDownOutline
} from 'ionicons/icons';

import { Data, Category, Product } from '../data';
import { SearchPipe } from '../search-pipe';
import { NavbarComponent } from '../navbar/navbar.component';

@Component({
  selector: 'app-explore1',
  templateUrl: './explore1.page.html',
  styleUrls: ['./explore1.page.scss'],
  standalone: true,
  imports: [CommonModule, FormsModule, IonContent, IonIcon, SearchPipe, NavbarComponent],
  schemas: [NO_ERRORS_SCHEMA]
})
export class Explore1Page implements OnInit {

  constructor(private router: Router, public data: Data) {
    // Register all icons so they can be used in the HTML template
    addIcons({
      searchOutline, menuOutline, micOutline, optionsOutline,
      star, heart, heartOutline, bagHandle,
      home, compass, cart, cartOutline, person, gridOutline,
      chevronDownOutline, chevronUpOutline,
      flashOutline, trendingUpOutline, ribbonOutline, shirtOutline,
      bagOutline, watchOutline, footstepsOutline, diamondOutline,
      pricetagOutline, sparklesOutline, peopleOutline,
      womanOutline, manOutline, barbellOutline, sunnyOutline, flaskOutline,
      closeOutline, helpCircleOutline, logOutOutline, eyeOutline,
      arrowUpOutline, arrowDownOutline
    });
  }

  // Runs once when the page loads
  ngOnInit() {
    this.buildFilteredProducts();
  }

  // ─────────────────────────────────────────────
  // SIDE MENU
  // ─────────────────────────────────────────────

  menuOpen = false; // Is the side menu currently open?

  openMenu() {
    this.menuOpen = true;
  }

  closeMenu() {
    this.menuOpen = false;
  }

  // Navigate to a route (page path) if one is provided
  navigate(route: string | null) {
    if (route) {
      this.router.navigate([route]);
    }
  }

  // ─────────────────────────────────────────────
  // UI STATES
  // ─────────────────────────────────────────────

  @ViewChild(IonContent, { static: false }) content!: IonContent;

  isScrolled  = false; // True when the user has scrolled down past 50px
  searchQuery = '';    // Text the user typed in the search bar
  catExpanded = false; // True when the full category list is shown
  filterOpen  = false; // True when the filter panel is open

  toggleCatExpanded() {
    this.catExpanded = !this.catExpanded;
    if (this.catExpanded) {
      this.content.scrollToTop(250);
    }
  }

  openFilter() {
    this.filterOpen = true;
  }

  closeFilter() {
    this.filterOpen = false;
  }

  // ─────────────────────────────────────────────
  // CATEGORIES
  // ─────────────────────────────────────────────

  // Returns the list of categories from the shared data service
  get categories(): Category[] {
    return this.data.categories;
  }

  activeCat = 1; // ID of the currently selected category

  get activeCatLabel(): string {
    return this.data.categories.find(c => c.id === this.activeCat)?.label ?? 'All';
  }

  setActiveCat(id: number) {
    this.activeCat = id;
    this.buildFilteredProducts();

    // If categories were expanded, collapse them after a short delay
    if (this.catExpanded) {
      setTimeout(() => {
        this.catExpanded = false;
      }, 280);
    }
  }

  // ─────────────────────────────────────────────
  // FILTER OPTIONS (read from data service)
  // ─────────────────────────────────────────────

  get sortOptions()   { return this.data.sortOptions; }
  get priceOptions()  { return this.data.priceOptions; }
  get ratingOptions() { return this.data.ratingOptions; }
  get badgeOptions()  { return this.data.badgeOptions; }

  // Currently selected filter values
  sortBy       = 'Popular'; // How to sort the products
  priceFilter  = '';        // Price range key (e.g. 'u50', '50-100')
  ratingFilter = 0;         // Minimum star rating (0 means no filter)
  badgeFilter  = '';        // Badge type (e.g. 'NEW', 'SALE')

  setSortBy(value: string)       { this.sortBy = value; }
  setPriceFilter(value: string)  { this.priceFilter = value; }
  setRatingFilter(value: number) { this.ratingFilter = value; }
  setBadgeFilter(value: string)  { this.badgeFilter = value; }

  // Returns how many filters are currently active (used to show a badge count)
  get activeFilterCount(): number {
    let count = 0;
    if (this.sortBy !== 'Popular') count++;
    if (this.priceFilter !== '')   count++;
    if (this.ratingFilter > 0)     count++;
    if (this.badgeFilter !== '')   count++;
    if (this.activeCat !== 1)      count++;
    return count;
  }

  // Returns the human-readable label for a price filter key
  getPriceLabel(key: string): string {
    const found = this.data.priceOptions.find(option => option.key === key);
    return found ? found.label : key;
  }

  // Resets all filters back to their defaults
  resetFilters() {
    this.sortBy       = 'Popular';
    this.priceFilter  = '';
    this.ratingFilter = 0;
    this.badgeFilter  = '';
    this.searchQuery  = '';
    this.activeCat    = 1;
    this.buildFilteredProducts();
  }

  // Applies the selected filters and closes the filter panel
  applyFilters() {
    this.filterOpen = false;
    this.buildFilteredProducts();
  }

  // ─────────────────────────────────────────────
  // PRODUCTS
  // ─────────────────────────────────────────────

  filteredProducts: Product[] = []; // The list of products shown on screen

  // Filters and sorts products based on the current filter settings
  private buildFilteredProducts() {
    const selectedCategoryLabel = this.activeCatLabel;

    let results = this.data.allProducts.filter(product => {

      if (selectedCategoryLabel !== 'All' && product.category !== selectedCategoryLabel) {
        return false;
      }

      // Filter by price range
      if (this.priceFilter === 'u50'     && product.price >= 50)                             return false;
      if (this.priceFilter === '50-100'  && (product.price < 50  || product.price > 100))    return false;
      if (this.priceFilter === '100-200' && (product.price < 100 || product.price > 200))    return false;
      if (this.priceFilter === 'o200'    && product.price <= 200)                            return false;

      // Filter by minimum rating
      if (this.ratingFilter > 0 && product.rating < this.ratingFilter) return false;

      // Filter by badge (e.g. NEW, SALE)
      if (this.badgeFilter !== '' && product.badge !== this.badgeFilter) return false;

      return true; // Product passed all filters
    });

    // Sort the filtered list
    if (this.sortBy === 'Price ↑') {
      results = [...results].sort((a, b) => a.price - b.price);
    } else if (this.sortBy === 'Price ↓') {
      results = [...results].sort((a, b) => b.price - a.price);
    } else if (this.sortBy === 'Rating') {
      results = [...results].sort((a, b) => b.rating - a.rating);
    } else if (this.sortBy === 'Newest') {
      results = [...results].sort((a, b) => {
        const aIsNew = a.badge === 'NEW' ? 1 : 0;
        const bIsNew = b.badge === 'NEW' ? 1 : 0;
        return bIsNew - aIsNew;
      });
    } else if (this.sortBy === 'A → Z') {
      results = [...results].sort((a, b) => a.name.localeCompare(b.name));
    } else if (this.sortBy === 'Z → A') {
      results = [...results].sort((a, b) => b.name.localeCompare(a.name));
    }

    this.filteredProducts = results;
  }

  // ─────────────────────────────────────────────
  // FAVOURITES
  // ─────────────────────────────────────────────

  toggleFav(product: Product) {
    product.faved = !product.faved;
    if (product.faved) {
      this.data.favourites.update(arr => [...arr, product]);
    } else {
      this.data.favourites.update(arr => arr.filter(p => p !== product));
    }
    this.data.saveFavourites();
  }

  // ─────────────────────────────────────────────
  // CART
  // ─────────────────────────────────────────────

  isInCart(product: Product): boolean {
    return this.data.cartItems().some(item => item.name === product.name);
  }

  toggleCart(product: Product, event?: MouseEvent) {
    const indexInCart = this.data.cartItems().findIndex(item => item.name === product.name);

    if (indexInCart === -1) {
      this.data.cartItems.update(arr => [...arr, {
        name: product.name, brand: product.brand, image: product.image,
        price: product.price, oldPrice: product.oldPrice, qty: 1,
        size: 'M', color: 'Default', badge: product.badge, removing: false
      }]);
      if (event) this.animateToCart(product, event);
    } else {
      this.data.cartItems.update(arr => arr.filter((_, i) => i !== indexInCart));
    }
    this.data.saveCart();
  }

  // Plays a flying-image animation from the product card to the cart icon
  private animateToCart(product: Product, event: MouseEvent) {
    const cardElement   = (event.target as HTMLElement).closest('.product-card');
    const imageWrapper  = cardElement?.querySelector('.card-img-wrap') as HTMLElement;
    const imageElement  = cardElement?.querySelector('.card-img-wrap img') as HTMLImageElement;
    const cartButton    = cardElement?.querySelector('.card-cart-btn') as HTMLElement;
    const cartIcon      = cartButton?.querySelector('ion-icon') as HTMLElement;

    // Make the card image bounce
    if (imageWrapper) {
      imageWrapper.classList.add('jumping');
      setTimeout(() => imageWrapper.classList.remove('jumping'), 700);
    }

    if (!imageElement || !cartIcon) return;

    // Get screen positions of the product image and the cart icon
    const imageRect    = imageElement.getBoundingClientRect();
    const cartIconRect = cartIcon.getBoundingClientRect();

    // Create a copy of the image that will fly to the cart
    const flyingImage = document.createElement('img');
    flyingImage.src = product.image;

    // Style the flying image to start at the product's position
    Object.assign(flyingImage.style, {
      position:      'fixed',
      left:          imageRect.left + 'px',
      top:           imageRect.top  + 'px',
      width:         imageRect.width + 'px',
      height:        imageRect.height + 'px',
      borderRadius:  '14px',
      zIndex:        '99999',
      pointerEvents: 'none',
      transition:    'all 0.95s cubic-bezier(0.25, 0.46, 0.45, 0.94)',
      objectFit:     'cover',
      opacity:       '1',
      transform:     'scale(1)',
    });

    document.body.appendChild(flyingImage);

    // On the next two animation frames, move the image to the cart icon
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const centerX = cartIconRect.left + cartIconRect.width  / 2 - 18;
      const centerY = cartIconRect.top  + cartIconRect.height / 2 - 18;

      Object.assign(flyingImage.style, {
        left:         centerX + 'px',
        top:          centerY + 'px',
        width:        '36px',
        height:       '36px',
        opacity:      '0',
        transform:    'scale(0.2)',
        borderRadius: '50%',
      });
    }));

    // After the image lands, show ripple rings and a "+1" badge
    setTimeout(() => {
      const updatedCartRect = cartIcon.getBoundingClientRect();
      const centerX = updatedCartRect.left + updatedCartRect.width  / 2;
      const centerY = updatedCartRect.top  + updatedCartRect.height / 2;

      // Create 2 expanding ripple rings
      for (let i = 0; i < 2; i++) {
        const ring = document.createElement('div');

        Object.assign(ring.style, {
          position:      'fixed',
          left:          centerX + 'px',
          top:           centerY + 'px',
          width:         '10px',
          height:        '10px',
          borderRadius:  '50%',
          border:        '2.5px solid rgba(3,54,61,0.75)',
          zIndex:        '99998',
          pointerEvents: 'none',
        });

        document.body.appendChild(ring);

        ring.animate([
          { transform: 'translate(-50%,-50%) scale(0)', opacity: '1' },
          { transform: 'translate(-50%,-50%) scale(5)', opacity: '0' },
        ], { duration: 520, delay: i * 110, easing: 'ease-out', fill: 'forwards' });

        setTimeout(() => ring.remove(), 650 + i * 110);
      }

      // Create the floating "+1" badge
      const badge = document.createElement('div');
      badge.textContent = '+1';

      Object.assign(badge.style, {
        position:      'fixed',
        left:          centerX + 'px',
        top:           (centerY - 10) + 'px',
        transform:     'translateX(-50%)',
        fontSize:      '13px',
        fontWeight:    '900',
        color:         '#ffffff',
        zIndex:        '99999',
        pointerEvents: 'none',
        background:    'linear-gradient(135deg,#03363D,#325F64)',
        padding:       '2px 7px',
        borderRadius:  '20px',
        boxShadow:     '0 3px 10px rgba(3,54,61,0.55)',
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

    // Remove the flying image after the animation ends
    setTimeout(() => flyingImage.remove(), 1050);
  }

 
  goToProduct(product: Product) {
    const productIndex = this.data.allProducts.indexOf(product);
    this.router.navigate(['/shoes'], { queryParams: { product: productIndex } });
  }

  getDiscount(price: number, oldPrice: number): number {
    return Math.round((1 - price / oldPrice) * 100);
  }

  // Called when the user scrolls — updates isScrolled and collapses categories if needed
  onScroll(event: any) {
    const scrollTop = event.detail.scrollTop;
    this.isScrolled = scrollTop > 50;

    if (scrollTop > 50 && this.catExpanded) {
      this.catExpanded = false;
    }
  }

  // Runs just before the page becomes visible (resets nav state to avoid flicker)
  ionViewWillEnter() {
    // Apply category from home page tap (state cleared after reading so back-nav doesn't re-apply)
    const catId = (history.state as any)?.activeCat;
    if (typeof catId === 'number') {
      this.setActiveCat(catId);
      history.replaceState({}, '');
    }
  }

}
