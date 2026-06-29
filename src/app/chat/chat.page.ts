import { Component, OnInit } from '@angular/core';
import { IonContent } from '@ionic/angular/standalone';
import { Router } from '@angular/router';
import { ChatThreadComponent } from './chat-thread/chat-thread.component';

// Full-screen route wrapper around <app-chat-thread> - used by regular
// users (their single conversation with "LUXE Support") and as the
// mobile/single-pane view when the admin taps a conversation in the Chat
// Support inbox.
@Component({
  selector: 'app-chat',
  templateUrl: './chat.page.html',
  styleUrls: ['./chat.page.scss'],
  standalone: true,
  imports: [IonContent, ChatThreadComponent],
})
export class ChatPage implements OnInit {

  otherUid: string | null = null;
  otherName = 'Unknown user';
  otherEmail: string | null = null;

  constructor(private router: Router) {}

  ngOnInit() {
    const state = history.state as any;
    this.otherUid   = state?.uid ?? null;
    this.otherName  = state?.displayName || state?.email || 'Unknown user';
    this.otherEmail = state?.email ?? null;
    history.replaceState({}, '');

    if (!this.otherUid) {
      this.router.navigate(['/profile']);
    }
  }

  goBack() {
    this.router.navigate(['/profile']);
  }
}
