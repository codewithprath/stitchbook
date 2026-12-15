"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ChevronRight, Phone, Plus, Scissors } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { upsertKarigar } from "@/features/karigars/actions";
import { AddKarigarJobDialog } from "@/features/karigars/components/add-karigar-job-dialog";
import type { KarigarsListData } from "@/features/karigars/types";
import { formatINR } from "@/lib/format";

export function KarigarsListClient({ data }: { data: KarigarsListData }) {
  const router = useRouter();
  const [addOpen, setAddOpen] = useState(false);
  const [jobOpen, setJobOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [speciality, setSpeciality] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleAddKarigar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await upsertKarigar({
        name,
        phone: phone || undefined,
        speciality: speciality || undefined,
        notes: notes || undefined,
        isActive: true,
      });
      if (!res.ok) {
        setError(res.error ?? "Could not add karigar.");
        return;
      }
      setAddOpen(false);
      setName("");
      setPhone("");
      setSpeciality("");
      setNotes("");
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <Link
            href="/more"
            className="inline-flex min-h-[36px] items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to More
          </Link>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight">
            Karigars
          </h1>
          <p className="text-sm text-muted-foreground">
            Track outside workers for pico/fall, hooks, tarpai, and embroidery
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {data.karigars.length > 0 && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setJobOpen(true)}
              className="min-h-[48px] rounded-full border-[#D4AF37] px-5 font-semibold"
            >
              <Plus className="mr-1.5 h-4 w-4" />
              Add job
            </Button>
          )}
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              setError(null);
              setAddOpen(true);
            }}
            className="min-h-[48px] rounded-full px-5 font-semibold"
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Add karigar
          </Button>
        </div>
      </div>

      {data.karigars.length === 0 ? (
        <Card className="flex flex-col items-center justify-center gap-2 rounded-[24px] p-10 text-center">
          <Scissors className="h-10 w-10 text-[#B84C74]" />
          <p className="font-serif text-lg font-semibold">No karigars yet</p>
          <p className="text-sm text-muted-foreground">
            Add an outside worker to assign pico/fall, hooks, or tarpai jobs.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {data.karigars.map((k) => {
            const pending = k.pending_amount ?? 0;
            const activeJobs = k.active_jobs_count ?? 0;
            return (
              <Link
                key={k.id}
                href={`/more/karigars/${k.id}`}
                className="flex min-h-[76px] items-center justify-between gap-3 rounded-[24px] border border-border bg-card p-4 shadow-sm hover:bg-accent/40"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-semibold text-base">{k.name}</p>
                    {activeJobs > 0 && (
                      <Badge variant="secondary" className="rounded-full text-xs">
                        {activeJobs} active
                      </Badge>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    {k.phone && (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3 w-3" />
                        {k.phone}
                      </span>
                    )}
                    {k.speciality && <span>{k.speciality}</span>}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="text-right">
                    <p className="text-[11px] text-muted-foreground">Pending</p>
                    <p
                      className={`text-sm font-bold ${
                        pending > 0
                          ? "text-[#EF4444]"
                          : "text-muted-foreground"
                      }`}
                    >
                      {formatINR(pending)}
                    </p>
                  </div>
                  <ChevronRight className="h-5 w-5 text-muted-foreground" />
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* Add Karigar Sheet */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-md rounded-[24px]">
          <DialogHeader>
            <DialogTitle className="font-serif text-xl">
              Add Karigar
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddKarigar} className="space-y-3.5 pt-1">
            <div className="space-y-1.5">
              <Label htmlFor="k-name">Name *</Label>
              <Input
                id="k-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                placeholder="e.g. Sunita"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="k-phone">Phone (optional)</Label>
              <Input
                id="k-phone"
                type="tel"
                inputMode="numeric"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="10-digit mobile"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="k-spec">Speciality (optional)</Label>
              <Input
                id="k-spec"
                value={speciality}
                onChange={(e) => setSpeciality(e.target.value)}
                placeholder="e.g. Pico/Fall, Tarpai"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="k-notes">Notes (optional)</Label>
              <Textarea
                id="k-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
            {error && (
              <p className="rounded-xl bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {error}
              </p>
            )}
            <Button
              type="submit"
              disabled={isPending}
              className="w-full min-h-[48px] rounded-full bg-[#7A1F48] text-white"
            >
              {isPending ? "Saving..." : "Save karigar"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <AddKarigarJobDialog
        open={jobOpen}
        onOpenChange={setJobOpen}
        karigars={data.karigars}
        workTypes={data.workTypes}
        orders={data.orders}
      />
    </div>
  );
}
