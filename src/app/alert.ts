import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Alert {
  readonly visible     = signal(false);
  readonly type        = signal<'error' | 'success' | 'confirm'>('error');
  readonly message     = signal('');
  readonly title       = signal('');
  readonly confirmText = signal('OK');
  readonly success     = signal(false);

  private onConfirmCb?: () => void;
  private onCancelCb?:  () => void;

  showError(message: string): void {
    this.message.set(message);
    this.type.set('error');
    this.success.set(false);
    this.title.set('');
    this.confirmText.set('OK');
    this.visible.set(true);
  }

  showSuccess(message: string): void {
    this.message.set(message);
    this.type.set('success');
    this.success.set(true);
    this.title.set('');
    this.confirmText.set('OK');
    this.visible.set(true);
  }

  showConfirm(
    title: string,
    message: string,
    confirmText: string,
    onConfirm: () => void,
    onCancel?: () => void
  ): void {
    this.title.set(title);
    this.message.set(message);
    this.confirmText.set(confirmText);
    this.type.set('confirm');
    this.success.set(false);
    this.onConfirmCb = onConfirm;
    this.onCancelCb  = onCancel;
    this.visible.set(true);
  }

  confirm(): void {
    this.visible.set(false);
    const cb = this.onConfirmCb;
     this.onConfirmCb = undefined;
    this.onCancelCb  = undefined;
    cb?.();
  }

  cancel(): void {
    this.visible.set(false);
    const cb = this.onCancelCb;
    this.onConfirmCb = undefined;
    this.onCancelCb  = undefined;
    cb?.();
  }

  close(): void {
    this.visible.set(false);
  }
}
