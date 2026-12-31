import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "../../lib/ui";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md font-medium transition-all outline-none focus-visible:ring-2 focus-visible:ring-[#62b5fb] focus-visible:ring-offset-2 focus-visible:ring-offset-[#080d17] disabled:pointer-events-none disabled:opacity-50 active:translate-y-px",
  {
    variants: {
      variant: {
        default: "border border-[#398fdb] bg-[#237fc5] text-white shadow-sm hover:border-[#62b5fb] hover:bg-[#2e8ed7]",
        secondary: "border border-[#29394e] bg-[#111b2a] text-[#b8c9d9] shadow-sm hover:border-[#398fdb] hover:bg-[#162438] hover:text-[#d7ecff]",
        ghost: "text-[#9cb4c9] hover:bg-[#14263a] hover:text-[#d7ecff]",
        outline: "border border-[#30445a] bg-transparent text-[#b8c9d9] shadow-sm hover:border-[#398fdb] hover:bg-[#102036] hover:text-[#d7ecff]",
      },
      size: {
        default: "h-9 px-4 text-xs",
        sm: "h-8 rounded-md px-3 text-[11px]",
        icon: "size-9",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean };

export function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: ButtonProps) {
  const Component = asChild ? Slot : "button";
  return (
    <Component className={cn(buttonVariants({ variant, size }), className)} {...props} />
  );
}
