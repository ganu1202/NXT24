"use client";

import { useEffect, useRef } from "react";
import { logClientEvent } from "./api";

declare global {
  interface Window {
    JitsiMeetExternalAPI?: new (domain: string, options: Record<string, unknown>) => JitsiApi;
  }
}

type JitsiApi = {
  dispose: () => void;
  executeCommand: (command: string, ...args: unknown[]) => void;
  getIFrame: () => HTMLIFrameElement;
  addEventListener: (event: string, listener: (...args: unknown[]) => void) => void;
};

// Events worth tailing in /tmp/client-events.log to diagnose call issues
// without a browser — join/leave lifecycle, participant changes, and every
// flavor of connection/media error Jitsi's IFrame API can emit.
const LOGGED_EVENTS = [
  "videoConferenceJoined",
  "videoConferenceLeft",
  "participantJoined",
  "participantLeft",
  "readyToClose",
  "connectionEstablished",
  "connectionFailed",
  "errorOccurred",
  "cameraError",
  "micError",
  "audioMuteStatusChanged",
  "videoMuteStatusChanged",
  "dominantSpeakerChanged",
];

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) {
      resolve();
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load Jitsi script"));
    document.body.appendChild(script);
  });
}

export function JitsiRoom({
  domain,
  roomName,
  displayName,
  jwt,
  code,
  onLeave,
}: {
  domain: string;
  roomName: string;
  displayName: string;
  jwt?: string | null;
  code?: string;
  onLeave?: () => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<JitsiApi | null>(null);
  const onLeaveRef = useRef(onLeave);

  useEffect(() => {
    onLeaveRef.current = onLeave;
  }, [onLeave]);

  useEffect(() => {
    let cancelled = false;
    const logCode = code ?? roomName;
    logClientEvent(logCode, "jitsi", "mounting", { domain, roomName, displayName, hasJwt: !!jwt });

    loadScript(`https://${domain}/external_api.js`)
      .then(() => {
        if (cancelled || !containerRef.current || !window.JitsiMeetExternalAPI) {
          logClientEvent(logCode, "jitsi", "mount_aborted", {
            cancelled,
            hasContainer: !!containerRef.current,
            hasApi: !!window.JitsiMeetExternalAPI,
          });
          return;
        }

        apiRef.current = new window.JitsiMeetExternalAPI(domain, {
          roomName,
          parentNode: containerRef.current,
          width: "100%",
          height: "100%",
          userInfo: { displayName },
          ...(jwt ? { jwt } : {}),
          configOverwrite: {
            prejoinPageEnabled: false,
            prejoinConfig: { enabled: false },
            disableDeepLinking: true,
            startWithVideoMuted: false,
            startWithAudioMuted: false,
          },
          interfaceConfigOverwrite: {
            SHOW_JITSI_WATERMARK: false,
            TILE_VIEW_MAX_COLUMNS: 1,
          },
        });

        apiRef.current.addEventListener("readyToClose", () => onLeaveRef.current?.());

        // Switch to tile view exactly once, after the local user has
        // actually joined — calling this repeatedly (e.g. on every
        // participantJoined) fights Jitsi's own layout engine and can
        // collapse a remote tile to 0px even though the stream is fine.
        apiRef.current.addEventListener("videoConferenceJoined", () => {
          setTimeout(() => apiRef.current?.executeCommand("setTileView", true), 300);
        });

        for (const event of LOGGED_EVENTS) {
          apiRef.current.addEventListener(event, (data) => logClientEvent(logCode, "jitsi", event, data));
        }

        const iframe = apiRef.current.getIFrame();
        iframe.style.width = "100%";
        iframe.style.height = "100%";
        iframe.style.border = "0";
        iframe.style.display = "block";
        // 8x8.vc is a different origin than this app, so the browser denies
        // getUserMedia inside the iframe unless it's explicitly allowed here
        // -- without this, Jitsi reports gum.permission_denied for camera
        // and mic without ever prompting the user.
        iframe.allow = "camera; microphone; display-capture; autoplay; fullscreen";
      })
      .catch((err) => logClientEvent(logCode, "jitsi", "script_load_failed", { message: String(err) }));

    return () => {
      cancelled = true;
      apiRef.current?.dispose();
      apiRef.current = null;
    };
  }, [domain, roomName, displayName, jwt, code]);

  return (
    <div className="h-full w-full overflow-hidden rounded-xl border border-black/10 bg-neutral-900 p-1.5 dark:border-white/10">
      <div ref={containerRef} className="h-full w-full overflow-hidden rounded-lg" />
    </div>
  );
}
