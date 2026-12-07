import type { Metadata } from "next";

export const siteUrl = "https://newton.computer";
export const siteTitle = "Newton: AI courses for self-directed learning";
export const siteDescription = "Turn a topic you’re curious about into a structured course, with short lessons, practice, and feedback to help you understand it.";
export const socialImage = {
  url: "/images/og-newton.png",
  width: 1200,
  height: 630,
  alt: "Newton: Teach yourself something new. AI courses, practice, and feedback.",
};

export const siteMetadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: siteTitle, template: "%s | Newton" },
  description: siteDescription,
  applicationName: "Newton",
  openGraph: {
    type: "website", siteName: "Newton", locale: "en_US",
    title: siteTitle, description: siteDescription, url: "/", images: [socialImage],
  },
  twitter: {
    card: "summary_large_image", title: siteTitle,
    description: siteDescription, images: [socialImage],
  },
};
