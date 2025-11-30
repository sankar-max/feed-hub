"use server";
import { auth } from "@/lib/auth"
import { headers } from "next/headers";
import { redirect } from "next/navigation";

export const signIn = async () => {
 await auth.api.signInEmail({
  body: {
   email: "user@email.com",
   password: "password",
  }
 })
 redirect("/dashboard")
}

export const signUp = async () => {
 await auth.api.signUpEmail({
  body: {
   name: "user",
   email: "user@email.com",
   password: "password",
  }
 })
 redirect("/dashboard")
}
export const signOut = async () => {
 await auth.api.signOut()
 redirect("/sign-in")
}

export const someAuthenticatedAction = async () => {
 "use server";
 const session = await auth.api.getSession({
  headers: await headers()
 })
 return session
};

