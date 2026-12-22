import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * The BHouse logo, in the variants the app needs.
 *
 *  - `mark`  the house and "B" on its own. Use it where space is tight (the
 *            collapsed sidebar, headers, the mobile auth header).
 *  - `full`  the mark with the BHouse wordmark underneath. Use it where the
 *            logo is the main brand moment (the public landing page).
 *
 * `tone="white"` is a single-colour version for dark or photo backgrounds,
 * such as the sidebar and the auth side panel.
 *
 * Size it with a height class (e.g. `h-9`); the width follows the artwork.
 */
const ARTWORK = {
  mark: {
    color: "/brand/logo-mark.png",
    white: "/brand/logo-mark-white.png",
    width: 403,
    height: 512,
  },
  full: {
    color: "/brand/logo-full.png",
    white: "/brand/logo-full-white.png",
    width: 573,
    height: 768,
  },
} as const;

interface BrandLogoProps {
  variant?: "mark" | "full";
  tone?: "color" | "white";
  className?: string;
  priority?: boolean;
}

export function BrandLogo({
  variant = "mark",
  tone = "color",
  className,
  priority = false,
}: BrandLogoProps) {
  const art = ARTWORK[variant];
  return (
    <Image
      src={art[tone]}
      alt="BHouse"
      width={art.width}
      height={art.height}
      priority={priority}
      className={cn("h-9 w-auto shrink-0", className)}
    />
  );
}
