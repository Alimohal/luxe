import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent } from '@ionic/angular/standalone';

@Component({
  selector: 'app-practice',
  templateUrl: './practice.page.html',
  styleUrls: ['./practice.page.scss'],
  standalone: true,
  imports: [IonContent, CommonModule, FormsModule]
})
export class PracticePage implements OnInit {

  alertButtons = ['Action'];
  isToastOpen = false;
  private toastTimer: any;

  constructor() { }

  ngOnInit() { }

  showToast() {
    this.isToastOpen = true;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.isToastOpen = false, 3000);
  }

}