"use client";

import { signOut } from "next-auth/react";
import { Button } from "@/components/ui/button";

/**
 * Under the top bar while signed in as the shared demo account: says the
 * club is a sample and nothing is saved, with the two ways out.
 */
export function DemoBanner() {
  return (
    <div className="bg-sage-100 border-border border-b">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2">
        <p className="text-foreground basis-full text-sm sm:flex-1 sm:basis-auto">
          <span className="font-bold">You&apos;re in a demo club.</span> Look
          around: changes aren&apos;t saved.
        </p>
        <div className="-ml-3 flex gap-2 sm:ml-0">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => signOut({ callbackUrl: "/" })}
          >
            Exit demo
          </Button>
          {/* Outline: the page keeps the one rust button. */}
          <Button
            size="sm"
            variant="outline"
            onClick={() => signOut({ callbackUrl: "/login" })}
          >
            Start your own club
          </Button>
        </div>
      </div>
    </div>
  );
}
