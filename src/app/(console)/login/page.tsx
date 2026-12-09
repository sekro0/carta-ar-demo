import { Suspense } from "react";
import { isDemoMode } from "@/lib/demo-accounts";
import { LoginForms } from "./LoginForms";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function LoginPage({ searchParams }: Props) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center gap-10 px-6 py-16">
      <header>
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">Personal</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight">Acceso al salón y la cocina</h1>
      </header>
      <Suspense>
        <Forms searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Forms({ searchParams }: Props) {
  const { next } = await searchParams;
  return <LoginForms next={typeof next === "string" ? next : ""} demo={isDemoMode()} />;
}
