import { Component, AfterViewInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { Router } from '@angular/router';
import { Data, TrackingStep } from '../data';

declare const L: any;
import { addIcons } from 'ionicons';
import {
  checkmarkCircle,
  ellipseOutline,
  carOutline,
  bagCheckOutline,
  cogOutline,
  homeOutline,
  copyOutline,
  storefrontOutline,
  arrowBackOutline,
  locationOutline,
} from 'ionicons/icons';

@Component({
  selector: 'app-track-order',
  templateUrl: './track-order.page.html',
  styleUrls: ['./track-order.page.scss'],
  standalone: true,
  imports: [IonContent, IonIcon, CommonModule],
})
export class TrackOrderPage implements AfterViewInit {

  isScrolled = false;

  get orderId()       { return this.data.orderId; }
  get trackingNum()   { return this.data.trackingNum; }
  get carrier()       { return this.data.carrier; }
  get estimatedDate() { return this.data.estimatedDate; }
  get steps(): TrackingStep[] { return this.data.trackingSteps; }

  get activeStep(): number {
    return this.data.trackingSteps.findIndex(s => s.active);
  }

  constructor(private router: Router, private data: Data) {
    addIcons({
      checkmarkCircle,
      ellipseOutline,
      carOutline,
      bagCheckOutline,
      cogOutline,
      homeOutline,
      copyOutline,
      storefrontOutline,
      arrowBackOutline,
      locationOutline,
    });
  }

  ngAfterViewInit() {
    // small delay lets the view finish rendering before Leaflet measures the div
    setTimeout(() => {
      const map = L.map('trackMap', {
        zoomControl:       false,
        attributionControl: false,  // removes copyright text
        dragging:          false,
        scrollWheelZoom:   false,
        doubleClickZoom:   false,
        touchZoom:         false,
      }).setView(this.data.mapCoords, 14);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
      }).addTo(map);
    }, 150);
  }

  onScroll(event: any) {
    this.isScrolled = event.detail.scrollTop > 10;
  }

  continueShopping() {
    window.history.back();
  }

  copyTracking() {
    navigator.clipboard?.writeText(this.trackingNum).catch(() => {});
  }
}
