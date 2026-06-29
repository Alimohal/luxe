import { Component, OnInit, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { Router } from '@angular/router';
import { Data, CartItem, ShippingMethod } from '../data';
import { addIcons } from 'ionicons';
import {
  arrowBackOutline, checkmarkOutline, bagHandle, bagHandleOutline,
  cartOutline, cardOutline, walletOutline, carOutline, lockClosedOutline,
  helpCircleOutline, alertCircleOutline, shieldCheckmarkOutline,
  pricetagOutline, chevronDownOutline, closeOutline, pencilOutline,
  addCircleOutline, checkmarkCircleOutline, calendarOutline,
  flashOutline, cashOutline, logoGoogle, logoApple, logoPaypal,
  locationOutline, removeOutline, addOutline, pricetag, sparklesOutline,
  rocketOutline, personCircleOutline, eyeOutline, eyeOffOutline,
} from 'ionicons/icons';

@Component({
  selector: 'app-payment',
  templateUrl: './payment.page.html',
  styleUrls: ['./payment.page.scss'],
  standalone: true,
  imports: [IonContent, IonIcon, CommonModule, FormsModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA]
})
export class PaymentPage implements OnInit {

  constructor(private router: Router, private data: Data) {
    addIcons({
      arrowBackOutline, checkmarkOutline, bagHandle, bagHandleOutline,
      cartOutline, cardOutline, walletOutline, carOutline, lockClosedOutline,
      helpCircleOutline, alertCircleOutline, shieldCheckmarkOutline,
      pricetagOutline, chevronDownOutline, closeOutline, pencilOutline,
      addCircleOutline, checkmarkCircleOutline, calendarOutline,
      flashOutline, cashOutline, logoGoogle, logoApple, logoPaypal,
      locationOutline, removeOutline, addOutline, pricetag, sparklesOutline,
      rocketOutline, personCircleOutline, eyeOutline, eyeOffOutline,
    });
  }

  ngOnInit() {}

  // ─── Scroll ──────────────────────────────────────────────────
  isScrolled = false;
  onScroll(event: any) { this.isScrolled = event.detail.scrollTop > 10; }

  // ─── Stepper ─────────────────────────────────────────────────
  get steps()  { return this.data.checkoutSteps; }
  stepIcons    = ['cart-outline', 'location-outline', 'card-outline'];
  currentStep  = 3;

  // ─── Delivery Method (shared from checkout) ──────────────────
  get selectedMethod() { return this.data.selectedMethod; }
  get methods(): ShippingMethod[] { return this.data.shippingMethods; }
  methodIcons = ['bag-handle-outline', 'flash-outline', 'rocket-outline'];
  showMethodChange = false;
  selectMethod(i: number) { this.data.selectedMethod = i; }
  estimateDelivery(i: number): string { return this.data.estimateDelivery(i); }

  // ─── Cart ────────────────────────────────────────────────────
  get cartItems(): CartItem[] { return this.data.cartItems(); }

  // ─── Promo Code (carried over from Checkout) ────────────────
  promoInput   = '';
  promoMsg     = '';
  promoSuccess = false;

  get appliedPromo() { return this.data.appliedPromo; }

  applyPromo() {
    const code = this.promoInput.trim().toUpperCase();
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
  get shippingCost(): number { return this.data.shippingMethods[this.data.selectedMethod]?.price ?? 0; }
  get discount(): number {
    const promo = this.data.appliedPromo;
    return promo ? parseFloat((this.subtotal * promo.discount).toFixed(2)) : 0;
  }
  get total(): number {
    return parseFloat(Math.max(0, this.subtotal + this.shippingCost - this.discount).toFixed(2));
  }

  // ─── Payment Tabs ────────────────────────────────────────────
  activeTab: 'card' | 'wallet' | 'cod' = 'card';
  setTab(tab: 'card' | 'wallet' | 'cod') { this.activeTab = tab; this.clearErrors(); }

  // ─── Card ────────────────────────────────────────────────────
  cardNumber = '';
  cardHolder = '';
  expiry     = '';
  cvv        = '';
  showCvv    = false;
  cardFlipped = false;

  cardNumFocused    = false;
  cardHolderFocused = false;
  expiryFocused     = false;

  get validCardNum(): boolean    { return this.cardNumber.replace(/\s/g, '').length >= 16; }
  get validCardHolder(): boolean { return this.cardHolder.trim().length > 0; }
  get validExpiry(): boolean     { return this.expiry.length >= 5; }
  get validCvv(): boolean        { return this.cvv.length >= 3; }
  get filledFieldCount(): number {
    return [this.validCardNum, this.validCardHolder, this.validExpiry, this.validCvv].filter(v => v).length;
  }

  // ─── Live Card Preview ───────────────────────────────────────
  flipCard(flipped: boolean) { this.cardFlipped = flipped; }

  get cardBrand(): 'visa' | 'mastercard' | 'amex' | 'discover' | 'generic' {
    const num = this.cardNumber.replace(/\s/g, '');
    if (/^4/.test(num))                 return 'visa';
    if (/^(5[1-5]|2[2-7])/.test(num))   return 'mastercard';
    if (/^3[47]/.test(num))             return 'amex';
    if (/^6(?:011|5)/.test(num))        return 'discover';
    return 'generic';
  }

  get cardBrandLabel(): string {
    return { visa: 'VISA', mastercard: 'mastercard', amex: 'AMEX', discover: 'DISCOVER', generic: '' }[this.cardBrand];
  }

  get cardNumberDisplay(): string {
    const digits = this.cardNumber.replace(/\s/g, '').padEnd(16, '•');
    return (digits.match(/.{1,4}/g) ?? []).join('  ');
  }

  get cardHolderDisplay(): string {
    return this.cardHolder.trim() ? this.cardHolder.toUpperCase() : 'YOUR NAME';
  }

  get cardExpiryDisplay(): string {
    return this.expiry || 'MM/YY';
  }

  get cardCvvDisplay(): string {
    return this.cvv.padEnd(3, '•');
  }

  onCardNumInput(e: Event) {
    const el = e.target as HTMLInputElement;
    let v = el.value.replace(/\D/g, '').slice(0, 16);
    v = v.replace(/(.{4})/g, '$1 ').trim();
    this.cardNumber = el.value = v;
    this.cardNumErr = false; this.paymentError = '';
  }
  onCardHolderInput() { this.cardHolderErr = false; this.paymentError = ''; }
  onExpiryInput(e: Event) {
    const el = e.target as HTMLInputElement;
    let v = el.value.replace(/\D/g, '').slice(0, 4);
    if (v.length > 2) v = v.slice(0, 2) + '/' + v.slice(2);
    this.expiry = el.value = v;
    this.expiryErr = false; this.paymentError = '';
  }
  onCvvInput() { this.cvvErr = false; this.paymentError = ''; }

  // ─── Wallet ──────────────────────────────────────────────────
  walletOptions = [
    { id: 'gpay', name: 'Google Pay', icon: 'logo-google', pay: 'Pay' },
    { id: 'apay', name: 'Apple Pay',  icon: 'logo-apple',  pay: 'Pay' },
    { id: 'pp',   name: 'PayPal',     icon: 'logo-paypal', pay: ''    },
  ];

  selectedWallet: string | null = null;
  walletLinked   = false;
  walletLinking  = false;

  get walletLabel(): string {
    return this.walletOptions.find(w => w.id === this.selectedWallet)?.name ?? 'Wallet';
  }

  selectWallet(id: string) {
    if (this.walletLinked && this.selectedWallet !== id) this.walletLinked = false;
    this.selectedWallet = id;
    this.paymentError = '';
  }

  linkWallet() {
    if (!this.selectedWallet || this.walletLinking || this.walletLinked) return;
    this.walletLinking = true;
    setTimeout(() => { this.walletLinking = false; this.walletLinked = true; }, 1800);
  }

  unlinkWallet() { this.walletLinked = false; this.selectedWallet = null; }

  // ─── COD ─────────────────────────────────────────────────────
  codDelivery: 'standard' | 'express' = 'standard';
  codConfirmed = false;

  // ─── Errors ──────────────────────────────────────────────────
  paymentError  = '';
  cardNumErr    = false;
  cardHolderErr = false;
  expiryErr     = false;
  cvvErr        = false;

  clearErrors() {
    this.paymentError = '';
    this.cardNumErr = this.cardHolderErr = this.expiryErr = this.cvvErr = false;
  }

  // ─── Can Place ───────────────────────────────────────────────
  get canPlaceOrder(): boolean {
    if (this.activeTab === 'cod')    return this.codConfirmed;
    if (this.activeTab === 'wallet') return this.walletLinked;
    return (
      this.cardNumber.replace(/\s/g, '').length >= 16 &&
      this.cardHolder.trim().length > 0 &&
      this.expiry.length >= 5 &&
      this.cvv.length >= 3
    );
  }

  goBack() { window.history.back(); }

  placeOrder() {
    this.clearErrors();
    if (this.activeTab === 'wallet') {
      if (!this.selectedWallet) { this.paymentError = 'Please select a wallet to continue.'; return; }
      if (!this.walletLinked)   { this.paymentError = 'Please link your selected wallet to continue.'; return; }
    }
    if (this.activeTab === 'card') {
      let err = false;
      if (!this.cardNumber || this.cardNumber.replace(/\s/g, '').length < 16) { this.cardNumErr = true; err = true; }
      if (!this.cardHolder.trim())  { this.cardHolderErr = true; err = true; }
      if (!this.expiry || this.expiry.length < 5) { this.expiryErr = true; err = true; }
      if (!this.cvv || this.cvv.length < 3) { this.cvvErr = true; err = true; }
      if (err) { this.paymentError = 'Please fill in all card details to continue.'; return; }
    }
    this.data.placeOrder();
    this.router.navigate(['/order'], { replaceUrl: true });
  }
}
