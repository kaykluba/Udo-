import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'org.purplecrip.udo',
  appName: 'Udo Sanctuary',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      launchShowDuration: 900,
      backgroundColor: '#13112E',
      showSpinner: false,
    },
    StatusBar: {
      style: 'DEFAULT',
      overlaysWebView: false,
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_udo',
      iconColor: '#5E4CE6',
    },
  },
};

export default config;
