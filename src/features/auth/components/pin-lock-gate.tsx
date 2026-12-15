"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { Delete, Fingerprint, Lock, LogOut, Scissors } from "lucide-react";
import { Button } from "@/components/ui/button";
import { logout, setOwnerPin, verifyOwnerPin } from "@/features/auth/actions";

const INACTIVITY_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes
const BACKGROUND_LOCK_MS = 60 * 1000; // 1 minute in background
const MAX_PIN_LENGTH = 6;
const MIN_PIN_LENGTH = 4;

type PinLockGateProps = {
  initialHasPin: boolean;
  children: React.ReactNode;
};

export function PinLockGate({ initialHasPin, children }: PinLockGateProps) {
  const [hasPin, setHasPin] = useState(initialHasPin);
  const [isLocked, setIsLocked] = useState(true);
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [setupStep, setSetupStep] = useState<"enter" | "confirm">("enter");
  const [error, setError] = useState<string | null>(null);
  const [biometricMessage, setBiometricMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const lastActiveRef = useRef<number>(0);
  const hiddenAtRef = useRef<number | null>(null);

  const lockNow = useCallback(() => {
    setPin("");
    setError(null);
    setBiometricMessage(null);
    setIsLocked(true);
  }, []);

  // Track inactivity and tab/app backgrounding to re-lock automatically
  useEffect(() => {
    if (!hasPin || isLocked) return;
    lastActiveRef.current = Date.now();

    const markActive = () => {
      lastActiveRef.current = Date.now();
    };

    const events = ["pointerdown", "keydown", "touchstart"] as const;
    events.forEach((ev) => window.addEventListener(ev, markActive, { passive: true }));

    const interval = window.setInterval(() => {
      if (Date.now() - lastActiveRef.current >= INACTIVITY_TIMEOUT_MS) {
        lockNow();
      }
    }, 15_000);

    const onVisibilityChange = () => {
      if (document.hidden) {
        hiddenAtRef.current = Date.now();
      } else if (
        hiddenAtRef.current &&
        Date.now() - hiddenAtRef.current >= BACKGROUND_LOCK_MS
      ) {
        lockNow();
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, markActive));
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [hasPin, isLocked, lockNow]);

  const activePinValue = hasPin
    ? pin
    : setupStep === "enter"
      ? pin
      : confirmPin;

  const setActivePinValue = (next: string) => {
    setError(null);
    if (hasPin || setupStep === "enter") {
      setPin(next);
    } else {
      setConfirmPin(next);
    }
  };

  function handleDigit(digit: string) {
    if (isPending || activePinValue.length >= MAX_PIN_LENGTH) return;
    setActivePinValue(activePinValue + digit);
  }

  function handleBackspace() {
    if (isPending || activePinValue.length === 0) return;
    setActivePinValue(activePinValue.slice(0, -1));
  }

  function handleSubmit() {
    if (isPending) return;
    setError(null);

    if (!hasPin) {
      if (setupStep === "enter") {
        if (pin.length < MIN_PIN_LENGTH) {
          setError(`Enter ${MIN_PIN_LENGTH} to ${MAX_PIN_LENGTH} digits`);
          return;
        }
        setSetupStep("confirm");
        return;
      }

      if (confirmPin !== pin) {
        setError("PINs do not match. Try again.");
        setConfirmPin("");
        return;
      }

      startTransition(async () => {
        const res = await setOwnerPin(pin);
        if (!res.ok) {
          setError(res.error ?? "Failed to save PIN");
          return;
        }
        setHasPin(true);
        setIsLocked(false);
        lastActiveRef.current = Date.now();
      });
      return;
    }

    if (pin.length < MIN_PIN_LENGTH) {
      setError(`Enter your ${MIN_PIN_LENGTH}–${MAX_PIN_LENGTH} digit PIN`);
      return;
    }

    startTransition(async () => {
      const res = await verifyOwnerPin(pin);
      if (!res.ok) {
        setError(res.error ?? "Incorrect PIN");
        setPin("");
        return;
      }
      setPin("");
      setIsLocked(false);
      lastActiveRef.current = Date.now();
    });
  }

  async function handleBiometricUnlock() {
    setBiometricMessage(null);
    // TODO: Implement full WebAuthn passkey registration (in More > Settings)
    // and server-verified assertion challenge here.
    if (typeof window === "undefined" || !("PublicKeyCredential" in window)) {
      setBiometricMessage("Biometric unlock is not supported on this device.");
      return;
    }
    setBiometricMessage(
      "Biometric unlock setup is coming soon. Please use your PIN for now."
    );
  }

  if (!isLocked) {
    return <>{children}</>;
  }

  const title = !hasPin
    ? setupStep === "enter"
      ? "Create your quick PIN"
      : "Confirm your PIN"
    : "Enter PIN to unlock";

  const subtitle = !hasPin
    ? "Use a 4 to 6 digit PIN to lock StitchBook between sessions"
    : "Boutique book locked for privacy";

  const digits = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

  return (
    <div className="fixed inset-0 left-0 right-0 z-50 flex w-full max-w-full min-w-0 flex-col items-center justify-between overflow-y-auto bg-background px-4 py-8 pb-[calc(2rem+env(safe-area-inset-bottom))]">
      <div className="flex w-full max-w-xs items-center justify-between">
        <div className="flex items-center gap-2 text-rose-900 dark:text-rose-300">
          <Scissors className="h-5 w-5" />
          <span className="font-semibold tracking-tight">StitchBook</span>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="min-h-[44px] text-muted-foreground"
          onClick={() => startTransition(() => logout())}
        >
          <LogOut className="mr-1.5 h-4 w-4" />
          Sign out
        </Button>
      </div>

      <div className="flex w-full max-w-xs flex-col items-center space-y-6">
        <div className="flex flex-col items-center text-center space-y-1.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-900 dark:text-rose-300 dark:bg-rose-950 dark:text-rose-200">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
          <p className="text-sm text-muted-foreground">{subtitle}</p>
        </div>

        {/* PIN dots */}
        <div
          className="flex items-center justify-center gap-3 py-2"
          aria-label="PIN entry"
        >
          {Array.from({ length: MAX_PIN_LENGTH }).map((_, idx) => {
            const filled = idx < activePinValue.length;
            const visible = idx < Math.max(MIN_PIN_LENGTH, activePinValue.length);
            if (!visible) return null;
            return (
              <span
                key={idx}
                className={`h-4 w-4 rounded-full border-2 transition-colors ${filled
                    ? "border-rose-900 bg-rose-900 dark:border-rose-400 dark:bg-rose-400"
                    : "border-border bg-card"
                  }`}
              />
            );
          })}
        </div>

        {error && (
          <p role="alert" className="text-center text-sm font-medium text-destructive">
            {error}
          </p>
        )}

        {biometricMessage && (
          <p className="text-center text-xs text-muted-foreground">
            {biometricMessage}
          </p>
        )}

        {/* Numeric keypad */}
        <div className="grid w-full grid-cols-3 gap-3">
          {digits.map((d) => (
            <Button
              key={d}
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => handleDigit(d)}
              className="min-h-[56px] text-xl font-semibold bg-card"
            >
              {d}
            </Button>
          ))}

          {hasPin ? (
            <Button
              type="button"
              variant="ghost"
              disabled={isPending}
              onClick={handleBiometricUnlock}
              aria-label="Use biometric"
              className="min-h-[56px] text-rose-900 dark:text-rose-300"
            >
              <Fingerprint className="h-6 w-6" />
            </Button>
          ) : (
            <div />
          )}

          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={() => handleDigit("0")}
            className="min-h-[56px] text-xl font-semibold bg-card active:bg-stone-100"
          >
            0
          </Button>

          <Button
            type="button"
            variant="ghost"
            disabled={isPending}
            onClick={handleBackspace}
            aria-label="Backspace"
            className="min-h-[56px]"
          >
            <Delete className="h-6 w-6" />
          </Button>
        </div>

        <Button
          type="button"
          disabled={isPending || activePinValue.length < MIN_PIN_LENGTH}
          onClick={handleSubmit}
          className="w-full min-h-[48px] text-base font-medium bg-rose-900 hover:bg-rose-800 text-white"
        >
          {isPending
            ? "Checking..."
            : !hasPin
              ? setupStep === "enter"
                ? "Continue"
                : "Save PIN"
              : "Unlock"}
        </Button>

        {!hasPin && setupStep === "confirm" && (
          <Button
            type="button"
            variant="link"
            className="min-h-[44px] text-sm"
            onClick={() => {
              setSetupStep("enter");
              setConfirmPin("");
              setError(null);
            }}
          >
            Start over
          </Button>
        )}
      </div>

      <div className="h-4" />
    </div>
  );
}