import { PasswordGenerator } from "@/components/password-generator";

export default function Home() {
  return (
    <div className="min-h-screen bg-zinc-50 px-4 py-10 text-zinc-950 dark:bg-black dark:text-zinc-50">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6">
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">Password</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            用 shadcn 风格组件做的密码生成器（Next.js App Router）。
          </p>
        </div>
        <PasswordGenerator />
      </main>
    </div>
  );
}
