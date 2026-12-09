import { Suspense } from "react";
import { connection } from "next/server";
import { getPinStatus } from "@/features/auth/actions";
import {
  listGarmentTypes,
  listMeasurementFieldDefs,
} from "@/features/measurements/actions";
import { getBoutiqueSettings } from "@/features/settings/actions";
import { BoutiqueSettingsClient } from "@/features/settings/components/boutique-settings-client";

async function BoutiqueSettingsLoader() {
  await connection();
  const [settings, garmentTypes, fieldDefs, pinStatus] = await Promise.all([
    getBoutiqueSettings(),
    listGarmentTypes({ includeInactive: true }),
    listMeasurementFieldDefs(),
    getPinStatus(),
  ]);
  return (
    <BoutiqueSettingsClient
      initialSettings={settings}
      initialGarmentTypes={garmentTypes}
      initialFieldDefs={fieldDefs}
      initialHasPin={pinStatus.hasPin}
    />
  );
}

export default function BoutiqueSettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-48 animate-pulse rounded-full bg-muted" />
          <div className="h-48 w-full animate-pulse rounded-[24px] bg-muted" />
        </div>
      }
    >
      <BoutiqueSettingsLoader />
    </Suspense>
  );
}
