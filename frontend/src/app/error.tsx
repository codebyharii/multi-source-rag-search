"use client";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center" role="alert">
      <h1 className="text-2xl font-extrabold">Something went wrong</h1>
      <p className="max-w-sm text-sm text-muted">{error.message || "An unexpected error occurred."}</p>
      <button onClick={reset} className="mt-3 cursor-pointer rounded-[8px] bg-primary px-5 py-2.5 text-sm font-medium text-white hover:bg-primary-hover">Try again</button>
    </div>
  );
}
