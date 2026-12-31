import { cva, type VariantProps } from "class-variance-authority";
import type { HTMLAttributes } from "react";
import { cn } from "../../lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-medium leading-none transition-colors",
  {
    variants: {
      variant: {
        default: "border-[#24527a] bg-[#10253a] text-[#9bd1ff]",
        secondary: "border-[#30445a] bg-[#111b2a] text-[#aebed0]",
        success: "border-[#24563f] bg-[#10251d] text-[#8fe0b3]",
        destructive: "border-[#673d43] bg-[#29181d] text-[#f0a0a9]",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export type BadgeProps = HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>;

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />;
}
