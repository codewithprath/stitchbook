"use client";

import { useMemo, useState, useSyncExternalStore, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bell,
  BellOff,
  CalendarHeart,
  Check,
  CheckCircle2,
  Fingerprint,
  GripVertical,
  KeyRound,
  MessageCircle,
  Monitor,
  Moon,
  Pencil,
  Plus,
  Ruler,
  ShieldCheck,
  Store,
  Sun,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useTheme, type ThemeMode } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { setOwnerPin } from "@/features/auth/actions";
import {
  addCustomFieldDef,
  deleteGarmentType,
  renameFieldDef,
  renameGarmentType,
  reorderFieldDefs,
  reorderGarmentTypes,
  toggleFieldDefActive,
  toggleGarmentTypeActive,
} from "@/features/measurements/actions";
import type {
  GarmentTypeRecord,
  MeasurementFieldDef,
} from "@/features/measurements/types";
import {
  removePushSubscription,
  savePushSubscription,
  sendTestPushNotification,
} from "@/features/messaging/push-actions";
import {
  updateBoutiqueSettings,
  uploadBoutiqueLogo,
} from "@/features/settings/actions";
import type { BoutiqueSettings, FestivalDate } from "@/features/settings/types";
import { formatDateDDMMYYYY } from "@/lib/format";

const BIOMETRIC_STORAGE_KEY = "stitchbook_biometric_enabled";

function subscribeBiometric(callback: () => void) {
  window.addEventListener("stitchbook-biometric-change", callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener("stitchbook-biometric-change", callback);
    window.removeEventListener("storage", callback);
  };
}

function getBiometricSnapshot() {
  try {
    return window.localStorage.getItem(BIOMETRIC_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

function getBiometricSupportedSnapshot() {
  return typeof window !== "undefined" && "PublicKeyCredential" in window;
}

const emptySubscribe = () => () => { };

export function BoutiqueSettingsClient({
  initialSettings,
  initialGarmentTypes,
  initialFieldDefs,
  initialHasPin,
}: {
  initialSettings: BoutiqueSettings;
  initialGarmentTypes: GarmentTypeRecord[];
  initialFieldDefs: MeasurementFieldDef[];
  initialHasPin: boolean;
}) {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [activeSection, setActiveSection] = useState<
    "boutique" | "garments" | "festivals" | "templates" | "appearance" | "security"
  >("boutique");

  // Boutique details
  const [boutiqueName, setBoutiqueName] = useState(
    initialSettings.boutique_name
  );
  const [logoUrl, setLogoUrl] = useState(initialSettings.logo_url ?? "");
  const [upiId, setUpiId] = useState(initialSettings.upi_id ?? "");
  const [phone, setPhone] = useState(initialSettings.phone ?? "");
  const [address, setAddress] = useState(initialSettings.address ?? "");
  const [receiptFooter, setReceiptFooter] = useState(
    initialSettings.receipt_footer ?? ""
  );
  const [startingOrderNo, setStartingOrderNo] = useState(
    String(initialSettings.starting_order_no || 1001)
  );

  // Schedule & capacity
  const [maxOrdersPerDay, setMaxOrdersPerDay] = useState(
    String(initialSettings.max_orders_per_day || 5)
  );
  const [festivalDates, setFestivalDates] = useState<FestivalDate[]>(
    initialSettings.festival_dates ?? []
  );
  const [newFestDate, setNewFestDate] = useState("");
  const [newFestName, setNewFestName] = useState("");

  // WhatsApp templates
  const [msgReadyTemplate, setMsgReadyTemplate] = useState(
    initialSettings.msg_ready_template
  );
  const [msgBalanceTemplate, setMsgBalanceTemplate] = useState(
    initialSettings.msg_balance_template
  );
  const [msgReminderTemplate, setMsgReminderTemplate] = useState(
    initialSettings.msg_reminder_template
  );

  // Garment types & measurement fields
  const [garmentTypes, setGarmentTypes] =
    useState<GarmentTypeRecord[]>(initialGarmentTypes);
  const [prevInitialGarments, setPrevInitialGarments] =
    useState<GarmentTypeRecord[]>(initialGarmentTypes);
  if (prevInitialGarments !== initialGarmentTypes) {
    setPrevInitialGarments(initialGarmentTypes);
    setGarmentTypes(initialGarmentTypes);
  }

  const [fieldDefs, setFieldDefs] =
    useState<MeasurementFieldDef[]>(initialFieldDefs);
  const [prevInitialFieldDefs, setPrevInitialFieldDefs] =
    useState<MeasurementFieldDef[]>(initialFieldDefs);
  if (prevInitialFieldDefs !== initialFieldDefs) {
    setPrevInitialFieldDefs(initialFieldDefs);
    setFieldDefs(initialFieldDefs);
  }

  const [selectedGarment, setSelectedGarment] = useState<string>(
    initialGarmentTypes[0]?.key ?? "blouse"
  );
  const [draggedGarmentId, setDraggedGarmentId] = useState<string | null>(null);
  const [editingGarmentId, setEditingGarmentId] = useState<string | null>(null);
  const [editingGarmentLabel, setEditingGarmentLabel] = useState("");
  const [confirmDeleteGarmentId, setConfirmDeleteGarmentId] = useState<string | null>(null);
  const [inUseGarmentId, setInUseGarmentId] = useState<string | null>(null);
  const [garmentError, setGarmentError] = useState<string | null>(null);

  const [newFieldLabel, setNewFieldLabel] = useState("");
  const [newFieldHint, setNewFieldHint] = useState("");
  const [editingFieldId, setEditingFieldId] = useState<string | null>(null);
  const [editingFieldLabel, setEditingFieldLabel] = useState("");
  const [draggedFieldId, setDraggedFieldId] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);

  // Security (PIN + Biometric)
  const [hasPin, setHasPin] = useState(initialHasPin);
  const [showPinForm, setShowPinForm] = useState(false);
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [pinStatus, setPinStatus] = useState<string | null>(null);
  const biometricEnabled = useSyncExternalStore(
    subscribeBiometric,
    getBiometricSnapshot,
    () => false
  );
  const biometricSupported = useSyncExternalStore(
    emptySubscribe,
    getBiometricSupportedSnapshot,
    () => false
  );

  // Push & save state
  const [pushStatus, setPushStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [isPending, startTransition] = useTransition();

  const currentGarmentFields = useMemo(() => {
    return fieldDefs
      .filter((f) => f.garment_type === selectedGarment)
      .sort((a, b) => a.sort_order - b.sort_order);
  }, [fieldDefs, selectedGarment]);

  function handleLogoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setSaved(false);

    const formData = new FormData();
    formData.append("file", file);

    startTransition(async () => {
      const res = await uploadBoutiqueLogo(formData);
      if (!res.ok || !res.url) {
        setError(res.error ?? "Logo upload failed");
        return;
      }
      setLogoUrl(res.url);
      router.refresh();
    });
  }

  function handleAddFestival() {
    if (!newFestDate || !newFestName.trim()) return;
    setFestivalDates((prev) => {
      const filtered = prev.filter((f) => f.date !== newFestDate);
      return [...filtered, { date: newFestDate, name: newFestName.trim() }].sort(
        (a, b) => a.date.localeCompare(b.date)
      );
    });
    setNewFestDate("");
    setNewFestName("");
  }

  function handleRemoveFestival(date: string) {
    setFestivalDates((prev) => prev.filter((f) => f.date !== date));
  }

  function handleRenameGarment(id: string) {
    setGarmentError(null);
    startTransition(async () => {
      const res = await renameGarmentType(id, editingGarmentLabel);
      if (!res.ok || !res.garment) {
        setGarmentError(res.error ?? "Could not rename garment.");
        return;
      }
      setGarmentTypes((prev) =>
        prev.map((g) => (g.id === id ? res.garment! : g))
      );
      setEditingGarmentId(null);
      setEditingGarmentLabel("");
      router.refresh();
    });
  }

  function handleToggleGarmentActive(garment: GarmentTypeRecord) {
    setGarmentError(null);
    setInUseGarmentId(null);
    const nextActive = !garment.is_active;
    setGarmentTypes((prev) =>
      prev.map((g) =>
        g.id === garment.id ? { ...g, is_active: nextActive } : g
      )
    );
    startTransition(async () => {
      const res = await toggleGarmentTypeActive(garment.id, nextActive);
      if (!res.ok) {
        setGarmentError(res.error ?? "Could not update garment.");
        router.refresh();
      }
    });
  }

  function handleDropGarment(targetId: string) {
    if (!draggedGarmentId || draggedGarmentId === targetId) {
      setDraggedGarmentId(null);
      return;
    }

    const list = [...garmentTypes].sort((a, b) => a.sort_order - b.sort_order);
    const fromIdx = list.findIndex((g) => g.id === draggedGarmentId);
    const toIdx = list.findIndex((g) => g.id === targetId);
    if (fromIdx === -1 || toIdx === -1) {
      setDraggedGarmentId(null);
      return;
    }

    const [moved] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, moved);
    const orderedIds = list.map((g) => g.id);

    setGarmentTypes(
      list.map((g, idx) => ({ ...g, sort_order: idx + 1 }))
    );
    setDraggedGarmentId(null);

    startTransition(async () => {
      await reorderGarmentTypes(orderedIds);
      router.refresh();
    });
  }

  function handleDeleteGarment(garment: GarmentTypeRecord) {
    setGarmentError(null);
    setInUseGarmentId(null);
    startTransition(async () => {
      const res = await deleteGarmentType(garment.id);
      if (!res.ok) {
        setGarmentError(res.error ?? "Could not delete garment.");
        if (res.inUse) {
          setInUseGarmentId(garment.id);
        }
        setConfirmDeleteGarmentId(null);
        return;
      }
      setGarmentTypes((prev) => prev.filter((g) => g.id !== garment.id));
      if (selectedGarment === garment.key) {
        const remaining = garmentTypes.filter((g) => g.id !== garment.id);
        setSelectedGarment(remaining[0]?.key ?? "blouse");
      }
      setConfirmDeleteGarmentId(null);
      router.refresh();
    });
  }

  function handleAddCustomField() {
    setFieldError(null);
    if (!newFieldLabel.trim()) return;
    const label = newFieldLabel.trim();
    const hint = newFieldHint.trim() || undefined;

    startTransition(async () => {
      const res = await addCustomFieldDef(selectedGarment, label, hint);
      if (!res.ok || !res.field) {
        setFieldError(res.error ?? "Could not add field");
        return;
      }
      setFieldDefs((prev) => [...prev, res.field!]);
      setNewFieldLabel("");
      setNewFieldHint("");
      router.refresh();
    });
  }

  function handleRenameField(id: string) {
    setFieldError(null);
    startTransition(async () => {
      const res = await renameFieldDef(id, editingFieldLabel);
      if (!res.ok) {
        setFieldError(res.error ?? "Could not rename field");
        return;
      }
      setFieldDefs((prev) =>
        prev.map((f) =>
          f.id === id ? { ...f, label: editingFieldLabel.trim() } : f
        )
      );
      setEditingFieldId(null);
      setEditingFieldLabel("");
      router.refresh();
    });
  }

  function handleToggleFieldActive(field: MeasurementFieldDef) {
    setFieldError(null);
    const nextActive = !field.is_active;
    setFieldDefs((prev) =>
      prev.map((f) => (f.id === field.id ? { ...f, is_active: nextActive } : f))
    );

    startTransition(async () => {
      const res = await toggleFieldDefActive(field.id, nextActive);
      if (!res.ok) {
        setFieldError(res.error ?? "Could not update field");
        router.refresh();
      }
    });
  }

  function handleDropField(targetId: string) {
    if (!draggedFieldId || draggedFieldId === targetId) {
      setDraggedFieldId(null);
      return;
    }

    const list = [...currentGarmentFields];
    const fromIdx = list.findIndex((f) => f.id === draggedFieldId);
    const toIdx = list.findIndex((f) => f.id === targetId);
    if (fromIdx === -1 || toIdx === -1) {
      setDraggedFieldId(null);
      return;
    }

    const [moved] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, moved);
    const orderedIds = list.map((f) => f.id);

    setFieldDefs((prev) => {
      const others = prev.filter((f) => f.garment_type !== selectedGarment);
      const updated = list.map((f, idx) => ({ ...f, sort_order: idx + 1 }));
      return [...others, ...updated];
    });
    setDraggedFieldId(null);

    startTransition(async () => {
      await reorderFieldDefs(selectedGarment, orderedIds);
      router.refresh();
    });
  }

  function handleSavePin(e: React.FormEvent) {
    e.preventDefault();
    setPinStatus(null);
    if (!/^\d{4,6}$/.test(newPin)) {
      setPinStatus("PIN must be 4 to 6 digits.");
      return;
    }
    if (newPin !== confirmPin) {
      setPinStatus("PINs do not match.");
      return;
    }

    startTransition(async () => {
      const res = await setOwnerPin(newPin);
      if (!res.ok) {
        setPinStatus(res.error ?? "Could not update PIN.");
        return;
      }
      setHasPin(true);
      setNewPin("");
      setConfirmPin("");
      setShowPinForm(false);
      setPinStatus("PIN updated successfully.");
    });
  }

  function handleToggleBiometric() {
    const next = !biometricEnabled;
    try {
      window.localStorage.setItem(BIOMETRIC_STORAGE_KEY, String(next));
      window.dispatchEvent(new Event("stitchbook-biometric-change"));
    } catch {
      // ignore storage errors
    }
  }

  async function handleEnablePush() {
    setPushStatus(null);
    const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!vapidKey) {
      setPushStatus("Set NEXT_PUBLIC_VAPID_PUBLIC_KEY in .env.local first.");
      return;
    }
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      setPushStatus("Push notifications are not supported on this browser.");
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setPushStatus("Notification permission was denied.");
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const padding = "=".repeat((4 - (vapidKey.length % 4)) % 4);
      const base64 = (vapidKey + padding)
        .replace(/-/g, "+")
        .replace(/_/g, "/");
      const rawData = atob(base64);
      const applicationServerKey = new Uint8Array(rawData.length);
      for (let i = 0; i < rawData.length; i++) {
        applicationServerKey[i] = rawData.charCodeAt(i);
      }

      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey,
      });
      const json = sub.toJSON();
      if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
        setPushStatus("Could not read push subscription keys.");
        return;
      }

      const res = await savePushSubscription({
        endpoint: json.endpoint,
        p256dh: json.keys.p256dh,
        auth: json.keys.auth,
      });
      setPushStatus(
        res.ok
          ? "Evening delivery alerts enabled on this device."
          : res.error ?? "Failed to save subscription."
      );
    } catch (err) {
      setPushStatus(
        err instanceof Error ? err.message : "Could not enable push alerts."
      );
    }
  }

  async function handleDisablePush() {
    setPushStatus(null);
    if (!("serviceWorker" in navigator)) return;
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await removePushSubscription(sub.endpoint);
        await sub.unsubscribe();
      }
      setPushStatus("Push alerts disabled on this device.");
    } catch {
      setPushStatus("Could not disable push alerts.");
    }
  }

  async function handleTestPush() {
    setPushStatus(null);
    const res = await sendTestPushNotification();
    if (!res.ok) {
      setPushStatus(res.error ?? "Could not send test alert.");
      return;
    }
    setPushStatus("Test alert sent.");
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);

    startTransition(async () => {
      const res = await updateBoutiqueSettings({
        boutiqueName,
        upiId,
        phone,
        address,
        receiptFooter,
        startingOrderNo: Number(startingOrderNo || 1001),
        maxOrdersPerDay: Number(maxOrdersPerDay || 5),
        festivalDates,
        msgReadyTemplate,
        msgBalanceTemplate,
        msgReminderTemplate,
      });
      if (!res.ok) {
        setError(res.error ?? "Failed to save settings");
        return;
      }
      setSaved(true);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6 pb-20">
      {/* Header */}
      <div className="space-y-1">
        <Link
          href="/more"
          className="inline-flex min-h-[36px] items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to More
        </Link>
        <h1 className="font-serif text-2xl font-semibold tracking-tight sm:text-3xl">
          Settings
        </h1>
        <p className="text-sm text-muted-foreground">
          Boutique profile, measurement fields, WhatsApp templates, schedule,
          appearance, and security.
        </p>
      </div>

      {/* Section Tabs (one section at a time, horizontally scrollable on mobile) */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {(
          [
            { key: "boutique", label: "Boutique", icon: Store },
            { key: "garments", label: "Garments & Fields", icon: Ruler },
            { key: "templates", label: "WhatsApp", icon: MessageCircle },
            { key: "festivals", label: "Festival Dates", icon: CalendarHeart },
            { key: "appearance", label: "Appearance", icon: Sun },
            { key: "security", label: "Security", icon: ShieldCheck },
          ] as const
        ).map(({ key, label, icon: Icon }) => {
          const active = activeSection === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setActiveSection(key)}
              className={`inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition ${
                active
                  ? "border-[#7A1F48] bg-[#7A1F48] text-white"
                  : "border-border bg-card text-foreground hover:border-[#B84C74]"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {label}
            </button>
          );
        })}
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        <div className="space-y-6">
          {/* 1. Boutique Details */}
          <Card
            className={
              activeSection === "boutique" ? "rounded-[24px]" : "hidden"
            }
          >
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 font-serif text-lg">
                <Store className="h-5 w-5 text-[#7A1F48] dark:text-[#D4AF37]" />
                Boutique Details
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Logo upload */}
              <div className="flex items-center gap-4">
                {logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={logoUrl}
                    alt="Boutique logo"
                    className="h-16 w-16 rounded-2xl border border-border object-cover shadow-sm"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-dashed border-[#D4AF37] bg-[#FFFDF9] text-[#7A1F48] dark:bg-[#24111B] dark:text-[#D4AF37]">
                    <Store className="h-7 w-7" />
                  </div>
                )}
                <div>
                  <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full border border-[#D4AF37] bg-card px-4 text-xs font-semibold text-[#8C6A08] hover:bg-[#D4AF37]/10 dark:text-[#F4D984]">
                    <Upload className="h-3.5 w-3.5" />
                    {logoUrl ? "Change logo" : "Upload logo"}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleLogoChange}
                      className="sr-only"
                    />
                  </label>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Printed on your A5 receipts (max 2 MB)
                  </p>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="set-name">Boutique Name *</Label>
                  <Input
                    id="set-name"
                    value={boutiqueName}
                    onChange={(e) => setBoutiqueName(e.target.value)}
                    required
                    className="min-h-[44px] rounded-xl text-base"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="set-start-order-no">
                    Starting order number
                  </Label>
                  <Input
                    id="set-start-order-no"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    value={startingOrderNo}
                    onChange={(e) => setStartingOrderNo(e.target.value)}
                    className="min-h-[44px] rounded-xl text-base font-semibold"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="set-upi">UPI ID (for QR on receipt)</Label>
                  <Input
                    id="set-upi"
                    placeholder="boutique@okicici"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    className="min-h-[44px] rounded-xl text-base"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="set-phone">Phone</Label>
                  <Input
                    id="set-phone"
                    placeholder="9876543210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="min-h-[44px] rounded-xl text-base"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="set-address">Address</Label>
                <Input
                  id="set-address"
                  placeholder="Shop No, Market, City"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="min-h-[44px] rounded-xl text-base"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="set-footer">Receipt Footer</Label>
                <Textarea
                  id="set-footer"
                  rows={2}
                  placeholder="Thank you for stitching with us!"
                  value={receiptFooter}
                  onChange={(e) => setReceiptFooter(e.target.value)}
                  className="rounded-xl text-sm"
                />
              </div>
            </CardContent>
          </Card>

          {/* 2. Appearance + Security */}
          <div className="space-y-6">
            {/* Appearance */}
            <Card
              className={
                activeSection === "appearance" ? "rounded-[24px]" : "hidden"
              }
            >
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 font-serif text-lg">
                  <Sun className="h-5 w-5 text-[#7A1F48] dark:text-[#D4AF37]" />
                  Appearance
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-3 rounded-full border border-border bg-muted/50 p-1">
                  {(
                    [
                      { value: "light", label: "Light", icon: Sun },
                      { value: "dark", label: "Dark", icon: Moon },
                      { value: "system", label: "System", icon: Monitor },
                    ] as const
                  ).map(({ value, label, icon: Icon }) => {
                    const active = theme === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setTheme(value as ThemeMode)}
                        className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-full text-xs font-semibold transition ${active
                          ? "bg-[#7A1F48] text-white shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                          }`}
                      >
                        <Icon className="h-4 w-4" />
                        {label}
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-muted-foreground">
                  Choose Light, Dark, or follow your device&apos;s system
                  theme.
                </p>
              </CardContent>
            </Card>

            {/* Security */}
            <Card
              className={
                activeSection === "security" ? "rounded-[24px]" : "hidden"
              }
            >
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 font-serif text-lg">
                  <ShieldCheck className="h-5 w-5 text-[#7A1F48] dark:text-[#D4AF37]" />
                  Security
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-muted/30 p-3.5">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#7A1F48]/10 text-[#7A1F48] dark:bg-[#7A1F48]/30 dark:text-[#F4D984]">
                      <KeyRound className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold">App Lock PIN</p>
                      <p className="text-xs text-muted-foreground">
                        {hasPin
                          ? "4–6 digit PIN is active"
                          : "No PIN set yet"}
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setShowPinForm((v) => !v);
                      setPinStatus(null);
                    }}
                    className="min-h-[38px] rounded-full px-4 text-xs font-semibold"
                  >
                    {showPinForm ? "Cancel" : "Change PIN"}
                  </Button>
                </div>

                {showPinForm && (
                  <div className="space-y-3 rounded-2xl border border-[#D4AF37]/50 bg-[#FFFDF9] p-4 dark:bg-[#24111B]">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label htmlFor="new-pin" className="text-xs">
                          New PIN (4–6 digits)
                        </Label>
                        <Input
                          id="new-pin"
                          type="password"
                          inputMode="numeric"
                          maxLength={6}
                          value={newPin}
                          onChange={(e) =>
                            setNewPin(e.target.value.replace(/\D/g, ""))
                          }
                          placeholder="••••"
                          className="min-h-[42px] rounded-xl text-base tracking-widest"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="confirm-pin" className="text-xs">
                          Confirm PIN
                        </Label>
                        <Input
                          id="confirm-pin"
                          type="password"
                          inputMode="numeric"
                          maxLength={6}
                          value={confirmPin}
                          onChange={(e) =>
                            setConfirmPin(e.target.value.replace(/\D/g, ""))
                          }
                          placeholder="••••"
                          className="min-h-[42px] rounded-xl text-base tracking-widest"
                        />
                      </div>
                    </div>
                    <Button
                      type="button"
                      disabled={isPending}
                      onClick={handleSavePin}
                      className="min-h-[42px] rounded-full bg-[#7A1F48] px-5 text-xs font-semibold text-white hover:bg-[#64183a]"
                    >
                      Save PIN
                    </Button>
                  </div>
                )}

                {pinStatus && (
                  <p className="text-xs font-medium text-[#7A1F48] dark:text-[#F4D984]">
                    {pinStatus}
                  </p>
                )}

                {/* Biometric toggle */}
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-muted/30 p-3.5">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#B84C74]/15 text-[#B84C74] dark:text-[#F4C4D7]">
                      <Fingerprint className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold">Biometric Unlock</p>
                      <p className="text-xs text-muted-foreground">
                        {biometricSupported
                          ? "Use Face ID or fingerprint on this device"
                          : "Use device biometrics when supported"}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={biometricEnabled}
                    onClick={handleToggleBiometric}
                    className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors ${biometricEnabled ? "bg-[#7A1F48]" : "bg-muted-foreground/30"
                      }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${biometricEnabled ? "translate-x-6" : "translate-x-1"
                        }`}
                    />
                  </button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* 3. Garment Types & Measurement Fields */}
        <Card
          className={
            activeSection === "garments" ? "rounded-[24px]" : "hidden"
          }
        >
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 font-serif text-lg">
              <Ruler className="h-5 w-5 text-[#7A1F48] dark:text-[#D4AF37]" />
              Garment Types &amp; Measurement Fields
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Manage Garments list */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-semibold">
                  Manage Garments (drag to reorder, rename, hide, or delete custom)
                </Label>
              </div>

              {garmentError && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-950 dark:border-amber-600/60 dark:bg-amber-950/40 dark:text-amber-100">
                  <span>{garmentError}</span>
                  {inUseGarmentId && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const target = garmentTypes.find(
                          (g) => g.id === inUseGarmentId
                        );
                        if (target && target.is_active) {
                          handleToggleGarmentActive(target);
                        }
                        setGarmentError(null);
                        setInUseGarmentId(null);
                      }}
                      className="min-h-[34px] rounded-full border-amber-500 px-3 text-xs font-semibold"
                    >
                      Hide instead
                    </Button>
                  )}
                </div>
              )}

              <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                {[...garmentTypes]
                  .sort((a, b) => a.sort_order - b.sort_order)
                  .map((garment) => {
                    const isEditing = editingGarmentId === garment.id;
                    const isConfirmDelete = confirmDeleteGarmentId === garment.id;
                    const isSelected = selectedGarment === garment.key;

                    return (
                      <div
                        key={garment.id}
                        draggable={!isEditing}
                        onDragStart={() => setDraggedGarmentId(garment.id)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => handleDropGarment(garment.id)}
                        onDragEnd={() => setDraggedGarmentId(null)}
                        className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 transition ${
                          isSelected
                            ? "border-[#7A1F48] bg-[#7A1F48]/5 dark:bg-[#7A1F48]/15"
                            : "border-border bg-card"
                        } ${!garment.is_active ? "opacity-60" : ""}`}
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <span
                            className="cursor-grab text-muted-foreground hover:text-foreground shrink-0"
                            title="Drag to reorder"
                          >
                            <GripVertical className="h-4 w-4" />
                          </span>

                          {isEditing ? (
                            <div className="flex items-center gap-1.5 flex-1">
                              <Input
                                value={editingGarmentLabel}
                                onChange={(e) =>
                                  setEditingGarmentLabel(e.target.value)
                                }
                                maxLength={30}
                                className="h-9 max-w-[200px] rounded-xl text-sm"
                              />
                              <Button
                                type="button"
                                size="icon"
                                onClick={() => handleRenameGarment(garment.id)}
                                className="h-9 w-9 rounded-full bg-[#7A1F48] text-white"
                                aria-label="Save garment name"
                              >
                                <Check className="h-4 w-4" />
                              </Button>
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                onClick={() => setEditingGarmentId(null)}
                                className="h-9 w-9 rounded-full"
                                aria-label="Cancel rename"
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setSelectedGarment(garment.key)}
                              className="flex items-center gap-2 text-left min-w-0"
                            >
                              <span className="truncate text-sm font-semibold">
                                {garment.label}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                  garment.is_custom
                                    ? "bg-[#D4AF37]/20 text-[#8C6A08] dark:text-[#F4D984]"
                                    : "bg-muted text-muted-foreground"
                                }`}
                              >
                                {garment.is_custom ? "Custom" : "Preset"}
                              </span>
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            onClick={() => {
                              setEditingGarmentId(garment.id);
                              setEditingGarmentLabel(garment.label);
                            }}
                            aria-label={`Rename ${garment.label}`}
                            className="h-9 w-9 rounded-full"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>

                          <button
                            type="button"
                            role="switch"
                            aria-checked={garment.is_active}
                            aria-label={`Toggle ${garment.label}`}
                            onClick={() => handleToggleGarmentActive(garment)}
                            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                              garment.is_active
                                ? "bg-[#7A1F48]"
                                : "bg-muted-foreground/30"
                            }`}
                          >
                            <span
                              className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                                garment.is_active
                                  ? "translate-x-6"
                                  : "translate-x-1"
                              }`}
                            />
                          </button>

                          {garment.is_custom &&
                            (isConfirmDelete ? (
                              <div className="flex items-center gap-1">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="destructive"
                                  disabled={isPending}
                                  onClick={() => handleDeleteGarment(garment)}
                                  className="h-8 rounded-full px-2.5 text-xs"
                                >
                                  Delete
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  onClick={() =>
                                    setConfirmDeleteGarmentId(null)
                                  }
                                  className="h-8 rounded-full px-2 text-xs"
                                >
                                  No
                                </Button>
                              </div>
                            ) : (
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                onClick={() => {
                                  setGarmentError(null);
                                  setInUseGarmentId(null);
                                  setConfirmDeleteGarmentId(garment.id);
                                }}
                                aria-label={`Delete ${garment.label}`}
                                className="h-9 w-9 rounded-full text-destructive hover:bg-destructive/10"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            ))}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>

            <div className="border-t border-border pt-4 space-y-4">
              <Label className="text-sm font-semibold">
                Fields for:{" "}
                <span className="text-[#7A1F48] dark:text-[#F4D984]">
                  {garmentTypes.find((g) => g.key === selectedGarment)?.label ??
                    selectedGarment}
                </span>
              </Label>

              {/* Garment preset pills */}
              <div className="flex gap-2 overflow-x-auto pb-1">
                {[...garmentTypes]
                  .sort((a, b) => a.sort_order - b.sort_order)
                  .map((g) => {
                    const active = selectedGarment === g.key;
                    return (
                      <button
                        key={g.key}
                        type="button"
                        onClick={() => {
                          setSelectedGarment(g.key);
                          setEditingFieldId(null);
                        }}
                        className={`min-h-[38px] shrink-0 rounded-full px-4 text-xs font-semibold transition ${
                          active
                            ? "bg-[#7A1F48] text-white"
                            : "border border-border bg-card text-foreground hover:border-[#B84C74]"
                        }`}
                      >
                        {g.label}
                      </button>
                    );
                  })}
              </div>

              {fieldError && (
                <p className="rounded-xl bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  {fieldError}
                </p>
              )}

              {/* Draggable field rows */}
              <div className="space-y-2">
                {currentGarmentFields.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                    No fields yet for this garment. Add one below.
                  </p>
                ) : (
                  currentGarmentFields.map((field) => {
                    const isEditing = editingFieldId === field.id;
                    return (
                      <div
                        key={field.id}
                        draggable={!isEditing}
                        onDragStart={() => setDraggedFieldId(field.id)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => handleDropField(field.id)}
                        onDragEnd={() => setDraggedFieldId(null)}
                        className={`flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 transition ${
                          draggedFieldId === field.id
                            ? "border-[#7A1F48] bg-[#7A1F48]/5 opacity-75"
                            : "border-border bg-card"
                        } ${!field.is_active ? "opacity-55" : ""}`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <span
                            className="cursor-grab text-muted-foreground hover:text-foreground shrink-0"
                            title="Drag to reorder"
                          >
                            <GripVertical className="h-4 w-4" />
                          </span>

                          {isEditing ? (
                            <div className="flex items-center gap-1.5 flex-1">
                              <Input
                                value={editingFieldLabel}
                                onChange={(e) =>
                                  setEditingFieldLabel(e.target.value)
                                }
                                className="h-9 max-w-[200px] rounded-xl text-sm"
                              />
                              <Button
                                type="button"
                                size="icon"
                                onClick={() => handleRenameField(field.id)}
                                className="h-9 w-9 rounded-full bg-[#7A1F48] text-white"
                                aria-label="Save field name"
                              >
                                <Check className="h-4 w-4" />
                              </Button>
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                onClick={() => setEditingFieldId(null)}
                                className="h-9 w-9 rounded-full"
                                aria-label="Cancel rename"
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                          ) : (
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="truncate text-sm font-medium">
                                  {field.label}
                                </span>
                                {field.is_custom && (
                                  <span className="rounded-full bg-[#D4AF37]/20 px-2 py-0.5 text-[10px] font-semibold text-[#8C6A08] dark:text-[#F4D984]">
                                    Custom
                                  </span>
                                )}
                              </div>
                              {field.hint && (
                                <p className="truncate text-[11px] text-muted-foreground">
                                  {field.hint}
                                </p>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Rename + Hide toggle */}
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            onClick={() => {
                              setEditingFieldId(field.id);
                              setEditingFieldLabel(field.label);
                            }}
                            aria-label={`Rename ${field.label}`}
                            className="h-8 w-8 rounded-full"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={field.is_active}
                            aria-label={`Toggle ${field.label}`}
                            onClick={() => handleToggleFieldActive(field)}
                            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                              field.is_active
                                ? "bg-[#7A1F48]"
                                : "bg-muted-foreground/30"
                            }`}
                          >
                            <span
                              className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                                field.is_active
                                  ? "translate-x-6"
                                  : "translate-x-1"
                              }`}
                            />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* + Add custom field */}
              <div className="flex flex-col gap-2 pt-1 sm:flex-row">
                <Input
                  placeholder={`New field for ${
                    garmentTypes.find((g) => g.key === selectedGarment)
                      ?.label ?? selectedGarment
                  } (e.g. Flair)`}
                  value={newFieldLabel}
                  onChange={(e) => setNewFieldLabel(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddCustomField();
                    }
                  }}
                  className="min-h-[44px] flex-1 rounded-full px-4 text-sm"
                />
                <Input
                  placeholder="Optional hint"
                  value={newFieldHint}
                  onChange={(e) => setNewFieldHint(e.target.value)}
                  className="min-h-[44px] sm:w-44 rounded-full px-4 text-sm"
                />
                <Button
                  type="button"
                  variant="outline"
                  disabled={isPending || !newFieldLabel.trim()}
                  onClick={handleAddCustomField}
                  className="min-h-[44px] rounded-full border-[#D4AF37] px-5 text-xs font-semibold text-[#8C6A08] hover:bg-[#D4AF37]/10 dark:text-[#F4D984]"
                >
                  <Plus className="mr-1.5 h-4 w-4" />
                  Add custom field
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6">
          {/* 4. Festival Dates & Max Orders Per Day */}
          <Card
            className={
              activeSection === "festivals" ? "rounded-[24px]" : "hidden"
            }
          >
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 font-serif text-lg">
                <CalendarHeart className="h-5 w-5 text-[#7A1F48] dark:text-[#D4AF37]" />
                Delivery Capacity &amp; Festival Dates
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="set-max">Max orders per day</Label>
                <Input
                  id="set-max"
                  type="number"
                  min={1}
                  max={50}
                  value={maxOrdersPerDay}
                  onChange={(e) => setMaxOrdersPerDay(e.target.value)}
                  className="min-h-[44px] max-w-[140px] rounded-xl text-base font-semibold"
                />
                <p className="text-xs text-muted-foreground">
                  Shows a rush warning in the calendar and order form when
                  deliveries reach this limit.
                </p>
              </div>

              <div className="border-t border-border pt-4 space-y-3">
                <Label>Festival dates</Label>
                <div className="flex flex-wrap gap-2">
                  <Input
                    type="date"
                    value={newFestDate}
                    onChange={(e) => setNewFestDate(e.target.value)}
                    className="min-h-[42px] w-40 rounded-xl text-sm"
                  />
                  <Input
                    placeholder="Festival name (e.g. Diwali)"
                    value={newFestName}
                    onChange={(e) => setNewFestName(e.target.value)}
                    className="min-h-[42px] flex-1 min-w-[140px] rounded-xl text-sm"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleAddFestival}
                    className="min-h-[42px] rounded-full gap-1 px-4"
                  >
                    <Plus className="h-4 w-4" />
                    Add
                  </Button>
                </div>

                {festivalDates.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {festivalDates.map((f) => (
                      <span
                        key={f.date}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/50 bg-[#FFFDF9] px-3 py-1 text-xs font-medium text-foreground dark:bg-[#24111B]"
                      >
                        <span className="text-[#D4AF37]">★</span>
                        {formatDateDDMMYYYY(f.date)} · {f.name}
                        <button
                          type="button"
                          onClick={() => handleRemoveFestival(f.date)}
                          aria-label={`Remove ${f.name}`}
                          className="ml-0.5 rounded-full p-0.5 hover:bg-muted"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* 5. WhatsApp Message Templates */}
          <Card
            className={
              activeSection === "templates" ? "rounded-[24px]" : "hidden"
            }
          >
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 font-serif text-lg">
                <MessageCircle className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
                WhatsApp Message Templates
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                <span>Tokens:</span>
                {["{name}", "{order_no}", "{amount}", "{date}", "{boutique}"].map(
                  (token) => (
                    <span
                      key={token}
                      className="rounded-full bg-[#B84C74]/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#7A1F48] dark:bg-[#B84C74]/25 dark:text-[#F4C4D7]"
                    >
                      {token}
                    </span>
                  )
                )}
              </div>

              <div className="rounded-2xl border border-border bg-muted/20 p-3 space-y-1.5">
                <Label htmlFor="tpl-ready" className="text-xs font-semibold">
                  Order Ready
                </Label>
                <Textarea
                  id="tpl-ready"
                  rows={2}
                  value={msgReadyTemplate}
                  onChange={(e) => setMsgReadyTemplate(e.target.value)}
                  className="rounded-xl text-sm"
                />
              </div>

              <div className="rounded-2xl border border-border bg-muted/20 p-3 space-y-1.5">
                <Label htmlFor="tpl-balance" className="text-xs font-semibold">
                  Pending Balance Reminder
                </Label>
                <Textarea
                  id="tpl-balance"
                  rows={2}
                  value={msgBalanceTemplate}
                  onChange={(e) => setMsgBalanceTemplate(e.target.value)}
                  className="rounded-xl text-sm"
                />
              </div>

              <div className="rounded-2xl border border-border bg-muted/20 p-3 space-y-1.5">
                <Label htmlFor="tpl-reminder" className="text-xs font-semibold">
                  Delivery Date Reminder
                </Label>
                <Textarea
                  id="tpl-reminder"
                  rows={2}
                  value={msgReminderTemplate}
                  onChange={(e) => setMsgReminderTemplate(e.target.value)}
                  className="rounded-xl text-sm"
                />
              </div>
            </CardContent>
          </Card>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-2xl bg-destructive/10 px-4 py-2.5 text-sm text-destructive"
          >
            {error}
          </p>
        )}

        {saved && (
          <p className="flex items-center gap-1.5 text-sm font-medium text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            Settings saved
          </p>
        )}

        <div className="sticky bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-20 flex justify-end md:bottom-4">
          <Button
            type="submit"
            disabled={isPending}
            className="w-full min-h-[50px] rounded-full bg-[#7A1F48] px-8 text-base font-semibold text-white shadow-lg hover:bg-[#64183a] sm:w-auto"
          >
            {isPending ? "Saving..." : "Save settings"}
          </Button>
        </div>
      </form>

      {/* Evening Push Notifications */}
      <Card
        className={
          activeSection === "security" ? "rounded-[24px]" : "hidden"
        }
      >
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 font-serif text-lg">
            <Bell className="h-5 w-5 text-[#7A1F48] dark:text-[#D4AF37]" />
            Evening Delivery Alerts (Push)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Get a daily evening notification on this device showing how many
            deliveries are due tomorrow.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={handleEnablePush}
              className="min-h-[44px] rounded-full gap-1.5 bg-card px-5"
            >
              <Bell className="h-4 w-4" />
              Enable on this device
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={handleDisablePush}
              className="min-h-[44px] rounded-full gap-1.5 bg-card px-5"
            >
              <BellOff className="h-4 w-4" />
              Disable
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={isPending}
              onClick={handleTestPush}
              className="min-h-[44px] rounded-full px-5"
            >
              Send test alert
            </Button>
          </div>
          {pushStatus && (
            <p className="text-xs font-medium text-muted-foreground">
              {pushStatus}
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
