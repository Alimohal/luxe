import { Component, OnInit, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { Router } from '@angular/router';
import { Data, CartItem, Address, ShippingMethod } from '../data';
import { addIcons } from 'ionicons';
import {
  arrowBackOutline, checkmarkOutline, addCircleOutline,
  locationOutline, pencilOutline, arrowForwardOutline,
  alertCircleOutline, homeOutline, briefcaseOutline,
  closeOutline, chevronDownOutline, bagHandle, bagHandleOutline,
  cartOutline, shieldCheckmarkOutline, pricetagOutline, cardOutline,
  removeOutline, addOutline, pricetag, checkmarkCircleOutline,
  trashOutline, flashOutline, rocketOutline, calendarOutline,
} from 'ionicons/icons';

@Component({
  selector: 'app-checkout',
  templateUrl: './checkout.page.html',
  styleUrls: ['./checkout.page.scss'],
  standalone: true,
  imports: [CommonModule, FormsModule, IonContent, IonIcon],
  schemas: [CUSTOM_ELEMENTS_SCHEMA]
})
export class CheckoutPage implements OnInit {

  constructor(private router: Router, private data: Data) {
    addIcons({
      arrowBackOutline, checkmarkOutline, addCircleOutline,
      locationOutline, pencilOutline, arrowForwardOutline,
      alertCircleOutline, homeOutline, briefcaseOutline,
      closeOutline, chevronDownOutline, bagHandle, bagHandleOutline,
      cartOutline, shieldCheckmarkOutline, pricetagOutline, cardOutline,
      removeOutline, addOutline, pricetag, checkmarkCircleOutline,
      trashOutline, flashOutline, rocketOutline, calendarOutline,
    });
  }

  ngOnInit() {
    this.addresses = this.loadAddresses();
  }

  private addrKey(): string {
    const email = localStorage.getItem('luxe-user-email') ?? 'guest';
    return `luxe-addresses-${email}`;
  }

  private loadAddresses(): Address[] {
    try { return JSON.parse(localStorage.getItem(this.addrKey()) ?? '[]'); }
    catch { return []; }
  }

  private saveAddresses(): void {
    localStorage.setItem(this.addrKey(), JSON.stringify(this.addresses));
  }

  // ─── Scroll ──────────────────────────────────────────────────
  isScrolled = false;
  onScroll(event: any) { this.isScrolled = event.detail.scrollTop > 10; }

  // ─── Stepper ─────────────────────────────────────────────────
  get steps()  { return this.data.checkoutSteps; }
  stepIcons    = ['cart-outline', 'location-outline', 'card-outline'];
  currentStep  = 2;
  goToStep(step: number) {
    if (step === 1) { this.router.navigate(['/cart']); return; }
    if (step < this.currentStep) this.currentStep = step;
  }

  // ─── Delivery Address ────────────────────────────────────────
  selectedAddress  = 0;
  addresses: Address[] = [];
  addrSheetOpen    = false;
  editingIndex: number | null = null;
  newlyAddedIndex: number | null = null;
  addrFormError    = '';
  newAddress = { type: 'Home', name: '', line1: '', line2: '' };

  selectAddress(i: number) { this.selectedAddress = i; }

  addAddress() {
    this.addrFormError = '';
    this.newAddress    = { type: 'Home', name: '', line1: '', line2: '' };
    this.editingIndex  = null;
    this.addrSheetOpen = true;
  }

  cancelAddressForm() { this.addrSheetOpen = false; this.addrFormError = ''; }

  saveNewAddress() {
    this.addrFormError = '';
    if (!this.newAddress.name.trim())  { this.addrFormError = 'Please enter your full name.'; return; }
    if (!this.newAddress.line1.trim()) { this.addrFormError = 'Please enter your street address.'; return; }
    if (!this.newAddress.line2.trim()) { this.addrFormError = 'Please enter city, state & ZIP.'; return; }
    if (this.editingIndex !== null) {
      this.addresses[this.editingIndex] = { ...this.newAddress };
      this.newlyAddedIndex = this.editingIndex;
    } else {
      this.addresses.push({ ...this.newAddress });
      this.selectedAddress = this.addresses.length - 1;
      this.newlyAddedIndex = this.addresses.length - 1;
    }
    this.saveAddresses();
    this.addrSheetOpen = false;
    setTimeout(() => { this.newlyAddedIndex = null; }, 700);
  }

  editAddress(index: number, event: Event) {
    event.stopPropagation();
    this.newAddress    = { ...this.addresses[index] };
    this.editingIndex  = index;
    this.addrFormError = '';
    this.addrSheetOpen = true;
  }

  // ─── Delete Address (inline confirm) ─────────────────────────
  confirmDeleteIndex: number | null = null;

  requestDeleteAddress(index: number, event: Event) {
    event.stopPropagation();
    this.confirmDeleteIndex = this.confirmDeleteIndex === index ? null : index;
  }
  cancelDeleteAddress(event: Event) {
    event.stopPropagation();
    this.confirmDeleteIndex = null;
  }
  deleteAddress(index: number, event: Event) {
    event.stopPropagation();
    this.addresses.splice(index, 1);
    this.confirmDeleteIndex = null;
    if (this.selectedAddress >= this.addresses.length) {
      this.selectedAddress = Math.max(0, this.addresses.length - 1);
    } else if (this.selectedAddress > index) {
      this.selectedAddress--;
    }
    this.saveAddresses();
  }

  // ─── Delivery Method ─────────────────────────────────────────
  get selectedMethod() { return this.data.selectedMethod; }
  get methods(): ShippingMethod[] { return this.data.shippingMethods; }
  methodIcons = ['bag-handle-outline', 'flash-outline', 'rocket-outline'];
  selectMethod(i: number) { this.data.selectedMethod = i; }
  estimateDelivery(i: number): string { return this.data.estimateDelivery(i); }

  // ─── Cart ────────────────────────────────────────────────────
  get cartItems(): CartItem[] { return this.data.cartItems(); }

  get progressPct(): number {
    return Math.round((this.currentStep / this.steps.length) * 100);
  }

  // ─── Order Summary / Promo Code ──────────────────────────────
  promoInput   = '';
  promoMsg     = '';
  promoSuccess = false;

  get appliedPromo() { return this.data.appliedPromo; }

  applyPromo() {
    const code  = this.promoInput.trim().toUpperCase();
    if (!code) {
      this.promoMsg = 'Please enter a promo code.';
      this.promoSuccess = false;
      return;
    }
    const promo = this.data.promoCodes.find(p => p.code === code);
    if (promo) {
      this.data.appliedPromo = promo;
      this.promoMsg     = promo.message;
      this.promoSuccess = true;
      this.promoInput   = '';
    } else {
      this.promoMsg     = 'Invalid promo code — try LUXE15';
      this.promoSuccess = false;
    }
  }

  removePromo() {
    this.data.appliedPromo = null;
    this.promoMsg     = '';
    this.promoSuccess = false;
    this.promoInput   = '';
  }

  get subtotal(): number {
    return this.data.cartItems().reduce((s, i) => s + i.price * i.qty, 0);
  }
  get shippingCost(): number { return this.methods[this.selectedMethod]?.price ?? 0; }
  get discount(): number {
    const promo = this.data.appliedPromo;
    return promo ? parseFloat((this.subtotal * promo.discount).toFixed(2)) : 0;
  }
  get total(): number {
    return parseFloat(Math.max(0, this.subtotal + this.shippingCost - this.discount).toFixed(2));
  }

  // ─── Navigation ──────────────────────────────────────────────
  checkoutError = '';

  goBack() { window.history.back(); }

  get canContinue(): boolean { return this.cartItems.length > 0; }

  continueToPayment() {
    this.checkoutError = '';
    if (!this.canContinue) {
      this.checkoutError = 'Add at least one product to your cart to continue.';
      return;
    }
    if (this.addresses.length === 0) {
      this.checkoutError = 'Please add a delivery address to continue.';
      return;
    }
    this.router.navigate(['/payment']);
  }
}
