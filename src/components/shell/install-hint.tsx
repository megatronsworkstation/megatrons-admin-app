'use client';

import { Share, Smartphone, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button, IconButton } from '@/components/ui/button';
import { useMediaQuery } from '@/lib/device';

const KEY = 'mg-install-dismissed';
const SNOOZE_MS = 14 * 24 * 60 * 60_000;

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function dismissedRecently() {
  try {
    return Date.now() - Number(localStorage.getItem(KEY) ?? 0) < SNOOZE_MS;
  } catch {
    return false;
  }
}

/**
 * Touch devices only, until the app is installed. Android gets the browser's own install prompt;
 * iPhone and iPad get the Share → Add to Home Screen steps (Safari has no install prompt).
 */
export function InstallHint() {
  const touch = useMediaQuery('(pointer: coarse)');
  const standalone = useMediaQuery('(display-mode: standalone)');
  const [deferred, setDeferred] = useState<InstallPromptEvent | null>(null);
  const [hidden, setHidden] = useState(true);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as InstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    // Read device facts after mount so the server render and first client render match.
    const id = window.setTimeout(() => {
      setIos(/iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
      setHidden(dismissedRecently());
    }, 0);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.clearTimeout(id);
    };
  }, []);

  if (!touch || standalone || hidden || (!deferred && !ios)) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(KEY, String(Date.now()));
    } catch {
      // Private mode: hide for this visit only.
    }
    setHidden(true);
  };

  return (
    <div className="flex items-center gap-3 border-b border-line bg-surface px-4 py-2.5 md:px-6">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-accent-soft">
        <Smartphone className="size-[18px] text-accent-fg" aria-hidden />
      </span>
      <p className="min-w-0 flex-1 text-[13px] leading-snug">
        <span className="font-semibold">Install the staff app.</span>{' '}
        <span className="text-fg-2">
          {deferred ? 'It opens full screen and works offline.' : (
            <>
              Tap <Share className="inline size-3.5 align-[-2px]" aria-label="Share" /> then “Add to Home Screen”. It opens full screen, like an app.
            </>
          )}
        </span>
      </p>
      {deferred ? (
        <Button
          size="sm"
          variant="primary"
          onPress={async () => {
            await deferred.prompt();
            const { outcome } = await deferred.userChoice;
            if (outcome === 'accepted') setHidden(true);
            setDeferred(null);
          }}
        >
          Install
        </Button>
      ) : null}
      <IconButton icon={X} label="Not now" size="sm" onPress={dismiss} />
    </div>
  );
}
