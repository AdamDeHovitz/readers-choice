"use client";

import { signIn } from "next-auth/react";

/** Apple's rules: black or white, its logo, and no smaller than Google's. */
export function AppleSignInButton({ redirectTo }: { redirectTo: string }) {
  return (
    <button
      onClick={() => signIn("apple", { redirectTo })}
      className="flex h-12 w-full items-center justify-center gap-3 rounded-xl bg-black px-6 font-bold text-white transition-opacity hover:opacity-85"
    >
      <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden>
        <path
          fill="currentColor"
          d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z"
        />
      </svg>
      Sign in with Apple
    </button>
  );
}
