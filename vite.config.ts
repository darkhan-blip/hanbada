import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    target: 'esnext',
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'lucide-react'],
          'data-vocab-core': [
            './src/data/vocab/coreVerbs.ts',
            './src/data/vocab/spokenVerbsDaily.ts',
            './src/data/vocab/coreAdjectives.ts',
            './src/data/vocab/everydayBasics.ts',
          ],
          'data-vocab-spoken': [
            './src/data/vocab/spokenExpressions.ts',
            './src/data/vocab/homeObjects.ts',
            './src/data/vocab/peopleLife.ts',
            './src/data/vocab/lifeSocietyRealities.ts',
          ],
          'data-vocab-everyday': [
            './src/data/vocab/natureWeather.ts',
            './src/data/vocab/dailyFoodCity.ts',
            './src/data/vocab/shoppingKitchenEveryday.ts',
            './src/data/vocab/travelSportsHealth.ts',
            './src/data/vocab/daily.ts',
            './src/data/vocab/food.ts',
          ],
          'data-vocab-topik2': [
            './src/data/vocab/travel.ts',
            './src/data/vocab/workStudy.ts',
            './src/data/vocab/peopleEmotions.ts',
            './src/data/vocab/healthBody.ts',
            './src/data/vocab/cityShopping.ts',
            './src/data/vocab/societyCulture.ts',
            './src/data/vocab/adverbsConnectors.ts',
            './src/data/vocab/thinkingAcademic.ts',
            './src/data/vocab/idiomsExpressions.ts',
            './src/data/vocab/economyLawTech.ts',
            './src/data/vocabulary.ts',
          ],
          'data-curriculum': [
            './src/data/grammar.ts',
            './src/data/grammarAdvanced.ts',
            './src/data/grammarDrillsData.ts',
            './src/data/listening.ts',
            './src/data/writing.ts',
            './src/data/reading.ts',
          ],
        },
      },
    },
  },
});
