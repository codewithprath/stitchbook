import { Suspense } from "react";
import { connection } from "next/server";
import {
  listGarmentTypes,
  listMeasurementFieldDefs,
} from "@/features/measurements/actions";
import { MeasurementFieldsSettingsClient } from "@/features/measurements/components/measurement-fields-settings-client";

async function MeasurementFieldsLoader() {
  await connection();
  const [garmentTypes, fields] = await Promise.all([
    listGarmentTypes({ includeInactive: true }),
    listMeasurementFieldDefs(),
  ]);
  return (
    <MeasurementFieldsSettingsClient
      initialGarmentTypes={garmentTypes}
      initialFields={fields}
    />
  );
}

export default function MeasurementFieldsSettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-48 animate-pulse rounded bg-stone-200" />
          <div className="h-48 w-full animate-pulse rounded bg-stone-200" />
        </div>
      }
    >
      <MeasurementFieldsLoader />
    </Suspense>
  );
}

