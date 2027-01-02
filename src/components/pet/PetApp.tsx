import { h } from 'preact';
import { useState, useEffect, useRef, useCallback } from 'preact/hooks';
import { actions } from 'astro:actions';
import confetti from 'canvas-confetti';
import { LucideLoader2, LucideTrophy, LucideCoins } from 'lucide-preact';
import { playSound, STREAMER_WARS_SOUNDS } from '@/consts/Sounds';
import { petToast } from '@/utils/petToast';
import type { BlobMood } from '@/utils/petBlobLottie';
import type { PetGameName } from '@/services/pet';
import PetBlobLottie from './PetBlobLottie';
import PetHUD from './PetHUD';
import PetStage from './PetStage';
import PetDock from './PetDock';
import PetStore from './PetStore';
import PetMissionsModal from './PetMissionsModal';
import PetArcadeModal from './PetArcadeModal';
import AdoptPet from './AdoptPet';
import PetHatchIntro from './PetHatchIntro';
import PetMemorial from './PetMemorial';
import type { BlobAppearance } from '@/utils/petBlobLottie';
import CitrusRainGame, { type MinigameSubmitSummary } from './games/CitrusRainGame';
import SaltoJumpGame from './games/SaltoJumpGame';
import RitmoSaltanoGame from './games/RitmoSaltanoGame';
import type {
  FloatingPopup,
  InventoryEntry,
  PetDailyState,
  PetData,
  PetHouseData,
  PetPersonalBests,
} from './types';
import './pet-game.css';

type ActiveOverlay = 'none' | 'store' | 'arcade' | 'missions' | 'game-citrus' | 'game-jump' | 'game-ritmo';

interface PetAppProps {
  /** True cuando la página se sirve dentro de la Discord Activity (cookie puente válida). */
  isActivity?: boolean;
}

export default function PetApp({ isActivity = false }: PetAppProps = {}) {
  const [pet, setPet] = useState<PetData | null>(null);
  const [coins, setCoins] = useState(0);
  const [inventory, setInventory] = useState<InventoryEntry[]>([]);
  const [house, setHouse] = useState<PetHouseData | null>(null);
  const [daily, setDaily] = useState<PetDailyState | null>(null);
  const [personalBests, setPersonalBests] = useState<PetPersonalBests>({ citrus: 0, jump: 0, ritmo: 0 });
  const [loading, setLoading] = useState(true);
  const [overlay, setOverlay] = useState<ActiveOverlay>('none');
  const [performing, setPerforming] = useState<string | null>(null);
  const [showFoodTray, setShowFoodTray] = useState(false);
  const [isEatingDrag, setIsEatingDrag] = useState(false);
  const [isCleaningMode, setIsCleaningMode] = useState(false);
  const [cleaningProgress, setCleaningProgress] = useState(0);
  const [tempMood, setTempMood] = useState<BlobMood | null>(null);
  const [popups, setPopups] = useState<FloatingPopup[]>([]);
  const [claimingMissionId, setClaimingMissionId] = useState<string | null>(null);
  const [claimingChest, setClaimingChest] = useState(false);
  const [discharging, setDischarging] = useState(false);
  const [levelUpModal, setLevelUpModal] = useState<{ level: number; coins: number } | null>(null);
  const [hatching, setHatching] = useState<{ name: string; appearance: Partial<BlobAppearance> } | null>(null);
  const [muted, setMuted] = useState(() => {
    try {
      return localStorage.getItem('pet_muted') === '1';
    } catch {
      return false;
    }
  });

  const petRef = useRef<HTMLDivElement>(null);
  const popupIdRef = useRef(1);
  const moodTimeoutRef = useRef<ReturnType<typeof setTimeout>>();
  const mouthSoundPlayedRef = useRef(false);
  const cleaningDoneRef = useRef(false);

  const sfx = useCallback(
    (sound: string, volume = 0.45) => {
      if (!muted) playSound({ sound, volume });
    },
    [muted]
  );

  const toggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('pet_muted', next ? '1' : '0');
      } catch {}
      return next;
    });
  };

  const addPopup = (text: string, color: string, x = 50, y = 30) => {
    const id = popupIdRef.current++;
    setPopups((prev) => [...prev.slice(-6), { id, text, color, x: x + (Math.random() - 0.5) * 20, y }]);
    setTimeout(() => {
      setPopups((prev) => prev.filter((p) => p.id !== id));
    }, 1200);
  };

  const flashMood = (mood: BlobMood, durationMs = 2200) => {
    setTempMood(mood);
    if (moodTimeoutRef.current) clearTimeout(moodTimeoutRef.current);
    moodTimeoutRef.current = setTimeout(() => setTempMood(null), durationMs);
  };

  const handleXpResult = (xpResult?: { leveledUp?: boolean; level?: number; levelUpCoins?: number; xpAdded?: number }) => {
    if (!xpResult) return;
    if (xpResult.xpAdded) {
      addPopup(`+${xpResult.xpAdded} XP`, '#c084fc', 58, 26);
    }
    if (xpResult.leveledUp && xpResult.level) {
      setLevelUpModal({ level: xpResult.level, coins: xpResult.levelUpCoins || 0 });
      flashMood('festejo', 4000);
      sfx(STREAMER_WARS_SOUNDS.RULETA_LOCA_GANAR, 0.5);
      confetti({
        particleCount: 100,
        spread: 85,
        origin: { y: 0.5 },
        colors: ['#9146ff', '#b4cd02', '#e5be6a', '#ff4f8b', '#7dd3fc'],
      });
    }
  };

  const loadOverview = useCallback(async (showSpinner = true) => {
    try {
      if (showSpinner) setLoading(true);
      const { data, error } = await actions.pet.getOverview();
      if (error) throw new Error(error.message);
      if (data) {
        setPet(data.pet as PetData | null);
        setCoins(data.coins ?? 0);
        setInventory((data.inventory as InventoryEntry[]) || []);
        setHouse((data.house as PetHouseData) || null);
        setDaily((data.daily as PetDailyState) || null);
        setPersonalBests((data.personalBests as PetPersonalBests) || { citrus: 0, jump: 0, ritmo: 0 });
      }
    } catch (err: any) {
      console.error('Error loading pet overview:', err);
      petToast.error(err.message || 'No se pudo cargar tu mascota');
    } finally {
      if (showSpinner) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview(true);
    return () => {
      if (moodTimeoutRef.current) clearTimeout(moodTimeoutRef.current);
    };
  }, [loadOverview]);

  // Greet on first visit
  useEffect(() => {
    if (pet && !pet.isHospitalized && !pet.sleepingSince && !tempMood) {
      flashMood('saludo', 2600);
    }
  }, [pet?.id]);

  // Derived base mood
  const getBaseMood = (): BlobMood => {
    if (!pet) return 'saludo';
    if (pet.isHospitalized) return 'enfermo';
    if (pet.sleepingSince) return 'siesta';
    if (isEatingDrag) return 'sorpresa';
    if (isCleaningMode) return 'banando';
    if (pet.currentStats.hunger < 25) return 'hambriento';
    if (pet.currentStats.happiness < 25 || pet.currentStats.hygiene < 20) return 'llanto';
    return 'idle';
  };

  const currentMood: BlobMood = pet?.isHospitalized
    ? 'enfermo'
    : tempMood || getBaseMood();

  // Actions
  const handlePetTap = async () => {
    if (!pet || pet.isHospitalized) return;
    if (pet.sleepingSince) {
      petToast.info(`Shhh… ${pet.name} está durmiendo la siesta.`, '💤');
      return;
    }

    flashMood('enamorado', 2200);
    addPopup('💜', '#ff4f8b', 50, 28);
    sfx(STREAMER_WARS_SOUNDS.CUTE_NOTIFICATION, 0.25);

    try {
      const { data } = await actions.pet.petInteraction();
      if (data?.rewarded) {
        addPopup('+8 Ánimo', '#b4cd02', 42, 34);
        handleXpResult(data.xpResult);
        if (data.newStats) {
          setPet((p) => (p ? { ...p, currentStats: data.newStats, careStreak: data.careStreak ?? p.careStreak } : p));
        }
        if (data.missions) {
          setDaily((d) => (d ? { ...d, missions: data.missions } : d));
        }
      }
    } catch {
      // ignore soft interaction error
    }
  };

  const handleClaimDailyGift = async () => {
    if (!pet || !pet.hasDailyGift) return;
    try {
      setPerforming('gift');
      const { data, error } = await actions.pet.claimDailyGift();
      if (error) throw new Error(error.message);
      if (data?.success) {
        flashMood('festejo', 3000);
        sfx(STREAMER_WARS_SOUNDS.RULETA_LOCA_GANAR, 0.45);
        confetti({
          particleCount: 70,
          spread: 65,
          origin: { y: 0.5 },
          colors: ['#e5be6a', '#b4cd02', '#9146ff'],
        });
        addPopup(`+${data.coins} SC`, '#facc15', 50, 22);
        petToast.reward(
          `¡Regalo diario! +${data.coins} SC y 1 ${data.foodItem.icon} ${data.foodItem.name}`,
          '🎁'
        );
        handleXpResult(data.xpResult);
        await loadOverview(false);
      }
    } catch (err: any) {
      petToast.error(err.message || 'No se pudo reclamar el regalo');
    } finally {
      setPerforming(null);
    }
  };

  const handleFeed = async (itemId: number) => {
    if (!pet || performing) return;
    try {
      setPerforming('feed');
      flashMood('comiendo', 2200);
      sfx(STREAMER_WARS_SOUNDS.PET_EAT, 0.5);
      const { data, error } = await actions.pet.feedPet({ itemId });
      if (error) throw new Error(error.message);
      if (data?.success) {
        addPopup(`+Hambre`, '#fb923c', 45, 28);
        handleXpResult(data.xpResult);
        petToast.success(`¡${pet.name} disfrutó su ${data.itemName}!`, '😋');
        await loadOverview(false);
      }
    } catch (err: any) {
      petToast.error(err.message || 'No se pudo alimentar');
    } finally {
      setPerforming(null);
    }
  };

  const handleToggleClean = () => {
    if (isCleaningMode) {
      setIsCleaningMode(false);
      setCleaningProgress(0);
      cleaningDoneRef.current = false;
    } else {
      setShowFoodTray(false);
      setIsCleaningMode(true);
      setCleaningProgress(0);
      cleaningDoneRef.current = false;
      petToast.info('¡Arrastrá y frotá el jabón sobre tu Blob!', '🧼');
    }
  };

  const handleSoapDrag = (_e: any, info: any) => {
    if (!petRef.current || cleaningDoneRef.current) return;
    const rect = petRef.current.getBoundingClientRect();
    const pad = 45;
    if (
      info.point.x >= rect.left - pad &&
      info.point.x <= rect.right + pad &&
      info.point.y >= rect.top - pad &&
      info.point.y <= rect.bottom + pad
    ) {
      const dist = Math.hypot(info.delta.x, info.delta.y);
      if (dist < 0.6) return;
      setCleaningProgress((prev) => {
        const next = Math.min(100, prev + Math.min(dist * 0.16, 2.2));
        if (Math.floor(next / 25) > Math.floor(prev / 25) && next < 100) {
          addPopup('🫧', '#7dd3fc', 35 + Math.random() * 30, 35);
          sfx(STREAMER_WARS_SOUNDS.PET_SHOWER, 0.2);
        }
        if (next >= 100 && !cleaningDoneRef.current) {
          cleaningDoneRef.current = true;
          completeCleaning();
        }
        return next;
      });
    }
  };

  const completeCleaning = async () => {
    setIsCleaningMode(false);
    setCleaningProgress(0);
    try {
      setPerforming('clean');
      flashMood('festejo', 2200);
      sfx(STREAMER_WARS_SOUNDS.PET_SHOWER, 0.45);
      const { data, error } = await actions.pet.cleanPet();
      if (error) throw new Error(error.message);
      if (data?.success) {
        addPopup('+40 Higiene', '#7dd3fc', 44, 30);
        handleXpResult(data.xpResult);
        petToast.success(`¡${pet?.name} quedó reluciente!`, '✨');
        await loadOverview(false);
      }
    } catch (err: any) {
      petToast.error(err.message || 'No se pudo completar el baño');
    } finally {
      setPerforming(null);
      cleaningDoneRef.current = false;
    }
  };

  const handleToggleSleep = async () => {
    if (!pet || performing) return;
    setShowFoodTray(false);
    setIsCleaningMode(false);
    try {
      setPerforming('sleep');
      if (pet.sleepingSince) {
        const { data, error } = await actions.pet.wakePet();
        if (error) throw new Error(error.message);
        if (data?.success) {
          sfx(STREAMER_WARS_SOUNDS.PET_AWAKE, 0.45);
          flashMood('saludo', 2200);
          petToast.success(`¡Buenos días, ${pet.name}!`, '☀️');
          await loadOverview(false);
        }
      } else {
        const { data, error } = await actions.pet.putPetToSleep();
        if (error) throw new Error(error.message);
        if (data?.success) {
          sfx(STREAMER_WARS_SOUNDS.PET_SLEEP, 0.35);
          petToast.info(`${pet.name} se fue a dormir. Recupera +32 energía/h.`, '💤');
          await loadOverview(false);
        }
      }
    } catch (err: any) {
      petToast.error(err.message || 'Error al cambiar estado de sueño');
    } finally {
      setPerforming(null);
    }
  };

  const handleDischarge = async (mode: 'free' | 'instant') => {
    try {
      setDischarging(true);
      const { data, error } = await actions.pet.dischargeFromHospital({ mode });
      if (error) throw new Error(error.message);
      if (data?.success) {
        flashMood('festejo', 3200);
        sfx(STREAMER_WARS_SOUNDS.RULETA_LOCA_GANAR, 0.45);
        confetti({
          particleCount: 75,
          spread: 70,
          origin: { y: 0.5 },
          colors: ['#7dd3fc', '#b4cd02', '#9146ff'],
        });
        petToast.success(`¡${pet?.name} recibió el alta y ya está de vuelta en casa!`, '🏥');
        handleXpResult(data.xpResult);
        await loadOverview(false);
      }
    } catch (err: any) {
      petToast.error(err.message || 'No se pudo dar el alta');
    } finally {
      setDischarging(false);
    }
  };

  const handleFarewell = async () => {
    if (!confirm(`¿Seguro que querés despedirte de ${pet?.name}? Esta acción no se puede deshacer.`)) return;
    try {
      setLoading(true);
      const { data, error } = await actions.pet.buryPet();
      if (error) throw new Error(error.message);
      if (data?.success) {
        petToast.info('Te despediste de tu mascota.');
        await loadOverview(true);
      }
    } catch (err: any) {
      petToast.error(err.message || 'Error al despedirse');
      setLoading(false);
    }
  };

  const handleClaimMission = async (missionId: string) => {
    try {
      setClaimingMissionId(missionId);
      const { data, error } = await actions.pet.claimMission({ missionId });
      if (error) throw new Error(error.message);
      if (data?.success) {
        sfx(STREAMER_WARS_SOUNDS.SIMON_SAYS_CORRECT, 0.45);
        petToast.reward(`Misión completada: +${data.coins} SC`, '🎯');
        handleXpResult(data.xpResult);
        await loadOverview(false);
      }
    } catch (err: any) {
      petToast.error(err.message || 'No se pudo cobrar la misión');
    } finally {
      setClaimingMissionId(null);
    }
  };

  const handleClaimChest = async () => {
    try {
      setClaimingChest(true);
      const { data, error } = await actions.pet.claimDailyChest();
      if (error) throw new Error(error.message);
      if (data?.success) {
        sfx(STREAMER_WARS_SOUNDS.RULETA_LOCA_GANAR, 0.5);
        confetti({
          particleCount: 95,
          spread: 80,
          origin: { y: 0.55 },
          colors: ['#e5be6a', '#b4cd02', '#9146ff', '#ff4f8b'],
        });
        petToast.reward(
          `Cofre abierto: +${data.coins} SC y 1 ${data.foodItem.icon} ${data.foodItem.name}`,
          '🏆'
        );
        handleXpResult(data.xpResult);
        await loadOverview(false);
      }
    } catch (err: any) {
      petToast.error(err.message || 'No se pudo abrir el cofre');
    } finally {
      setClaimingChest(false);
    }
  };

  const handleFinishGame =
    (gameName: PetGameName) =>
    async (score: number, durationMs: number): Promise<MinigameSubmitSummary | null> => {
      try {
        const { data, error } = await actions.pet.submitMinigameScore({
          gameName,
          score,
          durationMs,
        });
        if (error || !data?.success) return null;

        await loadOverview(false);
        if (data.xpResult?.leveledUp) {
          setLevelUpModal({
            level: data.xpResult.level,
            coins: data.xpResult.levelUpCoins || 0,
          });
        }
        return {
          coinsEarned: data.coinsEarned,
          xpAdded: data.xpResult?.xpAdded ?? 0,
          isNewRecord: data.isNewRecord,
          previousBest: data.previousBest,
          capReached: data.capReached,
        };
      } catch (err) {
        console.error('Error submitting minigame score:', err);
        return null;
      }
    };

  if (loading) {
    return (
      <div className="pet-game-shell h-dvh w-full flex flex-col items-center justify-center gap-4">
        <LucideLoader2 className="animate-spin text-[#b4cd02]" size={44} />
        <p className="pet-font-display text-lg text-white/75">Cargando tu Blob Saltano…</p>
      </div>
    );
  }

  if (hatching) {
    return (
      <PetHatchIntro
        name={hatching.name}
        appearance={hatching.appearance}
        muted={muted}
        onComplete={() => {
          setHatching(null);
          flashMood('saludo', 2600);
        }}
      />
    );
  }

  if (!pet) {
    return (
      <AdoptPet
        isActivity={isActivity}
        onPetCreated={(created) => {
          // Arranca el huevo abriéndose de inmediato y carga la mascota en segundo plano sin recargar
          setHatching(created);
          loadOverview(false);
        }}
      />
    );
  }

  if (pet.isDead) {
    return <PetMemorial pet={pet} onAdoptNew={handleFarewell} adopting={loading} />;
  }

  const unclaimedMissionsCount = daily
    ? daily.missions.filter((m) => m.progress >= m.target && !m.claimed).length +
      (daily.missions.every((m) => m.progress >= m.target) && !daily.chestClaimed ? 1 : 0)
    : 0;

  return (
    <div className="pet-game-shell h-dvh w-full flex flex-col relative overflow-hidden">
      <PetHUD
        pet={pet}
        coins={coins}
        muted={muted}
        isActivity={isActivity}
        onToggleMute={toggleMute}
      />

      <PetStage
        pet={pet}
        house={house}
        mood={currentMood}
        isEatingDrag={isEatingDrag}
        isCleaningMode={isCleaningMode}
        cleaningProgress={cleaningProgress}
        popups={popups}
        petRef={petRef}
        onPetTap={handlePetTap}
        onClaimDailyGift={handleClaimDailyGift}
        onDischarge={handleDischarge}
        discharging={discharging}
        onOpenFarewell={handleFarewell}
      />

      <PetDock
        pet={pet}
        inventory={inventory}
        performing={performing}
        isCleaningMode={isCleaningMode}
        showFoodTray={showFoodTray}
        unclaimedMissionsCount={unclaimedMissionsCount}
        petRef={petRef}
        onToggleFoodTray={() => {
          setIsCleaningMode(false);
          setShowFoodTray((v) => !v);
        }}
        onFeed={handleFeed}
        onEatDragStart={() => {
          mouthSoundPlayedRef.current = false;
          setIsEatingDrag(true);
        }}
        onEatDragEnd={() => setIsEatingDrag(false)}
        onMouthProximity={() => {
          if (!mouthSoundPlayedRef.current) {
            mouthSoundPlayedRef.current = true;
            sfx(STREAMER_WARS_SOUNDS.PET_MOUTH_OPEN, 0.4);
          }
        }}
        onToggleClean={handleToggleClean}
        onSoapDrag={handleSoapDrag}
        onOpenArcade={() => {
          setShowFoodTray(false);
          setIsCleaningMode(false);
          setOverlay('arcade');
        }}
        onToggleSleep={handleToggleSleep}
        onOpenMissions={() => {
          setShowFoodTray(false);
          setOverlay('missions');
        }}
        onOpenStore={() => {
          setShowFoodTray(false);
          setOverlay('store');
        }}
      />

      {/* Store & Wardrobe Modal */}
      {overlay === 'store' && (
        <PetStore
          pet={pet}
          house={house}
          inventory={inventory}
          coins={coins}
          muted={muted}
          onRefresh={() => loadOverview(false)}
          onBalanceChange={setCoins}
          onClose={() => setOverlay('none')}
        />
      )}

      {/* Daily Missions Modal */}
      {overlay === 'missions' && daily && (
        <PetMissionsModal
          daily={daily}
          claimingId={claimingMissionId}
          claimingChest={claimingChest}
          onClaimMission={handleClaimMission}
          onClaimChest={handleClaimChest}
          onClose={() => setOverlay('none')}
        />
      )}

      {/* Arcade Hub Modal */}
      {overlay === 'arcade' && (
        <PetArcadeModal
          daily={daily}
          personalBests={personalBests}
          onSelectGame={(game) => setOverlay(`game-${game}` as ActiveOverlay)}
          onClose={() => setOverlay('none')}
        />
      )}

      {/* Minigames */}
      {overlay === 'game-citrus' && (
        <CitrusRainGame
          appearance={pet.appearance}
          personalBest={personalBests.citrus}
          muted={muted}
          onFinishRun={handleFinishGame('citrus')}
          onClose={() => setOverlay('none')}
        />
      )}

      {overlay === 'game-jump' && (
        <SaltoJumpGame
          appearance={pet.appearance}
          personalBest={personalBests.jump}
          muted={muted}
          onFinishRun={handleFinishGame('jump')}
          onClose={() => setOverlay('none')}
        />
      )}

      {overlay === 'game-ritmo' && (
        <RitmoSaltanoGame
          appearance={pet.appearance}
          personalBest={personalBests.ritmo}
          muted={muted}
          onFinishRun={handleFinishGame('ritmo')}
          onClose={() => setOverlay('none')}
        />
      )}

      {/* Level Up Celebration Modal */}
      {levelUpModal && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
          onClick={() => setLevelUpModal(null)}
        >
          <div
            className="pet-glass w-full max-w-xs rounded-[32px] p-6 text-center space-y-4 border border-[#b4cd02]/50"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto w-32 h-32">
              <PetBlobLottie mood="festejo" appearance={pet.appearance} className="w-full h-full" />
            </div>
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-[#b4cd02]/20 text-[#d8f347]">
                <LucideTrophy size={13} /> ¡Subiste de nivel!
              </div>
              <h2 className="pet-font-display font-bold text-4xl text-white">
                Nivel {levelUpModal.level}
              </h2>
              {levelUpModal.coins > 0 && (
                <div className="inline-flex items-center gap-1.5 text-amber-300 font-bold text-lg mt-1">
                  <LucideCoins size={18} /> +{levelUpModal.coins} SC
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setLevelUpModal(null)}
              className="pet-btn-tactile w-full py-3 rounded-2xl bg-[#b4cd02] text-[#101a02] pet-font-display font-bold text-base shadow-[0_4px_0_#7e9100]"
            >
              ¡Genial!
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
