// Ready for Capacitor mobile wrapping (Android APK/AAB & iOS IPA).
// Run: npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/ios
// Then: npx cap add android && npx cap add ios && npm run build && npx cap sync

const config = {
  appId: 'com.arsusolar.app',
  appName: 'ARSU SOLAR',
  webDir: 'dist',
  bundledWebRuntime: false,
  server: {
    androidScheme: 'https',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      backgroundColor: '#1c6c56',
      showSpinner: false,
    },
  },
};

export default config;
