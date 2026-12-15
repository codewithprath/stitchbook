import Link from "next/link";
import {
  BarChart3,
  CalendarDays,
  Camera,
  ChevronRight,
  Gem,
  Images,
  LogOut,
  Receipt,
  Ruler,
  Scissors,
  Store,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { logout } from "@/features/auth/actions";

export default function MorePage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">More</h1>

      <Link href="/orders/scan" className="block">
        <Card className="transition-colors hover:bg-muted/50">
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-rose-50 text-rose-900 dark:bg-rose-950/60 dark:text-rose-200">
                <Camera className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-base">Scan Old Slip</CardTitle>
                <CardDescription>
                  Capture a paper slip to prefill customer, measurements &amp; order
                </CardDescription>
              </div>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-stone-400" />
          </CardHeader>
        </Card>
      </Link>

      <Link href="/investments" className="block">
        <Card className="transition-colors hover:bg-muted/50">
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-rose-50 text-rose-900 dark:bg-rose-950/60 dark:text-rose-200">
                <Receipt className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-base">Investments</CardTitle>
                <CardDescription>
                  Track thread, lining, rent, and receipt photos
                </CardDescription>
              </div>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-stone-400" />
          </CardHeader>
        </Card>
      </Link>

      <Link href="/more/karigars" className="block">
        <Card className="transition-colors hover:bg-muted/50">
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-rose-50 text-rose-900 dark:bg-rose-950/60 dark:text-rose-200">
                <Scissors className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-base">Karigars</CardTitle>
                <CardDescription>
                  Outside workers for pico/fall, hooks, tarpai &amp; dues
                </CardDescription>
              </div>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-stone-400" />
          </CardHeader>
        </Card>
      </Link>

      <Link href="/jewellery" className="block">
        <Card className="transition-colors hover:bg-muted/50">
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-rose-50 text-rose-900 dark:bg-rose-950/60 dark:text-rose-200">
                <Gem className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-base">Jewellery</CardTitle>
                <CardDescription>
                  Wholesale purchases, online &amp; shop sales, and profit
                </CardDescription>
              </div>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-stone-400" />
          </CardHeader>
        </Card>
      </Link>

      <Link href="/reports" className="block">
        <Card className="transition-colors hover:bg-muted/50">
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-rose-50 text-rose-900 dark:bg-rose-950/60 dark:text-rose-200">
                <BarChart3 className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-base">Reports &amp; Exports</CardTitle>
                <CardDescription>
                  Monthly profit, garment trends, and Excel exports
                </CardDescription>
              </div>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-stone-400" />
          </CardHeader>
        </Card>
      </Link>

      <Link href="/calendar" className="block">
        <Card className="transition-colors hover:bg-muted/50">
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-rose-50 text-rose-900 dark:bg-rose-950/60 dark:text-rose-200">
                <CalendarDays className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-base">Delivery Calendar</CardTitle>
                <CardDescription>
                  Month &amp; week view, daily load, and urgent deliveries
                </CardDescription>
              </div>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-stone-400" />
          </CardHeader>
        </Card>
      </Link>

      <Link href="/gallery" className="block">
        <Card className="transition-colors hover:bg-muted/50">
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-rose-50 text-rose-900 dark:bg-rose-950/60 dark:text-rose-200">
                <Images className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-base">Design Gallery</CardTitle>
                <CardDescription>
                  Finished pieces &amp; customer slideshow
                </CardDescription>
              </div>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-stone-400" />
          </CardHeader>
        </Card>
      </Link>

      <Link href="/more/settings" className="block">
        <Card className="transition-colors hover:bg-muted/50">
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-rose-50 text-rose-900 dark:bg-rose-950/60 dark:text-rose-200">
                <Store className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-base">Boutique Settings</CardTitle>
                <CardDescription>
                  Name, logo, UPI ID, address, phone, and receipt footer
                </CardDescription>
              </div>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-stone-400" />
          </CardHeader>
        </Card>
      </Link>

      <Link href="/more/measurements" className="block">
        <Card className="transition-colors hover:bg-muted/50">
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-rose-50 text-rose-900 dark:bg-rose-950/60 dark:text-rose-200">
                <Ruler className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-base">Measurement Fields</CardTitle>
                <CardDescription>
                  Add, rename, reorder, and hide fields per garment type
                </CardDescription>
              </div>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-stone-400" />
          </CardHeader>
        </Card>
      </Link>

      <form action={logout}>
        <Button
          type="submit"
          variant="outline"
          className="w-full sm:w-auto min-h-[44px] gap-2"
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </Button>
      </form>
    </div>
  );
}
