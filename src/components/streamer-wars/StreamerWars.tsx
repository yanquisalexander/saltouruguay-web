import type { Session } from "@auth/core/types";
import { useEffect, useState, useCallback, useMemo, useRef } from "preact/hooks";
import { toast } from "sonner";
import Pusher, { type Channel } from "pusher-js";
import { CDN_PREFIX, playSound, STREAMER_WARS_SOUNDS } from "@/consts/Sounds";
import { actions } from "astro:actions";
import { navigate } from "astro:transitions/client";
import { LucideBug } from "lucide-preact";

// UI Components
import { SimonSays } from "./games/SimonSays";
import { WaitForDayOpen } from "./views/WaitForDayOpen";
import WaitingScreen from "./WaitingScreen";
import { PlayerEliminated } from "./PlayerEliminated";
import { WaitingRoom } from "./views/WaitingRoom";
import { TeamSelector } from "./views/TeamSelector";
import { JourneyTransition, CURRENT_DAY } from "./JourneyTransition";
import { CaptainBribery } from "./games/CaptainBribery";
import { AutoElimination } from "./games/AutoElimination";
import { WelcomeToStreamerWars } from "./WelcomeToStreamerWars";
import { AdminChat } from "./AdminChat";
import { StreamerWarsCinematicPlayer } from "./StreamerWarsCinematicPlayer";
import { Dalgona } from "./games/Dalgona";
import { TugOfWar } from "./games/TugOfWar";
import { Bomb } from "./games/Bomb";
import { Fishing } from "./games/Fishing";
import { AndIChallenge } from "./games/AndIChallenge";
import { StreamerWarsAudioManager } from "./StreamerWarsAudioManager";
import { VoiceChat } from "./VoiceChat";
import { VoiceControls } from "./VoiceControls";
import CurrentPlayer from "./CurrentPlayer";
import { JourneyTitle } from "./JourneyTitle";

// Hooks
import { useStreamerWarsSocket } from "./hooks/useStreamerWarsSocket";
import type { Players } from "../admin/streamer-wars/Players";
import { InmersiveInstructions } from "./InmersiveInstructions";
import { Inmersive3dCinematic } from "./Inmersive3dCinematic";
import { Models3DPreloader } from "@/components/Models3DPreloader";
import { PUSHER_EVENTS } from "@/consts/pusher";
import { swToast } from "./swToast";
import { TabletFrame } from "./TabletFrame";
import { CornerBrackets, FilmOverlay, LetterboxBars, SquidMarks } from "./cinematic/CinematicChrome";



const SplashScreen = ({ onEnd }: { onEnd: () => void }) => {
    const [progress, setProgress] = useState(0);
    const [fadingOut, setFadingOut] = useState(false);
    const [visible, setVisible] = useState(true);

    useEffect(() => {
        const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        const interval = setInterval(() => {
            setProgress((prev) => {
                if (prev >= 100) {
                    clearInterval(interval);
                    return 100;
                }
                return prev + 1;
            });
        }, reduced ? 5 : 20);

        const endTimer = setTimeout(() => {
            document.dispatchEvent(new CustomEvent('splash-screen-ended'));
            setFadingOut(true);
            setTimeout(() => {
                setVisible(false);
                onEnd();
            }, reduced ? 0 : 600);
        }, reduced ? 600 : 2800);

        return () => {
            clearInterval(interval);
            clearTimeout(endTimer);
        };
    }, [onEnd]);

    if (!visible) return null;

    const skip = () => {
        document.dispatchEvent(new CustomEvent('splash-screen-ended'));
        setFadingOut(true);
        setVisible(false);
        onEnd();
    };

    const statusLabel =
        progress < 35
            ? "Inicializando transmisión"
            : progress < 75
              ? "Sincronizando señal"
              : progress < 100
                ? "Verificando jugadores"
                : "Acceso concedido";

    return (
        <div
            onClick={skip}
            title="Click para saltar"
            className={`fixed inset-0 bg-[#030502] z-80 flex items-center justify-center overflow-hidden transition-opacity duration-700 cursor-pointer ${fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
        >
            <FilmOverlay glowColor="rgba(180,205,2,0.11)" zIndex="z-0" />
            <LetterboxBars size="sm" accent zIndex="z-20" />
            <CornerBrackets inset="inset-x-6 inset-y-12 md:inset-x-10 md:inset-y-16" zIndex="z-30" />

            {/* TELEMETRÍA SUPERIOR */}
            <div className="pointer-events-none fixed top-12 md:top-16 inset-x-0 z-30 flex items-center justify-center">
                <div className="flex items-center gap-3 font-mono text-[10px] tracking-[0.45em] text-[#b4cd02]/60 uppercase">
                    <span className="size-1.5 rounded-full bg-[#b4cd02] animate-pulse shadow-[0_0_8px_#b4cd02]" />
                    <span>Salto Uruguay // Transmisión Oficial</span>
                </div>
            </div>

            {/* CONTENEDOR CENTRAL */}
            <div className="relative z-20 flex flex-col items-center px-6">
                {/* Símbolos geométricos */}
                <SquidMarks size={20} strokeColor="#b4cd02" className="mb-8 opacity-75" />

                {/* LOGO: Atomic + Anton */}
                <div className="relative mb-8 text-center">
                    <h3 className="text-5xl sm:text-7xl md:text-8xl font-atomic italic text-white leading-none select-none tracking-wide drop-shadow-[0_4px_24px_rgba(0,0,0,0.9)]">
                        GUERRA DE
                    </h3>
                    <h3 className="text-5xl sm:text-7xl md:text-8xl font-atomic italic text-[#b4cd02] leading-none -mt-1 md:-mt-2 ml-6 md:ml-14 select-none sw-text-glow">
                        STREAMERS
                    </h3>

                    {/* Acento visual con Anton */}
                    <div className="absolute -right-6 md:-right-12 -top-6 md:-top-8 opacity-[0.07] pointer-events-none select-none">
                        <span className="font-anton text-8xl md:text-[11rem] leading-none text-white">II</span>
                    </div>
                </div>

                {/* Línea arquitectónica divisoria */}
                <div className="w-[70vw] max-w-sm h-px bg-linear-to-r from-transparent via-[#b4cd02]/70 to-transparent mb-8 sw-line-expand shadow-[0_0_16px_rgba(180,205,2,0.5)]" />

                {/* BARRA DE CARGA */}
                <div className="relative w-72 sm:w-80">
                    <div className="flex justify-between items-baseline mb-2.5">
                        <span className="font-mono text-[10px] tracking-[0.28em] text-[#b4cd02]/85 uppercase">
                            {statusLabel}
                        </span>
                        <span className="font-anton text-sm tracking-[0.18em] text-white tabular-nums">
                            {progress.toString().padStart(3, '0')}%
                        </span>
                    </div>

                    <div className="relative h-[3px] w-full bg-neutral-900/90 overflow-hidden border border-white/5">
                        <div
                            className="h-full bg-[#b4cd02] transition-all duration-100 ease-out shadow-[0_0_16px_rgba(180,205,2,0.75)]"
                            style={{ width: `${progress}%` }}
                        />
                    </div>

                    <div className="mt-2 flex justify-between font-mono text-[9px] tracking-[0.3em] text-neutral-600 uppercase">
                        <span>CH-01</span>
                        <span>SEQ {Math.min(4, Math.floor(progress / 25) + 1)}/4</span>
                    </div>
                </div>
            </div>

            {/* ELEMENTOS ATOMIC-EXTRAS */}
            <div className="fixed inset-0 pointer-events-none select-none z-10">
                <span className="absolute top-1/2 left-8 md:left-16 -translate-y-1/2 text-7xl md:text-8xl opacity-[0.06] rotate-12 font-atomic-extras text-[#b4cd02]">
                    &#x0055;
                </span>
                <span className="absolute top-1/2 right-8 md:right-16 -translate-y-1/2 text-7xl md:text-8xl opacity-[0.06] -rotate-12 font-atomic-extras text-[#b4cd02]">
                    &#x0050;
                </span>
            </div>

            {/* TEXTO INFERIOR */}
            <div className="fixed bottom-12 md:bottom-16 inset-x-0 z-30 flex flex-col items-center gap-1 pointer-events-none">
                <span className="font-teko text-xl tracking-[0.55em] text-neutral-500 uppercase">
                    Temporada 2026
                </span>
                <span className="font-mono text-[9px] tracking-[0.35em] text-neutral-700 uppercase">
                    Click para omitir
                </span>
            </div>
        </div>
    );
};

// Configuración estática
const GAME_CONFIG = {
    TeamSelector,
    SimonSays,
    CaptainBribery,
    AutoElimination,
    Dalgona,
    TugOfWar,
    Bomb,
    Fishing,
    AndIChallenge
};

// --- HOOK PERSONALIZADO: Lógica de Eventos del Juego ---
// Extrae la complejidad de los listeners del componente principal
const useGameEventListeners = (
    channel: Channel | undefined,
    session: Session,
    actions: {
        setDayAvailable: (v: boolean) => void;
        setShowingJourneyTransition: (v: boolean) => void;
        setJourneyTransitionProps: (v: any) => void;
        setShowWelcomeDialog: (v: boolean) => void;
        setExpectedPlayers: (v: number) => void;
        setShowWaitingScreen: (v: boolean) => void;
        setCurrentTeamId: (v: string | null) => void;
        setPlayers: (fn: (prev: Players[]) => Players[]) => void;
        setCurrentEpisode: (v: number | null) => void;
    }
) => {
    useEffect(() => {
        if (!channel) return;

        const handlers = {
            dayAvailable: () => {
                actions.setShowingJourneyTransition(true);
                actions.setJourneyTransitionProps({ phase: "start", key: Math.random() });

                const onTransitionEnd = () => {
                    actions.setDayAvailable(true);
                    setTimeout(() => {
                        actions.setShowingJourneyTransition(false);
                        if (session.user.username.toLowerCase() !== 'saltouruguayserver') {
                            actions.setShowWelcomeDialog(true);
                        }
                    }, 500);
                };
                document.addEventListener("journey-transition-ended", onTransitionEnd, { once: true });
            },
            showWaitingScreen: (payload: any) => {
                const expected = parseInt(payload?.expectedPlayers || '0', 10);
                actions.setExpectedPlayers(Number.isFinite(expected) ? expected : 0);
                actions.setShowWaitingScreen(true);
            },
            hideWaitingScreen: () => actions.setShowWaitingScreen(false),
            dayFinished: () => {
                actions.setShowingJourneyTransition(true);
                actions.setJourneyTransitionProps({ phase: "finish", key: Math.random() });

                const onFinishEnd = () => {
                    actions.setDayAvailable(false);
                    toast.success(`Día #0${CURRENT_DAY} finalizado`, { duration: 8000, richColors: true });
                    setTimeout(() => {
                        actions.setShowingJourneyTransition(false);
                        navigate('/guerra-streamers');
                    }, 500);
                };
                document.addEventListener("journey-transition-ended", onFinishEnd, { once: true });
            },
            newVersion: () => {
                playSound({ sound: STREAMER_WARS_SOUNDS.CUTE_NOTIFICATION, volume: 1 });
                toast.warning(`¡Nueva versión disponible!`, {
                    description: "Recarga la página para disfrutar de las últimas mejoras.",
                    duration: 15000,
                    position: 'top-right',
                    richColors: true,
                    action: { label: 'Recargar', onClick: () => location.reload() },
                });
            },
            techDifficulties: () => {
                playSound({ sound: STREAMER_WARS_SOUNDS.PROBLEMAS_TECNICOS, volume: 1 });
                console.warn("Evento de dificultades técnicas recibido");
                swToast.warning("Estamos experimentando dificultades técnicas.", {
                    // icon: <LucideBug />,
                    duration: 8000,
                    position: 'top-right',
                    //richColors: true,
                    /* classNames: {
                        toast: 'bg-neutral-900 text-white border border-neutral-600',
                        icon: 'text-yellow-600 p-5 rounded-full',
                        title: 'font-rubik uppercase font-medium',
                    } */
                });
            },
            playerJoined: ({ playerNumber, team }: { playerNumber: number; team: string }) => {
                if (playerNumber === session.user.streamerWarsPlayerNumber) {
                    actions.setCurrentTeamId(team);
                }
                actions.setPlayers(prev => prev.map(p => p.playerNumber === playerNumber ? { ...p, team } : p));
            },
            episodeTitle: ({ episode }: { episode: number }) => actions.setCurrentEpisode(episode)
        };

        // Batch binding
        channel.bind(PUSHER_EVENTS.DAY_AVAILABLE, handlers.dayAvailable);
        channel.bind(PUSHER_EVENTS.SHOW_WAITING_SCREEN, handlers.showWaitingScreen);
        channel.bind(PUSHER_EVENTS.HIDE_WAITING_SCREEN, handlers.hideWaitingScreen);
        channel.bind(PUSHER_EVENTS.DAY_FINISHED, handlers.dayFinished);
        channel.bind(PUSHER_EVENTS.NEW_VERSION, handlers.newVersion);
        channel.bind(PUSHER_EVENTS.TECH_DIFFICULTIES, handlers.techDifficulties);
        channel.bind(PUSHER_EVENTS.PLAYER_JOINED, handlers.playerJoined);
        channel.bind(PUSHER_EVENTS.EPISODE_TITLE, handlers.episodeTitle);

        return () => {
            // Batch unbinding
            channel.unbind(PUSHER_EVENTS.DAY_AVAILABLE, handlers.dayAvailable);
            channel.unbind(PUSHER_EVENTS.SHOW_WAITING_SCREEN, handlers.showWaitingScreen);
            channel.unbind(PUSHER_EVENTS.HIDE_WAITING_SCREEN, handlers.hideWaitingScreen);
            channel.unbind(PUSHER_EVENTS.DAY_FINISHED, handlers.dayFinished);
            channel.unbind(PUSHER_EVENTS.NEW_VERSION, handlers.newVersion);
            channel.unbind(PUSHER_EVENTS.TECH_DIFFICULTIES, handlers.techDifficulties);
            channel.unbind(PUSHER_EVENTS.PLAYER_JOINED, handlers.playerJoined);
            channel.unbind(PUSHER_EVENTS.EPISODE_TITLE, handlers.episodeTitle);
        };
    }, [channel, session.user.id]); // Dependencias reducidas
};

// Nombre mostrable por juego para la status bar de la tablet
const GAME_TITLES: Record<string, string> = {
    TeamSelector: "Selector de equipos",
    SimonSays: "Simón dice",
    CaptainBribery: "Soborno al capitán",
    AutoElimination: "Autoeliminación",
    Dalgona: "Dalgona",
    TugOfWar: "Tug of War",
    Bomb: "Desactiva la bomba",
    Fishing: "Pesca",
    AndIChallenge: "El desafío de Whitney",
};

// --- COMPONENTE PRINCIPAL ---

export const StreamerWars = ({ session }: { session: Session }) => {
    // 1. State Grouping
    // Agrupamos estados booleanos simples para reducir la cantidad de hooks useState dispersos si se desea, 
    // pero mantenerlos separados es mejor para evitar re-renders de toda la UI si solo cambia uno.
    const [players, setPlayers] = useState<Players[]>([]);
    const [uiState, setUiState] = useState({
        splashEnded: false,
        showingJourneyTransition: false,
        showWelcomeDialog: false,
        showWaitingScreen: true,
        currentEpisode: null as number | null,
        journeyProps: { phase: "start", key: Math.random() }
    });

    const [expectedPlayers, setExpectedPlayers] = useState<number>(50);
    const [currentTeamId, setCurrentTeamId] = useState<string | null>(null);

    // Helpers para actualizar UI state parcialmente
    const updateUi = (update: Partial<typeof uiState>) => setUiState(prev => ({ ...prev, ...update }));

    // 2. Socket Hook
    const {
        pusher, gameState, setGameState, recentlyEliminatedPlayer,
        globalChannel, presenceChannel, bgAudio, bgVolume, setBgVolume,
        setDayAvailable, dayAvailable, showTimer, timerSeconds,
        timerKey, onTimerEnd
    } = useStreamerWarsSocket(session);

    // 3. Initial Data Fetching Optimizado
    const fetchInitialData = useCallback(async () => {
        try {
            const [gameStateRes, playersRes, teamsRes] = await Promise.all([
                actions.streamerWars.getGameState(),
                actions.streamerWars.getPlayers(),
                actions.streamerWars.getPlayersTeams()
            ]);

            // Restaurar estado del juego
            if (gameStateRes.data) {
                const { data } = gameStateRes;
                if (data.dayAvailable !== undefined) setDayAvailable(data.dayAvailable);
                if (data.expectedPlayers !== undefined) setExpectedPlayers(data.expectedPlayers);
                if (data.waitingScreenVisible !== undefined) updateUi({ showWaitingScreen: data.waitingScreenVisible });

                if (data.gameState?.game) {
                    // Nota: Pasamos props mínimos necesarios, el resto se inyecta en render
                    setGameState({
                        component: data.gameState.game,
                        props: data.gameState.props
                    });
                }
            }

            // Procesar Jugadores y Equipos (Algoritmo Optimizado O(N))
            if (playersRes.data && teamsRes.data) {
                const apiPlayers = playersRes.data.players;
                const teams = teamsRes.data.playersTeams;
                const myPlayerNum = session.user.streamerWarsPlayerNumber;

                // Mapa de búsqueda rápida: PlayerNumber -> TeamColor
                const playerTeamMap = new Map<number, string>();

                Object.entries(teams).forEach(([color, teamPlayers]) => {
                    (teamPlayers as any[]).forEach(p => {
                        playerTeamMap.set(p.playerNumber, color);
                        if (p.playerNumber === myPlayerNum) setCurrentTeamId(color);
                    });
                });

                // Replace (no merge-push): reconcilia eliminados/equipos y altas/bajas.
                setPlayers((prev) => {
                    const onlineById = new Set(prev.filter((p) => p.online).map((p) => p.id));
                    return (apiPlayers as any[]).map((p: any) => ({
                        id: p.id,
                        playerNumber: p.playerNumber,
                        displayName: p.displayName || p.name || '',
                        avatar: p.avatar || '',
                        admin: p.admin || false,
                        online: onlineById.has(p.id),
                        eliminated: p.eliminated || false,
                        team: playerTeamMap.get(p.playerNumber)
                    }));
                });
            }
        } catch (error) {
            console.error("Error init data:", error);
        }
    }, [session.user.streamerWarsPlayerNumber]); // Dependencias mínimas

    useEffect(() => {
        fetchInitialData();

        // Preload sounds
        Object.values(STREAMER_WARS_SOUNDS).forEach((sound) => {
            const audio = new Audio(`${CDN_PREFIX}${sound}.mp3`);
            audio.preload = "metadata"; // 'auto' puede ser agresivo, 'metadata' es más rápido init
        });

        // Splash listener
        const handleSplashEnd = () => updateUi({ splashEnded: true });
        document.addEventListener("splash-screen-ended", handleSplashEnd);
        return () => document.removeEventListener("splash-screen-ended", handleSplashEnd);
    }, [fetchInitialData]);

    // 4. Event Listener Hook Integration
    useGameEventListeners(globalChannel.current, session, {
        setDayAvailable,
        setShowingJourneyTransition: (v) => updateUi({ showingJourneyTransition: v }),
        setJourneyTransitionProps: (v) => updateUi({ journeyProps: v }),
        setShowWelcomeDialog: (v) => updateUi({ showWelcomeDialog: v }),
        setExpectedPlayers,
        setShowWaitingScreen: (v) => updateUi({ showWaitingScreen: v }),
        setCurrentTeamId,
        setPlayers,
        setCurrentEpisode: (v) => updateUi({ currentEpisode: v })
    });

    // 5. Presence Channel Logic
    useEffect(() => {
        const pChannel = presenceChannel.current;
        if (!pChannel) return;

        const updateOnlineStatus = (memberId: string, status: boolean) => {
            setPlayers(prev => prev.map(p => p.id === memberId ? { ...p, online: status } : p));
        };

        const handleSubSuccess = (members: any) => {
            const onlineIds = new Set(Object.values(members.members).map((m: any) => m.id));
            setPlayers(prev => prev.map(p => ({ ...p, online: onlineIds.has(p.id) })));
        };

        pChannel.bind(PUSHER_EVENTS.SUBSCRIPTION_SUCCEEDED, handleSubSuccess);
        pChannel.bind(PUSHER_EVENTS.MEMBER_ADDED, (m: any) => updateOnlineStatus(Number(m.id), true));
        pChannel.bind(PUSHER_EVENTS.MEMBER_REMOVED, (m: any) => updateOnlineStatus(Number(m.id), false));

        return () => {
            pChannel.unbind_all();
        };
    }, [presenceChannel.current]); // Dependencia en el ref.current es tricky en React puro, pero suele funcionar si el hook padre fuerza render

    // 6. Render Logic Simplificada (todo vive dentro de la tablet)
    const MainContent = useMemo(() => {
        if (!dayAvailable) {
            return (
                <TabletFrame statusTitle="Jornadas // Servidor central">
                    <div class="p-6 md:p-10 min-h-[50vh] flex items-center justify-center">
                        <WaitForDayOpen session={session} players={players} />
                    </div>
                </TabletFrame>
            );
        }

        if (gameState && !uiState.showWaitingScreen && globalChannel.current) {
            // Inyección dinámica de props
            const finalProps = {
                ...gameState.props,
                session,
                channel: globalChannel.current,
                players,
                pusher
            };

            const GameComponent = GAME_CONFIG[gameState.component as keyof typeof GAME_CONFIG];

            if (!GameComponent) return <ErrorGameView gameId={gameState.component} />;
            return (
                <TabletFrame wide statusTitle={GAME_TITLES[gameState.component] ?? gameState.component}>
                    <div class="p-3 md:p-6">
                        <GameComponent {...finalProps} />
                    </div>
                </TabletFrame>
            );
        }

        return (
            <WaitingRoom
                session={session}
                channel={globalChannel.current}
                bgVolume={bgVolume}
                setBgVolume={setBgVolume}
                bgAudio={bgAudio.current}
                players={players}
                expectedPlayers={expectedPlayers}
            />
        );
    }, [dayAvailable, gameState, uiState.showWaitingScreen, players, bgVolume, globalChannel.current]);


    return (
        <>
            <SplashScreen onEnd={() => { }} />
            {pusher && <StreamerWarsCinematicPlayer userId={session.user.id} />}

            <PlayerEliminated session={session} playerNumber={recentlyEliminatedPlayer} />
            <CurrentPlayer session={session} showTimer={showTimer} timerSeconds={timerSeconds} timerKey={timerKey} onTimerEnd={onTimerEnd} />

            <div slot="sidebar-left" />

            {uiState.splashEnded && (
                <>
                    <Models3DPreloader />

                    {uiState.showingJourneyTransition && (
                        // @ts-ignore
                        <JourneyTransition key={uiState.journeyProps.key} players={players.slice(0, 50)} {...uiState.journeyProps} />
                    )}

                    {typeof uiState.currentEpisode === "number" && (
                        <JourneyTitle episode={uiState.currentEpisode} onEnd={() => updateUi({ currentEpisode: null })} />
                    )}

                    {uiState.showWaitingScreen && (
                        <WaitingScreen players={players} expectedPlayers={expectedPlayers} />
                    )}

                    <InmersiveInstructions players={players} />
                    <Inmersive3dCinematic playerNumber={session.user.streamerWarsPlayerNumber} />

                    <WelcomeToStreamerWars
                        session={session}
                        bgAudio={bgAudio.current}
                        isOpen={uiState.showWelcomeDialog}
                        setIsOpen={(v) => updateUi({ showWelcomeDialog: v })}
                    />

                    {pusher && globalChannel.current && MainContent}

                    <AdminChat session={session} channel={globalChannel.current} isAdmin={session.user.isAdmin || false} />
                    <StreamerWarsAudioManager session={session} channel={globalChannel.current} isAdmin={session.user.isAdmin || false} />
                    <VoiceControls isAdmin={session.user.isAdmin || false} />
                    <VoiceChat userId={session.user.id} userName={session.user.name ?? "Player"} teamId={currentTeamId} isAdmin={session.user.isAdmin || false} players={players} />
                </>
            )}
        </>
    );
};

const ErrorGameView = ({ gameId }: { gameId?: string }) => (
    <div class="flex flex-col items-center h-full justify-center gap-4 p-8 text-center">
        <p class="font-anton text-[10px] tracking-[0.3em] uppercase text-red-400">Error de sincronía</p>
        <h1 class="text-2xl font-bold font-squids text-white">Juego no encontrado{gameId ? ` (${gameId})` : ""}</h1>
        <p class="text-white/60 font-rubik text-sm max-w-[50ch]">El juego seleccionado no está disponible. Seguís en sala de espera — el admin puede relanzar.</p>
        <button onClick={() => location.reload()} class="font-anton text-xs tracking-[0.2em] uppercase bg-[#b4cd02] text-black px-6 py-2.5 rounded-sm">Recargar</button>
    </div>
);