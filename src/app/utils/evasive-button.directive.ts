import { Directive, ElementRef, Input, OnChanges, OnDestroy, Renderer2, SimpleChanges } from '@angular/core';

// Looks like a completely normal, clickable button at rest - full width,
// normal cursor, no disabled styling - even while [appEvasive] (the form
// being incomplete) is true. The moment the pointer gets near it (or
// presses it), it shrinks and starts darting away unpredictably, adding
// `.btn-evasive` to itself and `.dodging` to its parent (the
// `.btn-dodge-zone`) to claim the room it needs to roam. It only ever
// moves in direct response to the pointer actually moving (or pressing) -
// it stands still the instant the pointer stops, even if still nearby -
// and gives up, settling back to the normal button, once the pointer
// stays away for a bit or the form becomes valid.
@Directive({
  selector: '[appEvasive]',
  standalone: true,
})
export class EvasiveButtonDirective implements OnChanges, OnDestroy {
  @Input('appEvasive') active = false;

  private engaged = false;
  private offsetX = 0;
  private offsetY = 0;
  private lastDodge = 0;
  private lastNear = 0;
  private lastPointerX = -9999;
  private lastPointerY = -9999;
  private giveUpTimer: ReturnType<typeof setInterval> | null = null;

  private readonly engageReach = 50;
  private readonly chaseRadius = 140;
  private readonly giveUpDelay = 600;
  private readonly moveCooldownMs = 110;
  private readonly giveUpCheckMs = 230;

  private readonly onMove = (e: PointerEvent) => this.handlePointer(e, false);
  private readonly onDown = (e: PointerEvent) => this.handlePointer(e, true);

  constructor(private el: ElementRef<HTMLElement>, private renderer: Renderer2) {
    document.addEventListener('pointermove', this.onMove, { passive: true });
    this.el.nativeElement.addEventListener('pointerdown', this.onDown, { passive: true });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['active'] && !this.active) this.settle();
  }

  ngOnDestroy(): void {
    document.removeEventListener('pointermove', this.onMove);
    this.el.nativeElement.removeEventListener('pointerdown', this.onDown);
    this.stopGiveUpWatcher();
  }

  private handlePointer(event: PointerEvent, isPress: boolean): void {
    this.lastPointerX = event.clientX;
    this.lastPointerY = event.clientY;
    if (!this.active) return;

    const rect = this.el.nativeElement.getBoundingClientRect();
    const dist = Math.hypot(
      event.clientX - (rect.left + rect.width / 2),
      event.clientY - (rect.top + rect.height / 2),
    );

    if (!this.engaged) {
      const halfDiag = Math.hypot(rect.width, rect.height) / 2;
      if (isPress || dist <= halfDiag + this.engageReach) this.engage(event.clientX, event.clientY);
      return;
    }

    if (!isPress && dist >= this.chaseRadius) return;

    this.lastNear = Date.now();
    const now = Date.now();
    if (!isPress && now - this.lastDodge < this.moveCooldownMs) return;
    this.lastDodge = now;
    this.dodge(event.clientX, event.clientY);
  }

  private engage(pointerX: number, pointerY: number): void {
    this.engaged = true;
    this.lastNear = Date.now();
    this.renderer.addClass(this.el.nativeElement, 'btn-evasive');
    const zone = this.el.nativeElement.parentElement;
    if (zone) this.renderer.addClass(zone, 'dodging');
    this.dodge(pointerX, pointerY);
    this.startGiveUpWatcher();
  }

  // Doesn't move anything on its own - it only watches whether the pointer
  // is still within chaseRadius (so a motionless-but-nearby pointer keeps
  // resetting the clock, not triggering a give-up) versus genuinely gone
  // for a while, in which case it settles back to the normal button.
  private startGiveUpWatcher(): void {
    if (this.giveUpTimer) return;
    this.giveUpTimer = setInterval(() => {
      const rect = this.el.nativeElement.getBoundingClientRect();
      const dist = Math.hypot(
        this.lastPointerX - (rect.left + rect.width / 2),
        this.lastPointerY - (rect.top + rect.height / 2),
      );
      if (dist < this.chaseRadius) {
        this.lastNear = Date.now();
      } else if (Date.now() - this.lastNear > this.giveUpDelay) {
        this.settle();
      }
    }, this.giveUpCheckMs);
  }

  private stopGiveUpWatcher(): void {
    if (this.giveUpTimer) {
      clearInterval(this.giveUpTimer);
      this.giveUpTimer = null;
    }
  }

  // Always plotted fresh from the button's static anchor point (not the
  // previous offset), so a run of dodges can never pin it into a corner
  // the way accumulating-and-clamping a delta would.
  private dodge(pointerX: number, pointerY: number): void {
    const zone = this.el.nativeElement.parentElement;
    if (!zone) return;

    const btnRect = this.el.nativeElement.getBoundingClientRect();
    const anchorX = btnRect.left + btnRect.width / 2 - this.offsetX;
    const anchorY = btnRect.top + btnRect.height / 2 - this.offsetY;

    const zoneRect = zone.getBoundingClientRect();
    const maxX = Math.max(0, (zoneRect.width - btnRect.width) / 2 - 4);
    const maxY = Math.max(0, (zoneRect.height - btnRect.height) / 2 - 4);
    if (maxX === 0 && maxY === 0) return;

    const angle = Math.atan2(anchorY - pointerY, anchorX - pointerX) + (Math.random() - 0.5) * 1.6;
    const radiusFrac = 0.55 + Math.random() * 0.45;

    this.offsetX = Math.cos(angle) * maxX * radiusFrac;
    this.offsetY = Math.sin(angle) * maxY * radiusFrac;
    this.apply();
  }

  private settle(): void {
    this.engaged = false;
    this.stopGiveUpWatcher();
    this.offsetX = 0;
    this.offsetY = 0;
    this.renderer.removeClass(this.el.nativeElement, 'btn-evasive');
    const zone = this.el.nativeElement.parentElement;
    if (zone) this.renderer.removeClass(zone, 'dodging');
    this.apply();
  }

  private apply(): void {
    if (this.offsetX === 0 && this.offsetY === 0) {
      this.renderer.removeStyle(this.el.nativeElement, 'transform');
    } else {
      this.renderer.setStyle(this.el.nativeElement, 'transform', `translate(${this.offsetX}px, ${this.offsetY}px)`);
    }
  }
}
