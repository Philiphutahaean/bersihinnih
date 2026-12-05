import { redirect } from "next/navigation";

// Auth.js uses /login as its sign-in path. In local development the admin
// subdomain is unavailable, so forward this path to the explicit admin route.
export default function LoginRedirectPage() {
  redirect("/admin/login");
}
