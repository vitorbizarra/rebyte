import type { ButtonHTMLAttributes } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "danger" | "default";
}

const VARIANTS = {
  primary: "border-ink bg-ink text-bg font-medium enabled:hover:border-accent enabled:hover:bg-accent",
  danger: "border-danger bg-danger text-bg font-medium enabled:hover:bg-danger/85",
  default: "border-line-strong bg-bg text-ink enabled:hover:border-ink",
};

export function Button({ variant = "default", className = "", ...props }: ButtonProps) {
  return (
    <button
      type="button"
      className={`inline-flex items-center gap-2 border px-3 py-1.5 text-left transition-colors duration-100 disabled:border-dashed disabled:border-line disabled:bg-transparent disabled:text-muted ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
}
