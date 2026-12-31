import type { InputHTMLAttributes } from "react";
import { cn } from "../../lib/utils";

export function Input({ className, type, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      data-slot="input"
      type={type}
      className={cn(
        "flex h-9 w-full min-w-0 rounded-md border border-[#30445a] bg-[#090f19] px-3 py-1 text-sm text-[#e3e9f2] shadow-sm outline-none transition-colors placeholder:text-[#71859a] focus-visible:border-[#398fdb] focus-visible:ring-2 focus-visible:ring-[#398fdb]/30 disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}
