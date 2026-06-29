import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { Router } from '@angular/router';
import { Data } from '../data';
import { addIcons } from 'ionicons';
import {
  checkmarkOutline,
  carOutline,
  chatbubbleOutline,
  arrowForwardOutline,
} from 'ionicons/icons';

@Component({
  selector: 'app-order',
  templateUrl: './order.page.html',
  styleUrls: ['./order.page.scss'],
  standalone: true,
  imports: [IonContent, IonIcon, CommonModule, FormsModule],
})
export class OrderPage implements OnInit {

  get orderId()      { return this.data.orderId; }
  get orderDate()    { return this.data.orderDate; }
  get delivery()     { return this.data.orderDelivery; }
  get orderPreview() { return this.data.lastOrderItems.slice(0, 3); }
  get extraItems()   { return Math.max(0, this.data.lastOrderItems.length - 3); }

  constructor(private router: Router, private data: Data) {
    addIcons({ checkmarkOutline, carOutline, chatbubbleOutline, arrowForwardOutline });
  }

  ngOnInit() {}

  trackOrder() {
    this.router.navigate(['/order-status'], { replaceUrl: true });
  }

  continueShopping() {
    this.router.navigate(['/home1'], { replaceUrl: true });
  }

  openSupport() {
    console.log('Live support chat opened');
  }
}