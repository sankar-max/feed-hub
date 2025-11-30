import { createAuthClient } from "better-auth/react"
import { redirect } from "next/navigation";
export const authClient = createAuthClient({

 /** The base URL of the server (optional if you're using the same domain) */
 baseURL: "http://localhost:3000"
})

export const signInWithGoogle = async () => {
 const data = await authClient.signIn.social({
  provider: "google",
 });

 if (data.data) {
  redirect("/dashboard")
 }
};