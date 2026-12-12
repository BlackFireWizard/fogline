import { AnimatePresence } from 'framer-motion';
import { Monitor, Smartphone } from 'lucide-react';
import { useEffect, useRef } from 'react';
import FogParticles from './components/map/FogParticles';
import MapControls from './components/map/MapControls';
import MapView from './components/map/MapView';
import { BusyOverlay, MysteryPill, ReplayBanner } from './components/map/StatusOverlays';
import TrackingHUD from './components/map/TrackingHUD';
import WalkSimulatorPanel from './components/map/WalkSimulator';
import Celebrations from './components/modals/Celebrations';
import FogSheet from './components/modals/FogSheet';
import HeatSheet from './components/modals/HeatSheet';
import LayerPopover from './components/modals/LayerPopover';
import MapStyleSheet from './components/modals/MapStyleSheet';
import MysterySheet from './components/modals/MysterySheet';
import StreakModal from './components/modals/StreakModal';
import Toasts from './components/modals/Toasts';
import BottomNav from './components/navigation/BottomNav';
import TopBar from './components/navigation/TopBar';
import Onboarding from './components/onboarding/Onboarding';
import ActivitiesTab from './components/tabs/ActivitiesTab';
import FriendsTab from './components/tabs/FriendsTab';
import ProfileTab from './components/tabs/ProfileTab';
import TerritoryTab from './components/tabs/TerritoryTab';
import { controller } from './services/sessionController';
import { useAppStore } from './store/useAppStore';

function MainScreen() {
  const tab = useAppStore((s) => s.tab);
  return (
    <>
      <MapView />
      <FogParticles />
      <TopBar />
      <MysteryPill />
      <TrackingHUD />
      <ReplayBanner />
      <MapControls />
      <WalkSimulatorPanel />
      <AnimatePresence>
        {tab === 'activities' && <ActivitiesTab key="activities" />}
        {tab === 'territory' && <TerritoryTab key="territory" />}
        {tab === 'friends' && <FriendsTab key="friends" />}
        {tab === 'profile' && <ProfileTab key="profile" />}
      </AnimatePresence>
      <LayerPopover />
      <MapStyleSheet />
      <FogSheet />
      <HeatSheet />
      <StreakModal />
      <MysterySheet />
      <BottomNav />
      <BusyOverlay />
      <Celebrations />
    </>
  );
}

export default function App() {
  const onboarded = useAppStore((s) => s.onboarded);
  const frameMode = useAppStore((s) => s.settings.frameMode);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const setOnboarded = useAppStore((s) => s.setOnboarded);
  const demoRequested = useRef(false);

  useEffect(() => {
    if (!onboarded) return;
    let cancelled = false;
    void controller.init().then(async () => {
      if (cancelled) return;
      if (demoRequested.current) {
        demoRequested.current = false;
        if (useAppStore.getState().activities.length === 0) await controller.loadDemoData();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [onboarded]);

  const finish = (demo: boolean) => {
    demoRequested.current = demo;
    setOnboarded(true);
    if (!demo) useAppStore.getState().patchSimulator({ open: true });
  };

  const phone = frameMode === 'phone';

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-[radial-gradient(circle_at_50%_0%,#1A1D26_0%,#050608_60%)]">
      <div
        className={
          phone
            ? 'relative h-full w-full overflow-hidden bg-ink sm:h-[min(932px,calc(100%-48px))] sm:w-[430px] sm:rounded-[46px] sm:border sm:border-white/10 sm:shadow-[0_40px_120px_rgba(0,0,0,0.7),0_0_0_10px_#111318,0_0_0_11px_rgba(255,255,255,0.06)]'
            : 'relative h-full w-full overflow-hidden bg-ink'
        }
      >
        {onboarded ? <MainScreen /> : <Onboarding onFinish={finish} />}
        <Toasts />
      </div>
      <button
        onClick={() => updateSettings({ frameMode: phone ? 'full' : 'phone' })}
        className="glass fixed bottom-5 right-5 z-[100] hidden items-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold text-white/80 sm:flex"
      >
        {phone ? <Monitor size={15} /> : <Smartphone size={15} />}
        {phone ? 'Vollbild' : 'Smartphone-Rahmen'}
      </button>
    </div>
  );
}
