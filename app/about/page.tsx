import type { Metadata } from "next";
import Link from "next/link";
import { socialImage } from "@/lib/site-metadata";
import "./about.css";

const title = "About Newton";
const description = "Newton is an AI learning app for self-directed learners, combining structured courses, written-answer practice, feedback, and spaced review.";

export const metadata: Metadata = {
  title, description, alternates: { canonical: "/about" },
  openGraph: { type: "website", siteName: "Newton", title, description, url: "/about", images: [socialImage] },
  twitter: { card: "summary_large_image", title, description, images: [socialImage] },
};

export default function AboutPage() {
  return <main id="main-content" tabIndex={-1} className="page-shell about-page">
    <h1>About Newton</h1>
    <p className="about-intro">A place to follow your curiosity and practice what you learn.</p>
    <section aria-labelledby="about-what">
      <h2 id="about-what">What is Newton?</h2>
      <p>Newton, at newton.computer, is an AI learning app for self-directed learners. Bring a topic you want to understand, and Newton turns it into a structured course with short lessons, questions, and feedback.</p>
      <p>You work through ideas one chapter at a time. Written answers give you a chance to explain your thinking, and spaced review brings concepts back for further practice.</p>
    </section>
    <section aria-labelledby="about-why">
      <h2 id="about-why">Why practice belongs in the lesson</h2>
      <p>Reading an explanation can feel clear before you can explain it yourself. Newton puts questions and reflection alongside lessons so you can notice gaps, use feedback, and try again.</p>
      <p>The learning loop draws on research into retrieval practice, spaced practice, and pretesting. These studies inform the design; they do not establish learning outcomes from Newton itself. <Link href="/#research-title">Read about the method and its sources.</Link></p>
    </section>
    <section aria-labelledby="about-ai">
      <h2 id="about-ai">Learning with AI</h2>
      <p>AI generates Newton’s lessons, questions, and written-answer feedback. It can make mistakes. Check important claims against reliable sources and treat automated grading as feedback to consider.</p>
    </section>
    <Link href="/" className="button-primary">Explore Newton</Link>
  </main>;
}
