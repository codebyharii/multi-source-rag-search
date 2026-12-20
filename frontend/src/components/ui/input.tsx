"use client";

import { forwardRef, useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/cn";

interface Props extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  icon?: React.ReactNode;
  /** Rendered on the right of the label row (e.g. "Forgot password?") */
  labelAction?: React.ReactNode;
}

export const Input = forwardRef<HTMLInputElement, Props>(function Input({ label, error, hint, icon, labelAction, className, id, type, ...rest }, ref) {
  const auto = useId();
  const inputId = id ?? auto;
  const [show, setShow] = useState(false);
  const isPassword = type === "password";
  return (
    <div className="w-full">
      {(label || labelAction) && (
        <div className="mb-1.5 flex items-center justify-between">
          {label && <label htmlFor={inputId} className="text-sm font-medium">{label}</label>}
          {labelAction}
        </div>
      )}
      <div className="relative">
        {icon && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">{icon}</span>}
        <input
          ref={ref}
          id={inputId}
          type={isPassword && show ? "text" : type}
          aria-invalid={!!error}
          aria-describedby={error ? `${inputId}-err` : hint ? `${inputId}-hint` : undefined}
          className={cn(
            "h-10 w-full rounded-[8px] border bg-surface px-3 text-sm placeholder:text-muted/70 transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-[var(--ring)]",
            !!icon && "pl-9",
            isPassword && "pr-10",
            error ? "border-danger" : "border-border",
            className,
          )}
          {...rest}
        />
        {isPassword && (
          <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded p-1.5 text-muted transition-colors hover:text-foreground">
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        )}
      </div>
      {error ? (
        <p id={`${inputId}-err`} role="alert" className="mt-1 text-xs text-danger">{error}</p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="mt-1 text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  );
});
