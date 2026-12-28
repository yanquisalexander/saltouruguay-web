import { motion, AnimatePresence } from "motion/react";
import { createPortal } from "preact/compat";
import { CDN_PREFIX, playSound, playSoundWithReverb, STREAMER_WARS_SOUNDS } from "@/consts/Sounds";
import pusherClient from "@/services/pusher.client";
import { cloneElement, type JSX } from "preact";
import { useEffect, useState, useRef } from "preact/hooks";
import { INSTRUCTIONS_REGISTRY, type ScriptItem } from "./InmersiveInstructionsConst";
import type { Players } from "../admin/streamer-wars/Players";
import { PUSHER_CHANNELS, PUSHER_EVENTS } from "@/consts/pusher";
import { Typewriter } from "./cinematic/Typewriter";
import { Atmosphere } from "./cinematic/Atmosphere";
import { ProgressDots } from "./cinematic/ProgressDots";
import { CinematicTimer } from "./cinematic/CinematicTimer";
import { itemVariants, itemTransition } from "./cinematic/transitions";
import { MOOD_STYLES, type Mood } from "./cinematic/moods";
import { CornerBrackets, FilmOverlay, LetterboxBars } from "./cinematic/CinematicChrome";

interface InmersiveInstructionsProps {
  players?: Players[];
}

export const InmersiveInstructions = ({ players }: InmersiveInstructionsProps) => {
  const [activeScript, setActiveScript] = useState<ScriptItem[] | null>(null);
  const activeIdRef = useRef<string | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const timeoutRef = useRef<number | null>(null);
  const [exiting, setExiting] = useState(false);

  const totalDuration = activeScript
    ? activeScript.reduce((acc, item) => acc + item.duration, 0) / 1000
    : 0;

  // 1. PUSHER LISTENER
  useEffect(() => {
    const channel = pusherClient.subscribe(PUSHER_CHANNELS.GLOBAL);

    const handleInstructions = (data: { id: string }) => {
      console.log("Instrucción inmersiva recibida:", data.id);
      const script = INSTRUCTIONS_REGISTRY[data.id];

      if (script) {
        if (timeoutRef.current) clearTimeout(timeoutRef.current);

        script.forEach((item) => {
          if (item.audioPath) {
            const audio = new Audio(`${CDN_PREFIX}scripts/${item.audioPath}.mp3`);
            audio.preload = "auto";
          }
        });

        setActiveScript(script);
        activeIdRef.current = data.id;
        setCurrentIndex(0);
        setExiting(false);
        setIsVisible(true);
      } else {
        console.warn(`No se encontró script para el ID: ${data.id}`);
      }
    };

    channel.bind(PUSHER_EVENTS.INMERSIVE_INSTRUCTIONS, handleInstructions);

    return () => {
      channel.unbind(PUSHER_EVENTS.INMERSIVE_INSTRUCTIONS, handleInstructions);
    };
  }, []);

  // 2. PLAYBACK LOGIC
  useEffect(() => {
    if (!activeScript || !isVisible) return;

    const playItem = (index: number) => {
      if (index >= activeScript.length) {
        document.dispatchEvent(
          new CustomEvent("inmersive-instructions-ended", { detail: { id: activeIdRef.current } })
        );
        setIsVisible(false);
        return;
      }

      setCurrentIndex(index);
      const item = activeScript[index];

      if (item.audioPath) {
        const path = `scripts/${item.audioPath}`;
        if (item.omitReverb) {
          playSound({ sound: path, volume: item.volume || 1 });
        } else {
          playSoundWithReverb({ sound: path, volume: item.volume || 1 });
        }
      }

      if (item.execute) {
        item.execute();
      }

      timeoutRef.current = window.setTimeout(() => {
        playItem(index + 1);
      }, item.duration);
    };

    playSound({ sound: STREAMER_WARS_SOUNDS.NOTIFICATION, volume: 0.3 });
    playItem(0);

    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [activeScript]);

  const currentItem = isVisible && activeScript ? activeScript[currentIndex] : null;
  const mood: Mood = currentItem?.mood || "neutral";
  const moodStyle = MOOD_STYLES[mood];

  const renderComponent = () => {
    if (!currentItem?.component) return null;
    const el =
      typeof currentItem.component === "function"
        ? currentItem.component({ players })
        : currentItem.component;
    return cloneElement(el as JSX.Element, { key: currentIndex });
  };

  const handleExitComplete = () => {
    if (!isVisible) {
      setExiting(true);
    }
  };

  // Cleanup outside AnimatePresence to avoid state updates during exit
  useEffect(() => {
    if (exiting) {
      setActiveScript(null);
      setExiting(false);
    }
  }, [exiting]);

  return (
    <AnimatePresence onExitComplete={handleExitComplete}>
      {isVisible && activeScript && currentItem && createPortal(
        <motion.div
          key="inmersive-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5 }}
          className={`fixed inset-0 z-9000 transition-shadow duration-500 ${moodStyle.bg} ${moodStyle.glow}`}
        >
          {/* BACKGROUND ATMOSPHERE */}
          <FilmOverlay
            glowColor={
              mood === "danger"
                ? "rgba(239,68,68,0.1)"
                : mood === "warning"
                  ? "rgba(234,179,8,0.09)"
                  : "rgba(180,205,2,0.09)"
            }
            scanBeam={!currentItem.fullScreen}
            zIndex="z-0"
          />
          {currentItem.atmosphere && currentItem.atmosphere !== "none" && (
            <Atmosphere type={currentItem.atmosphere} />
          )}

          {/* VIEWFINDER CORNER BRACKETS & BRAND */}
          {!currentItem.fullScreen && (
            <>
              <CornerBrackets
                inset={currentItem.letterbox ? "inset-x-6 inset-y-20 md:inset-x-10 md:inset-y-28" : "inset-6 md:inset-10"}
                colorClass={mood === "danger" ? "border-red-500/35" : mood === "warning" ? "border-yellow-500/35" : "border-[#b4cd02]/35"}
                zIndex="z-30"
              />
              <div className="pointer-events-none fixed top-5 md:top-7 left-6 md:left-10 z-40 flex items-center gap-2.5 opacity-70">
                <span className="font-atomic italic text-base md:text-lg tracking-[0.18em] text-[#b4cd02]">
                  Guerra de Streamers
                </span>
              </div>
            </>
          )}

          {/* TIMER */}
          {totalDuration > 0 && <CinematicTimer totalSeconds={totalDuration} mood={mood} />}

          {/* LETTERBOX BARS */}
          {currentItem.letterbox && (
            <LetterboxBars size="lg" accent={!currentItem.fullScreen} zIndex="z-20" />
          )}

          {/* FULLSCREEN MODE */}
          {currentItem.fullScreen ? (
            <div className="relative z-10 size-full">
              {renderComponent()}
            </div>
          ) : (
            /* NORMAL LAYOUT */
            <div
              className={`relative z-10 flex min-h-dvh h-full w-full flex-col justify-center items-center ${
                currentItem.shake ? "animate-shake" : ""
              }`}
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={`step-${currentIndex}`}
                  variants={itemVariants[currentItem.transitionIn || "fade"]}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  transition={itemTransition}
                  className="flex flex-col items-center justify-center w-full"
                >
                  {/* CUSTOM COMPONENT */}
                  {currentItem?.component && (
                    <div className="min-h-[200px] flex items-center justify-center">
                      {renderComponent()}
                    </div>
                  )}

                  {/* TEXT WITH TYPEWRITER */}
                  {currentItem?.text && (
                    <div
                      className={`fixed ${currentItem.letterbox ? "bottom-24 md:bottom-32" : "bottom-16 md:bottom-20"} max-w-[92vw] md:max-w-3xl w-full mx-auto px-6 py-3.5 text-center bg-linear-to-r from-transparent via-black/80 to-transparent border-y ${
                        mood === "danger"
                          ? "border-red-500/35"
                          : mood === "warning"
                            ? "border-yellow-500/35"
                            : "border-[#b4cd02]/30"
                      }`}
                    >
                      {currentItem.textAnimation === "none" ? (
                        <p
                          className="font-mono text-center text-white text-base md:text-lg leading-relaxed tracking-wide"
                          style={{ textShadow: "0 2px 12px rgba(0,0,0,0.95)" }}
                        >
                          {currentItem.text}
                        </p>
                      ) : (
                        <Typewriter
                          text={currentItem.text}
                          speed={currentItem.typewriterSpeed || 35}
                        />
                      )}
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          )}

          {/* PROGRESS DOTS */}
          <ProgressDots
            total={activeScript.length}
            current={currentIndex}
            activeClass={moodStyle.progressActive}
            pastClass={moodStyle.progressPast}
            futureClass={moodStyle.progressFuture}
          />

          {/* SHAKE KEYFRAMES */}
          {currentItem.shake && (
            <style>{`
              @keyframes shake {
                0%, 100% { transform: translateX(0); }
                10% { transform: translateX(-4px) rotate(-0.5deg); }
                20% { transform: translateX(4px) rotate(0.5deg); }
                30% { transform: translateX(-3px); }
                40% { transform: translateX(3px); }
                50% { transform: translateX(-2px); }
                60% { transform: translateX(2px); }
                70% { transform: translateX(-1px); }
                80% { transform: translateX(1px); }
                90% { transform: translateX(0); }
              }
              .animate-shake {
                animation: shake 0.5s ease-in-out;
              }
            `}</style>
          )}
        </motion.div>,
        document.body
      )}
    </AnimatePresence>
  );
};