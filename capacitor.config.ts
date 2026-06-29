import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'io.ionic.starter',
  appName: 'LUXE',
  webDir: 'www',
  plugins: {
    SocialLogin: {
      google: {
        webClientId: '480887657768-5kkout8l2ktcr7vgi9knimcoebk3feam.apps.googleusercontent.com',
      },
      facebook: {
        appId: '2573281749740842',
        clientToken: 'cb222e74663fab77aa8ff81badc1cd66',
      },
    },
  },
};

export default config;
