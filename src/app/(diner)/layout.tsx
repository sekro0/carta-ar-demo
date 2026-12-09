import type { Viewport } from "next";

export const viewport: Viewport = { themeColor: "#F6F4EF", colorScheme: "light" };

export default function DinerLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="theme-editorial flex min-h-dvh flex-1 justify-center bg-background text-foreground">
      <div className="w-full max-w-[430px]">{children}</div>
    </div>
  );
}
