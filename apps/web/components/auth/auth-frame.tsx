import type { ReactNode } from "react";

/** The centered card that signing in, and everything around it, happens in. */
export function AuthFrame({
  title,
  description,
  footer,
  children,
}: {
  title: string;
  description?: string;
  /** Small print under the card. */
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="pt-safe pb-safe flex min-h-dvh items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="bg-card border-border space-y-6 rounded-3xl border p-6 shadow-sm sm:p-8">
          <div className="space-y-2 text-center">
            <h1 className="font-display text-foreground text-4xl">{title}</h1>
            {description && (
              <p className="text-muted-foreground">{description}</p>
            )}
          </div>
          {children}
        </div>
        {footer && (
          <p className="text-muted-foreground mt-4 text-center text-sm">
            {footer}
          </p>
        )}
      </div>
    </main>
  );
}
