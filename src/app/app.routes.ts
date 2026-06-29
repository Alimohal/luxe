import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'splash',
    pathMatch: 'full',
  },
  {
    path: 'home',
    loadComponent: () => import('./home/home.page').then((m) => m.HomePage),
  },
  {
    path: 'splash',
    loadComponent: () => import('./splash/splash.page').then(m => m.SplashPage)
  },
  {
    path: 'sign-in',
    loadComponent: () => import('./sign-in/sign-in.page').then(m => m.SignInPage)
  },
  {
    path: 'sign-up',
    loadComponent: () => import('./sign-up/sign-up.page').then(m => m.SignUpPage)
  },
  {
    path: 'nav',
    loadComponent: () => import('./nav/nav.page').then(m => m.NavPage)
  },
  {
    path: 'home1',
    loadComponent: () => import('./home1/home1.page').then(m => m.Home1Page)
  },
  {
    path: 'explore1',
    loadComponent: () => import('./explore1/explore1.page').then(m => m.Explore1Page)
  },
  {
    path: 'favt',
    loadComponent: () => import('./favt/favt.page').then(m => m.FavtPage)
  },
  {
    path: 'cart',
    loadComponent: () => import('./cart/cart.page').then(m => m.CartPage)
  },
  {
    path: 'profile',
    loadComponent: () => import('./profile/profile.page').then(m => m.ProfilePage)
  },
  {
    path: 'product',
    loadComponent: () => import('./product/product.page').then(m => m.ProductPage)
  },
  {
    path: 'shoes',
    loadComponent: () => import('./shoes/shoes.page').then(m => m.ShoesPage)
  },
  {
    path: 'checkout',
    loadComponent: () => import('./checkout/checkout.page').then(m => m.CheckoutPage)
  },
  {
    path: 'payment',
    loadComponent: () => import('./payment/payment.page').then(m => m.PaymentPage)
  },
  {
    path: 'order',
    loadComponent: () => import('./order/order.page').then(m => m.OrderPage)
  },
  {
    path: 'track-order',
    loadComponent: () => import('./track-order/track-order.page').then(m => m.TrackOrderPage)
  },
  {
    path: 'order-status',
    loadComponent: () => import('./order-status/order-status.page').then(m => m.OrderStatusPage)
  },
  {
    path: 'practice',
    loadComponent: () => import('./practice/practice.page').then( m => m.PracticePage)
  },
  {
    path: 'linkedin-callback',
    loadComponent: () => import('./linkedin-callback/linkedin-callback.page').then(m => m.LinkedInCallbackPage)
  },
  {
    path: 'grid',
    loadComponent: () => import('./grid/grid.page').then( m => m.GridPage)
  },
  {
    path: 'chat',
    loadComponent: () => import('./chat/chat.page').then(m => m.ChatPage)
  },
];
