import type { ButtonHTMLAttributes } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "default";
}

const VARIANTS = {
  primary: "border-accent bg-accent text-bg font-medium enabled:hover:bg-accent/85",
  default: "border-line bg-surface text-ink enabled:hover:border-muted enabled:hover:bg-elevated",
};

export function Button({ variant = "default", className = "", ...props }: ButtonProps) {
  return (
    <button
      type="button"
      className={`inline-flex items-center gap-2 rounded-sm border px-3 py-1.5 text-left transition-colors duration-100 disabled:border-dashed disabled:border-line disabled:bg-transparent disabled:text-muted ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
}
