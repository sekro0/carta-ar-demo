import type { Viewport } from "next";

export const viewport: Viewport = { themeColor: "#111214", colorScheme: "dark" };

export default function ConsoleLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="theme-console flex min-h-dvh flex-1 flex-col bg-background text-foreground">
      {children}
    </div>
  );
}
