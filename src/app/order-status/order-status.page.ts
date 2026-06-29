import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { Router } from '@angular/router';
import { Data, Order, OrderStatus as TabType } from '../data';
import { addIcons } from 'ionicons';
import {
  arrowBackOutline, bagHandle, optionsOutline,
  timeOutline, checkmarkCircleOutline, cartOutline,
  star, locationOutline, refreshOutline, starOutline,
  closeCircleOutline, alertCircleOutline, receiptOutline,
  banOutline, refreshCircleOutline, compassOutline,
  bagHandleOutline, pricetagOutline, heartOutline,
  documentTextOutline, downloadOutline, gridOutline,
  home, compass, heart, cart, person,
} from 'ionicons/icons';
import { Capacitor } from '@capacitor/core';
import { jsPDF } from 'jspdf';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import * as XLSX from 'xlsx';

@Component({
  selector: 'app-order-status',
  templateUrl: './order-status.page.html',
  styleUrls: ['./order-status.page.scss'],
  standalone: true,
  imports: [IonContent, IonIcon, CommonModule],
})
export class OrderStatusPage {

  activeTab: TabType = 'pending';
  orders: Order[] = [];

  get currentOrders(): Order[] {
    return this.orders.filter(o => o.status === this.activeTab);
  }

  get emptyIcon(): string {
    return this.activeTab === 'pending'   ? 'time-outline'
         : this.activeTab === 'delivered' ? 'checkmark-circle-outline'
         : 'close-circle-outline';
  }

  get emptyColor(): string {
    return this.activeTab === 'pending'   ? '#f5a623'
         : this.activeTab === 'delivered' ? '#11998e'
         : '#ea5455';
  }

  get emptyTitle(): string {
    return this.activeTab === 'pending'   ? 'No pending orders'
         : this.activeTab === 'delivered' ? 'No deliveries yet'
         : 'Nothing cancelled';
  }

  get emptySub(): string {
    return this.activeTab === 'pending'   ? 'Place an order and track it right here'
         : this.activeTab === 'delivered' ? 'Completed orders will show up here'
         : 'Cancelled orders will appear here';
  }

  get emptyCtaLabel(): string {
    return this.activeTab === 'pending' ? 'Start Shopping' : 'Browse Products';
  }

  goShop() { this.router.navigate(['/home1']); }

  setTab(tab: TabType) { this.activeTab = tab; }

  statusIcon(s: TabType): string {
    return s === 'pending'   ? 'time-outline'
         : s === 'delivered' ? 'checkmark-circle-outline'
         : 'close-circle-outline';
  }

  statusLabel(s: TabType): string {
    return s === 'pending' ? 'Pending' : s === 'delivered' ? 'Delivered' : 'Cancelled';
  }

  actionIcon(s: TabType): string {
    return s === 'delivered'  ? 'star-outline'
         : s === 'cancelled'  ? 'refresh-circle-outline'
         : 'location-outline';
  }

  actionLabel(s: TabType): string {
    return s === 'delivered' ? 'Rate & Review' : s === 'cancelled' ? 'Re-order' : 'Track Order';
  }

  onAction(o: Order) {
    if (o.status === 'pending') this.router.navigate(['/track-order']);
  }

  markDelivered(o: Order) {
    o.status = 'delivered';
    this.data.saveOrders();
    this.activeTab = 'delivered';
  }

  openProduct(o: Order) {}

  // ── DELIVERED RECEIPT (interactive PDF) ─────────────────────────
  generatingReceipt = false;
  generatingExcel   = false;

  async exportToExcel() {
    if (this.generatingExcel) return;
    const delivered = this.orders.filter(o => o.status === 'delivered');
    if (!delivered.length) return;

    this.generatingExcel = true;
    try {
      const rows = delivered.map(o => ({
        'Order ID':      o.orderId ?? '-',
        'Product Name':  o.product.name,
        'Brand':         o.product.brand,
        'Price ($)':     o.product.price.toFixed(2),
        'Old Price ($)': o.product.oldPrice ? o.product.oldPrice.toFixed(2) : '-',
        'Discount (%)':  o.product.oldPrice ? this.getDiscount(o.product.price, o.product.oldPrice) + '%' : '-',
        'Rating':        o.product.rating ?? '-',
        'Reviews':       o.product.reviews ?? '-',
        'Date':          o.date,
        'Status':        'Delivered',
      }));

      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Delivered Orders');

      const fileName = `LUXE-Delivered-Orders-${Date.now()}.xlsx`;

      if (Capacitor.isNativePlatform()) {
        const base64 = XLSX.write(wb, { bookType: 'xlsx', type: 'base64' });
        const written = await Filesystem.writeFile({ path: fileName, data: base64, directory: Directory.Cache });
        await Share.share({ title: 'LUXE Delivered Orders', url: written.uri });
      } else {
        XLSX.writeFile(wb, fileName);
      }
    } catch (err) {
      console.error('Failed to generate Excel', err);
    } finally {
      this.generatingExcel = false;
    }
  }

  async generateDeliveredReceipt() {
    if (this.generatingReceipt) return;
    const delivered = this.orders.filter(o => o.status === 'delivered');
    if (!delivered.length) return;

    this.generatingReceipt = true;
    try {
      const doc = this.buildDeliveredReceiptPdf(delivered);
      const fileName = `LUXE-Delivered-Receipt-${Date.now()}.pdf`;

      if (Capacitor.isNativePlatform()) {
        const base64 = doc.output('datauristring').split('base64,')[1];
        const written = await Filesystem.writeFile({ path: fileName, data: base64, directory: Directory.Cache });
        await Share.share({ title: 'LUXE Delivered Items Receipt', url: written.uri });
      } else {
        doc.save(fileName);
      }

      // Archive: permanently remove delivered items now that the receipt has been issued
      this.data.orders = this.data.orders.filter(o => o.status !== 'delivered');
      this.data.saveOrders();
      this.orders = this.data.orders;
    } catch (err) {
      console.error('Failed to generate delivered receipt PDF', err);
    } finally {
      this.generatingReceipt = false;
    }
  }

  // Draws a small filled 5-point star — the standard PDF font encoding has no ★ glyph,
  // so the rating symbol has to be drawn as vector strokes instead of text.
  private drawStar(doc: jsPDF, cx: number, cy: number, r: number): void {
    const inner = r * 0.45;
    const pts: [number, number][] = [];
    for (let i = 0; i < 10; i++) {
      const radius = i % 2 === 0 ? r : inner;
      const angle = -Math.PI / 2 + (i * Math.PI) / 5;
      pts.push([cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)]);
    }
    const deltas = pts.slice(1).map((p, i) => [p[0] - pts[i][0], p[1] - pts[i][1]]);
    doc.lines(deltas, pts[0][0], pts[0][1], [1, 1], 'F', true);
  }

  private buildDeliveredReceiptPdf(orders: Order[]): jsPDF {
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const pageWidth  = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 48;
    let y = 64;

    const rule = (yy: number) => { doc.setDrawColor(226, 232, 240); doc.line(margin, yy, pageWidth - margin, yy); };
    const ensureSpace = (need: number) => {
      if (y + need > pageHeight - 70) { doc.addPage(); y = 64; }
    };

    // ── Brand header ──────────────────────────────
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(24);
    doc.setTextColor(234, 84, 85);
    doc.text('LUXE', margin, y);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(100, 116, 139);
    doc.text('Delivered Items Receipt', pageWidth - margin, y, { align: 'right' });

    const today = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    doc.setFontSize(9);
    doc.text(`Generated ${today} · ${orders.length} item${orders.length !== 1 ? 's' : ''}`, pageWidth - margin, y + 14, { align: 'right' });

    y += 32;
    rule(y);
    y += 30;

    // ── Clickable contents / index — jumps to each item's detail block ──
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(26, 32, 44);
    doc.text('Contents', margin, y);

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(148, 163, 184);
    doc.text('(tap a title to jump to its details)', margin + 58, y);
    y += 20;

    const indexLinks: { page: number; x: number; y: number; w: number; h: number; refIndex: number }[] = [];

    orders.forEach((o, i) => {
      ensureSpace(22);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10.5);
      doc.setTextColor(79, 70, 229);
      const text = `${i + 1}.  ${o.product.name}`;
      doc.text(text, margin, y);
      indexLinks.push({ page: doc.getCurrentPageInfo().pageNumber, x: margin, y: y - 9, w: doc.getTextWidth(text), h: 13, refIndex: i });

      doc.setTextColor(100, 116, 139);
      doc.text(`#${(o.orderId ?? '').replace('#', '')}`, pageWidth - margin, y, { align: 'right' });
      y += 20;
    });

    y += 8;
    rule(y);
    y += 32;

    // ── Item detail sections (link destinations) ─────────────────
    const destinations: { page: number; y: number }[] = [];

    orders.forEach((o, i) => {
      ensureSpace(110);
      destinations[i] = { page: doc.getCurrentPageInfo().pageNumber, y: Math.max(0, y - 26) };

      // status chip — checkmark drawn as vector strokes (Unicode glyphs aren't in the standard PDF font encoding)
      doc.setFillColor(220, 252, 231);
      doc.roundedRect(margin, y - 14, 84, 20, 6, 6, 'F');
      doc.setDrawColor(22, 163, 74);
      doc.setLineWidth(1.3);
      doc.line(margin + 8,    y - 4.5, margin + 10.5, y - 2);
      doc.line(margin + 10.5, y - 2,   margin + 15,   y - 7);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(22, 163, 74);
      doc.text('DELIVERED', margin + 20, y);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.setTextColor(26, 32, 44);
      doc.text(o.product.name, margin + 96, y, { maxWidth: pageWidth - margin * 2 - 96 });

      y += 22;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(100, 116, 139);
      doc.text(`${o.product.brand}  ·  Order ${o.orderId ?? '-'}  ·  Delivered ${o.date}`, margin, y);

      y += 20;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.setTextColor(234, 84, 85);
      const priceText = `$${o.product.price.toFixed(2)}`;
      doc.text(priceText, margin, y);

      if (o.product.oldPrice) {
        const priceW = doc.getTextWidth(priceText);
        const oldText = `$${o.product.oldPrice.toFixed(2)}`;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        doc.setTextColor(148, 163, 184);
        doc.text(oldText, margin + priceW + 10, y);
        const oldW = doc.getTextWidth(oldText);
        doc.setDrawColor(148, 163, 184);
        doc.line(margin + priceW + 10, y - 3.5, margin + priceW + 10 + oldW, y - 3.5);
      }

      if (o.product.rating) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(100, 116, 139);
        const ratingText = `${o.product.rating}  ·  ${o.product.reviews} reviews`;
        const ratingW = doc.getTextWidth(ratingText);
        doc.setFillColor(245, 166, 35);
        this.drawStar(doc, pageWidth - margin - ratingW - 10, y - 3, 4.2);
        doc.text(ratingText, pageWidth - margin, y, { align: 'right' });
      }

      y += 24;
      rule(y);
      y += 30;
    });

    // ── Footer (rendered on the current/last page, before we hop pages to wire links) ──
    const lastPage = doc.getCurrentPageInfo().pageNumber;
    const footerY = pageHeight - 54;
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, footerY - 18, pageWidth - margin, footerY - 18);

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(148, 163, 184);
    doc.text('These items have been delivered and archived from your order history.', pageWidth / 2, footerY, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(79, 70, 229);
    const supportText = 'Need help with one of these orders? Email support@luxe.com';
    const supportW = doc.getTextWidth(supportText);
    const supportX = (pageWidth - supportW) / 2;
    doc.text(supportText, pageWidth / 2, footerY + 16, { align: 'center' });
    doc.link(supportX, footerY + 16 - 9, supportW, 12, { url: 'mailto:support@luxe.com?subject=Help%20with%20delivered%20order' });

    // ── Wire up the contents links to jump to each item's section ──
    // doc.link() annotates whichever page is "current", so hop to the page
    // that holds each index entry before registering its destination link.
    indexLinks.forEach(link => {
      const dest = destinations[link.refIndex];
      if (dest) {
        doc.setPage(link.page);
        doc.link(link.x, link.y, link.w, link.h, { pageNumber: dest.page, top: dest.y });
      }
    });
    doc.setPage(lastPage);

    return doc;
  }

  // ── CANCEL MODAL ────────────────────────────────────────────────
  cancelTarget: Order | null = null;
  selectedReason = '';

  get cancelReasons() { return this.data.cancelReasons; }

  openCancelModal(o: Order) {
    this.cancelTarget  = o;
    this.selectedReason = '';
  }

  closeCancelModal() {
    this.cancelTarget  = null;
    this.selectedReason = '';
  }

  selectReason(r: string) { this.selectedReason = r; }

  confirmCancel() {
    if (!this.selectedReason || !this.cancelTarget) return;
    this.cancelTarget.status = 'cancelled';
    this.data.saveOrders();
    this.closeCancelModal();
    this.activeTab = 'cancelled';
  }

  getDiscount(price: number, oldPrice: number): number {
    return Math.round(((oldPrice - price) / oldPrice) * 100);
  }

  goBack() { this.router.navigate(['/profile']); }

  // ── SCROLL ──────────────────────────────────────────────────────
  isScrolled = false;
  onScroll(event: any) { this.isScrolled = event.detail.scrollTop > 50; }

  // ── BOTTOM NAV ──────────────────────────────────────────────────
  activeIndex = 4;
  ringOn      = false;
  navMoving   = false;
  navDir      = 0;
  navSnap     = true;
  private waveTimer: any;
  private routeTimer: any;

  get navItems() { return this.data.navItems; }

  get activeIcon(): string { return this.navItems[this.activeIndex]?.icon ?? 'person'; }

  constructor(private router: Router, private data: Data) {
    this.orders = this.data.orders;
    addIcons({
      arrowBackOutline, bagHandle, optionsOutline,
      timeOutline, checkmarkCircleOutline, cartOutline,
      star, locationOutline, refreshOutline, starOutline,
      closeCircleOutline, alertCircleOutline, receiptOutline,
      banOutline, refreshCircleOutline, compassOutline,
      bagHandleOutline, pricetagOutline, heartOutline,
      documentTextOutline, downloadOutline, gridOutline,
      home, compass, heart, cart, person,
    });
  }

  setActive(index: number): void {
    if (index === this.activeIndex) return;
    this.navDir      = index > this.activeIndex ? 1 : -1;
    this.activeIndex = index;
    this.ringOn = false;
    setTimeout(() => { this.ringOn = true; }, 380);
    clearTimeout(this.waveTimer);
    clearTimeout(this.routeTimer);
    this.navMoving = true;
    this.waveTimer = setTimeout(() => { this.navMoving = false; this.navDir = 0; }, 400);
    const route = this.navItems[index]?.route;
    if (route) this.routeTimer = setTimeout(() => { this.router.navigate([route]); }, 220);
  }

  isActive(index: number): boolean { return this.activeIndex === index; }

  ionViewWillEnter(): void {
    this.orders = this.data.orders;
    this.activeTab = 'pending';
    this.navSnap = true; this.activeIndex = 4;
    this.ringOn = false; this.navMoving = false; this.navDir = 0;
    setTimeout(() => { this.navSnap = false; }, 50);
  }

  ionViewDidEnter(): void { setTimeout(() => { this.ringOn = true; }, 80); }
}
