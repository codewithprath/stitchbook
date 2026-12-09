import { cn } from "@/lib/utils";

export function DressFormMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("h-9 w-9 shrink-0", className)}
      aria-hidden="true"
    >
      {/* Stand */}
      <path
        d="M24 34V44M17 44H31"
        stroke="#D4AF37"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* Neck finial */}
      <circle cx="24" cy="6" r="2.5" fill="#D4AF37" />
      {/* Dress form bodice */}
      <path
        d="M17 11C17 9.5 19.5 8.5 24 8.5C28.5 8.5 31 9.5 31 11L29 19C28.6 20.8 29.8 23.2 31.5 26C33 28.5 33.5 32 32 33.5H16C14.5 32 15 28.5 16.5 26C18.2 23.2 19.4 20.8 19 19L17 11Z"
        fill="#7A1F48"
        stroke="#D4AF37"
        strokeWidth="1.6"
      />
      {/* Gold measuring tape draped across */}
      <path
        d="M15 15C18.5 18.5 22 19.5 28 21.5C32 22.8 34.5 26 35.5 29"
        stroke="#D4AF37"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeDasharray="2.5 2.5"
      />
    </svg>
  );
}

export function StitchBookLogo({
  variant = "default",
  showTagline = false,
  className,
}: {
  variant?: "default" | "sidebar";
  showTagline?: boolean;
  className?: string;
}) {
  const isSidebar = variant === "sidebar";
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <DressFormMark className={showTagline ? "h-10 w-10" : "h-8 w-8"} />
      <div className="leading-none">
        <span
          style={{ fontFamily: "var(--font-heading)" }}
          className={cn(
            "block font-semibold tracking-tight",
            showTagline ? "text-2xl" : "text-xl",
            isSidebar ? "text-[#FFF6EE]" : "text-[#7A1F48] dark:text-[#FFF6EE]"
          )}
        >
          StitchBook
        </span>
        {showTagline && (
          <span
            className={cn(
              "mt-1 block text-[11px] font-medium tracking-wider",
              isSidebar ? "text-[#D4AF37]" : "text-[#B84C74] dark:text-[#D4AF37]"
            )}
          >
            Manage · Stitch · Grow
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * Faint gold dashed sewing-pattern line drawing for the right side of order cards.
 * Always sits behind content with pointer-events-none.
 */
export function SewingPatternOverlay() {
  return (
    <svg
      viewBox="0 0 120 110"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 h-24 w-24 select-none opacity-25 dark:opacity-20"
      aria-hidden="true"
    >
      <path
        d="M28 16L48 12C54 28 72 28 78 12L98 16L88 46C94 64 96 84 94 98H32C30 84 32 64 38 46L28 16Z"
        stroke="#D4AF37"
        strokeWidth="1.5"
        strokeDasharray="4 3"
      />
      <path
        d="M63 26V94M56 38L63 32L70 38M56 76L63 82L70 76"
        stroke="#D4AF37"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function SewingMachineIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 180 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("h-28 w-40 shrink-0", className)}
      aria-hidden="true"
    >
      {/* Soft warm halo */}
      <circle cx="95" cy="62" r="50" fill="#F9E8EE" className="dark:opacity-15" />
      {/* Draping fabric */}
      <path
        d="M28 96C48 84 82 88 106 96L98 108H24L28 96Z"
        fill="#B84C74"
        opacity="0.85"
      />
      {/* Machine base */}
      <rect x="34" y="84" width="114" height="16" rx="8" fill="#2A1620" />
      {/* Machine arm */}
      <path
        d="M118 84V44C118 34 110 28 100 28H64C54 28 48 34 48 44V58H64V46H98V84H118Z"
        fill="#2A1620"
      />
      {/* Gold flywheel & spool */}
      <circle cx="128" cy="48" r="11" stroke="#D4AF37" strokeWidth="3.5" />
      <rect x="82" y="16" width="10" height="12" rx="2" fill="#D4AF37" />
      {/* Needle */}
      <path d="M56 58V78" stroke="#D4AF37" strokeWidth="2" strokeLinecap="round" />
      {/* Thread spool */}
      <rect x="148" y="84" width="14" height="16" rx="3" fill="#7A1F48" />
      <rect x="146" y="82" width="18" height="3" rx="1.5" fill="#D4AF37" />
      <rect x="146" y="99" width="18" height="3" rx="1.5" fill="#D4AF37" />
    </svg>
  );
}

export function DressBannerIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 88 108"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("h-24 w-20 shrink-0", className)}
      aria-hidden="true"
    >
      {/* Hanger / Finial */}
      <circle cx="44" cy="10" r="3.5" fill="#D4AF37" />
      <path d="M44 13.5V19" stroke="#D4AF37" strokeWidth="2.2" />
      {/* Bodice */}
      <path
        d="M31 23C31 20 36 18.5 44 18.5C52 18.5 57 20 57 23L53 39H35L31 23Z"
        fill="#B84C74"
        stroke="#D4AF37"
        strokeWidth="1.5"
      />
      {/* Flared Anarkali Skirt */}
      <path
        d="M35 39H53L69 90C61 95 27 95 19 90L35 39Z"
        fill="#9B2D5E"
        stroke="#D4AF37"
        strokeWidth="1.5"
      />
      {/* Gold hem & pleats */}
      <path
        d="M22 85C34 89 54 89 66 85"
        stroke="#D4AF37"
        strokeWidth="2"
        strokeDasharray="3 2"
      />
      <path
        d="M44 39V90M39 39L32 88M49 39L56 88"
        stroke="#D4AF37"
        strokeWidth="1"
        opacity="0.6"
      />
    </svg>
  );
}

