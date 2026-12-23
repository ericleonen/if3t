import { Suspense } from "react";
import { AuthForm } from "@/components/AuthForm";
import { authPageProps } from "@/lib/server/auth-page";

export const metadata = { title: "Sign in · if3t" };

export default function Page() {
  return (
    <Suspense>
      <AuthForm mode="login" {...authPageProps()} />
    </Suspense>
  );
}
