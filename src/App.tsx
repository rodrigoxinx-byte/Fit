import { MotionConfig } from 'motion/react';
import { AppShell } from './components/AppShell';
import { AssistantView } from './components/AssistantView';
import { BarcodeScannerView } from './components/BarcodeScannerView';
import { ChallengesView } from './components/ChallengesView';
import { CommunityView } from './components/CommunityView';
import { CookingModeModal } from './components/CookingModeModal';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FavoritesView } from './components/FavoritesView';
import { FoodCompareView } from './components/FoodCompareView';
import { FoodLabView } from './components/FoodLabView';
import { FoodScannerView } from './components/FoodScannerView';
import { FridgeExpiryView } from './components/FridgeExpiryView';
import { HistoryView } from './components/HistoryView';
import { InsightsReportsView } from './components/InsightsReportsView';
import { LandingPage } from './components/LandingPage';
import { MealPlannerView } from './components/MealPlannerView';
import { PremiumView } from './components/PremiumView';
import { ProfileView } from './components/ProfileView';
import { RecipesView } from './components/RecipesView';
import { RestaurantView } from './components/RestaurantView';
import { ShoppingListView } from './components/ShoppingListView';
import { SmartMenuMemoryView } from './components/SmartMenuMemoryView';
import { StatisticsView } from './components/StatisticsView';
import { VoiceFoodView } from './components/VoiceFoodView';
import { WaterTrackerView } from './components/WaterTrackerView';
import { FitAIProvider, useFitAI } from './context/FitAIContext';

function FitAIRouter() {
  const { activeSection } = useFitAI();

  if (activeSection === 'landing') {
    return <LandingPage />;
  }

  return (
    <>
      <AppShell>
        {activeSection === 'dashboard' && <DashboardView />}
        {activeSection === 'scanner' && <FoodScannerView />}
        {(activeSection === 'diary' || activeSection === 'history') && <HistoryView />}
        {activeSection === 'planner' && <MealPlannerView />}
        {activeSection === 'assistant' && <AssistantView />}
        {activeSection === 'recipes' && <RecipesView />}
        {activeSection === 'shopping' && <ShoppingListView />}
        {activeSection === 'barcode' && <BarcodeScannerView />}
        {activeSection === 'water' && <WaterTrackerView />}
        {activeSection === 'compare' && <FoodCompareView />}
        {activeSection === 'favorites' && <FavoritesView />}
        {activeSection === 'statistics' && <StatisticsView />}
        {activeSection === 'premium' && <PremiumView />}
        {activeSection === 'profile' && <ProfileView />}
        {activeSection === 'fridge' && <FridgeExpiryView />}
        {activeSection === 'restaurant' && <RestaurantView />}
        {activeSection === 'lab' && <FoodLabView />}
        {activeSection === 'voice' && <VoiceFoodView />}
        {activeSection === 'challenges' && <ChallengesView />}
        {activeSection === 'community' && <CommunityView />}
        {activeSection === 'insights' && <InsightsReportsView />}
        {activeSection === 'menus' && <SmartMenuMemoryView />}
      </AppShell>
      <CookingModeModal />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <FitAIProvider>
          <FitAIRouter />
        </FitAIProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
