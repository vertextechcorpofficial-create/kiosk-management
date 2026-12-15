"use client";

import * as React from "react";
import { Volume2, VolumeX, PlayCircle, Pointer } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface KioskIdleVideoOverlayProps {
    videoSrc?: string;
    idleTimeoutMs?: number;
}

const DEFAULT_IDLE_TIMEOUT_MS = 60_000; // 60 seconds idle on Kiosk Hub

const ACTIVITY_EVENTS: Array<keyof WindowEventMap> = [
    "mousedown",
    "mousemove",
    "keydown",
    "keyup",
    "wheel",
    "scroll",
    "touchstart",
    "touchmove",
    "pointerdown",
    "click",
    "input",
];

export function KioskIdleVideoOverlay({
    videoSrc = "/videos/kiosk-tutorial.mp4",
    idleTimeoutMs = DEFAULT_IDLE_TIMEOUT_MS,
}: KioskIdleVideoOverlayProps) {
    const [isIdle, setIsIdle] = React.useState(false);
    const [isMuted, setIsMuted] = React.useState(false);
    const lastActivityRef = React.useRef<number>(0);
    const videoRef = React.useRef<HTMLVideoElement>(null);

    const resetActivity = React.useCallback(() => {
        lastActivityRef.current = Date.now();
    }, []);

    const dismissOverlay = React.useCallback(
        (event?: React.SyntheticEvent | Event) => {
            if (event) {
                event.preventDefault();
                event.stopPropagation();
            }
            const video = videoRef.current;
            if (video) {
                video.pause();
                video.currentTime = 0;
            }
            resetActivity();
            setIsIdle(false);
        },
        [resetActivity]
    );

    // Track user activity & trigger idle screensaver on the Kiosk Hub
    React.useEffect(() => {
        resetActivity();

        const handleActivity = () => {
            resetActivity();
        };

        ACTIVITY_EVENTS.forEach((evt) => {
            window.addEventListener(evt, handleActivity, { capture: true, passive: true });
        });

        const interval = window.setInterval(() => {
            if (isIdle) return;

            // Pause idle countdown while any dialog/alertdialog, input focus, or server-down overlay is active
            const hasOpenDialog =
                document.querySelector('[role="dialog"], [role="alertdialog"]') !== null;
            const activeEl = document.activeElement;
            const isInputFocused =
                activeEl?.tagName === "INPUT" ||
                activeEl?.tagName === "TEXTAREA" ||
                activeEl?.getAttribute("contenteditable") === "true";
            const isServerDown = document.getElementById("server-down-overlay") !== null;

            if (hasOpenDialog || isInputFocused || isServerDown) {
                resetActivity();
                return;
            }

            if (Date.now() - lastActivityRef.current >= idleTimeoutMs) {
                setIsIdle(true);
            }
        }, 1000);

        return () => {
            window.clearInterval(interval);
            ACTIVITY_EVENTS.forEach((evt) => {
                window.removeEventListener(evt, handleActivity, { capture: true });
            });
        };
    }, [idleTimeoutMs, isIdle, resetActivity]);

    // Auto-play video when entering idle state (gracefully falls back to muted if browser blocks unmuted autoplay)
    React.useEffect(() => {
        if (!isIdle) return;

        const video = videoRef.current;
        if (video) {
            video.currentTime = 0;
            video.muted = false;
            void video
                .play()
                .then(() => {
                    setIsMuted(false);
                })
                .catch(() => {
                    video.muted = true;
                    setIsMuted(true);
                    void video.play().catch(() => {
                        // Ignore playback rejection
                    });
                });
        }

        const handleKeyDismiss = (e: KeyboardEvent) => {
            dismissOverlay(e);
        };
        window.addEventListener("keydown", handleKeyDismiss, { capture: true });

        return () => {
            window.removeEventListener("keydown", handleKeyDismiss, { capture: true });
        };
    }, [isIdle, dismissOverlay]);

    const handleToggleMute = (e: React.MouseEvent<HTMLButtonElement>) => {
        e.preventDefault();
        e.stopPropagation();
        const video = videoRef.current;
        if (!video) return;
        const nextMuted = !video.muted;
        video.muted = nextMuted;
        setIsMuted(nextMuted);
    };

    if (!isIdle) return null;

    return (
        <div
            id="kiosk-idle-video-overlay"
            role="presentation"
            onClick={dismissOverlay}
            onTouchStart={dismissOverlay}
            className="fixed inset-0 z-[100] flex flex-col items-center justify-between bg-slate-950/98 backdrop-blur-md p-6 md:p-10 select-none cursor-pointer animate-in fade-in duration-500"
        >
            {/* Top Status Bar */}
            <div className="flex w-full max-w-6xl items-center justify-between gap-4">
                <Badge
                    variant="secondary"
                    className="gap-2 rounded-full bg-white/10 px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-white border border-white/15"
                >
                    <PlayCircle className="h-4 w-4 text-blue-400" />
                    VOS-WEB Kiosk Tutorial
                </Badge>

                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleToggleMute}
                    onTouchStart={(e) => e.stopPropagation()}
                    className="rounded-full border-white/20 bg-white/10 text-white hover:bg-white/20 hover:text-white gap-2"
                >
                    {isMuted ? (
                        <>
                            <VolumeX className="h-4 w-4" />
                            <span>Muted</span>
                        </>
                    ) : (
                        <>
                            <Volume2 className="h-4 w-4" />
                            <span>Sound On</span>
                        </>
                    )}
                </Button>
            </div>

            {/* Center Video Player */}
            <div className="flex flex-1 w-full max-w-6xl items-center justify-center py-4 min-h-0">
                <video
                    ref={videoRef}
                    src={videoSrc}
                    loop
                    playsInline
                    preload="auto"
                    className="max-h-full max-w-full rounded-2xl border border-white/15 bg-black shadow-2xl object-contain"
                />
            </div>

            {/* Bottom Wake-Up Prompt */}
            <div className="flex items-center justify-center pb-2">
                <div className="inline-flex items-center gap-3 rounded-full border border-white/20 bg-white/10 px-6 py-3 text-sm font-bold uppercase tracking-widest text-white shadow-lg backdrop-blur-md animate-pulse">
                    <Pointer className="h-4 w-4 text-blue-400" />
                    <span>Tap anywhere to start</span>
                </div>
            </div>
        </div>
    );
}
