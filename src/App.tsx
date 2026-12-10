import { useState } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './lib/queryClient';
import { AuthProvider } from './context/AuthContext';
import { RootNavigator } from './navigation/RootNavigator';
import { ScrollToTop } from './components/ui/ScrollToTop';
import { AlertModal } from './components/ui/AlertModal';
import { LogoutConfirmModal } from './components/ui/LogoutConfirmModal';
import { PwaInstallPrompt } from './components/ui/PwaInstallPrompt';
import { InAppNotificationToast } from './components/ui/InAppNotificationToast';
import { SplashScreen } from './components/ui/SplashScreen';
import { useDatabase } from './hooks/useDatabase';
import { useSync } from './hooks/useSync';
import { useWebNotifications } from './hooks/useWebNotifications';

function AppContent() {
  useDatabase();
  useSync();
  useWebNotifications();
  const [splashDone, setSplashDone] = useState(
    () => typeof window !== 'undefined' && window.location.pathname.startsWith('/qr'),
  );

  return (
    <>
      <div className="app-container">
        <RootNavigator />
      </div>
      <AlertModal />
      <LogoutConfirmModal />
      <PwaInstallPrompt />
      <InAppNotificationToast />
      {!splashDone && <SplashScreen onFinish={() => setSplashDone(true)} />}
    </>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ScrollToTop />
        <AuthProvider>
          <AppContent />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
