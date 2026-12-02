import { redirect } from "next/navigation";
import { currentUser } from "@/lib/access";
import { LoginForm } from "@/components/login-form";
import Image from "next/image";
import { LearningObjects } from "@/components/learning-objects";
import { LandingStory } from "@/components/landing-story";
import type { Metadata } from "next";
import "./login.css";

export const metadata: Metadata = {
  title: "Newton | Follow your curiosity",
  description: "Turn a topic you want to learn into a structured course, with short lessons, practice, feedback, and review to help you build understanding over time.",
};

export default async function LoginPage() {
  if (await currentUser()) redirect("/");
  return <main id="main-content" tabIndex={-1} className="login-page">
    <div className="login-illustration">
      <Image
        src="/images/newton-under-apple-tree.webp"
        alt="Pixel art of Isaac Newton reading beneath an apple tree, an apple in his hand."
        width={1254}
        height={1254}
        sizes="(max-width: 540px) 192px, (max-width: 900px) 272px, 620px"
        preload
      />
      <svg className="login-butterfly" aria-hidden="true" viewBox="0 0 20 16" shapeRendering="crispEdges"><path fill="#683c20" d="M1 1h5v2h2v3h4V3h2V1h5v7h-3v2h2v4h-5v-2h-2v4H9v-4H7v2H2v-4h2V8H1z"/><path fill="#e78423" d="M2 2h3v2h2v4H4V6H2zm12 2h2V2h2v4h-2v2h-3V5h1zM4 10h3v2H4zm9 0h3v2h-3z"/><path fill="#f9d478" d="M3 3h2v2H3zm12 0h2v2h-2z"/></svg>
    </div>
    <section className="login-welcome" aria-labelledby="login-title">
      <h1 id="login-title"><span>Follow your curiosity.</span><span>Build lasting understanding.</span></h1>
      <p className="login-tagline">Newton turns a topic you want to learn into a structured course, with short lessons, practice, feedback, and review to help you build understanding over time.</p>
      <section id="start-learning" tabIndex={-1} aria-labelledby="start-learning-title">
        <h2 id="start-learning-title" className="login-start-title">Your next question is a place to start.</h2>
        <p className="login-start-help">Sign up or sign in with an email code. No password required.</p>
        <LoginForm />
      </section>
    </section>
    <LearningObjects />
    <LandingStory />
  </main>;
}
