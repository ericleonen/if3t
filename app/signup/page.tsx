import { Suspense } from "react";
import { AuthForm } from "@/components/AuthForm";
import { authPageProps } from "@/lib/server/auth-page";

export const metadata = { title: "Create account · if3t" };

export default function Page() {
  return (
    <Suspense>
      <AuthForm mode="signup" {...authPageProps()} />
    </Suspense>
  );
}
