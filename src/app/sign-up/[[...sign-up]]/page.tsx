import { SignUp } from "@clerk/nextjs";
import { Suspense } from "react";
import { Logo } from "@/components/saize/logo";

export default function SignUpPage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 p-6">
      <Logo />
      <Suspense>
        <SignUp />
      </Suspense>
    </main>
  );
}
