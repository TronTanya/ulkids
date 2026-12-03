import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Capacitor sync/build writes into ios/android and was triggering full Vite reloads.
    watch: {
      ignored: ['**/android/**', '**/ios/**', '**/dist/**'],
    },
    fs: {
      deny: ['**/android/**', '**/ios/**'],
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    exclude: ['e2e/**', 'node_modules/**', 'dist/**'],
    setupFiles: ['src/test/setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'json-summary'],
      reportsDirectory: './coverage',
      include: [
        'src/game/**/*.ts',
        'src/education/**/*.ts',
        'src/services/payment/**/*.ts',
        'src/rewards/**/*.ts',
        'src/map/rewards.ts',
        'src/map/placeQuery.ts',
        'src/home/smilePayment.ts',
        'src/profile/purchases.ts',
        'src/ui/prefs.ts',
      ],
      exclude: [
        'src/**/*.{test,spec}.{ts,tsx}',
        'src/game/__tests__/**',
        'src/test/**',
        'src/**/*.d.ts',
        // React hooks / room presentation — not pure business logic.
        'src/game/useGameState.ts',
        'src/game/usePetRoom.ts',
        'src/game/roomLayout.ts',
      ],
      thresholds: {
        // Critical business logic target ≥80%.
        lines: 80,
        functions: 80,
        statements: 80,
        branches: 70,
      },
    },
  },
})
