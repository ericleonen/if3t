import { Suspense } from "react";
import { AuthForm } from "@/components/AuthForm";
import { authPageProps } from "@/lib/server/auth-page";

export const metadata = { title: "New password · if3t" };

export default function Page() {
  return (
    <Suspense>
      <AuthForm mode="reset" {...authPageProps()} />
    </Suspense>
  );
}
