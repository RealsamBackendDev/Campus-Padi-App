import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.campuspadi.app',
  appName: 'CampusPadi',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
  },
}

export default config
