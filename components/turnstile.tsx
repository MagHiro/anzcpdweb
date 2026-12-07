"use client";

import { useEffect, useRef } from "react";

type TurnstileAppearance = "always" | "interaction-only";

declare global {
  interface Window {
    turnstile?: { render: (element: HTMLElement, options: { sitekey: string; size?: "normal" | "compact"; appearance: TurnstileAppearance; callback: (token: string) => void; "expired-callback": () => void; "error-callback": () => void }) => string; reset: (widgetId: string) => void; remove: (widgetId: string) => void };
  }
}

export function Turnstile({ siteKey, onToken, compactOnNarrowScreens = false, appearance = "always" }: { siteKey?: string; onToken: (token: string) => void; compactOnNarrowScreens?: boolean; appearance?: TurnstileAppearance }) {
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!siteKey || !container.current) return;
    let widgetId: string | undefined;
    const render = () => {
      if (!window.turnstile || !container.current) return;
      const compact = compactOnNarrowScreens && container.current.clientWidth < 300;
      widgetId = window.turnstile.render(container.current, {
        sitekey: siteKey, size: compact ? "compact" : "normal", appearance,
        callback: onToken, "expired-callback": () => onToken(""), "error-callback": () => onToken(""),
      });
    };
    let script: HTMLScriptElement | undefined;
    if (window.turnstile) render();
    else { const existing = document.querySelector<HTMLScriptElement>('script[src="https://challenges.cloudflare.com/turnstile/v0/api.js"]'); script = existing ?? document.createElement("script"); if (!existing) { script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js"; script.async = true; script.defer = true; document.head.appendChild(script); } script.addEventListener("load", render); }
    return () => {
      script?.removeEventListener("load", render);
      if (widgetId !== undefined) window.turnstile?.remove(widgetId);
    };
  }, [appearance, compactOnNarrowScreens, onToken, siteKey]);
  if (!siteKey) return <p className="text-xs text-[var(--muted)]">Security check is configured when the application is connected to Cloudflare Turnstile.</p>;
  return <div ref={container} aria-label="Security check" />;
}
