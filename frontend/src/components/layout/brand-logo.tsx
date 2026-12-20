import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

type BrandLogoProps = {
  href: string;
  compact?: boolean;
  className?: string;
};

export function BrandLogo({
  href,
  compact = false,
  className,
}: BrandLogoProps) {
  return (
    <Link
      href={href}
      aria-label="OFlow"
      className={cn(
        "relative inline-flex h-10 shrink-0 items-center overflow-hidden rounded-md bg-black",
        compact ? "w-10" : "w-36",
        className,
      )}
    >
      <Image
        src="/logo.jpg"
        alt=""
        fill
        sizes={compact ? "40px" : "144px"}
        priority
        className="object-cover"
        style={compact ? { transform: "scale(2.8)", transformOrigin: "left center" } : undefined}
      />
    </Link>
  );
}
