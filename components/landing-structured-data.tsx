import { siteDescription, siteUrl } from "@/lib/site-metadata";

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite", "@id": `${siteUrl}/#website`,
      url: `${siteUrl}/`, name: "Newton", description: siteDescription, inLanguage: "en",
      about: { "@id": `${siteUrl}/#app` },
    },
    {
      "@type": "WebApplication", "@id": `${siteUrl}/#app`,
      name: "Newton", url: `${siteUrl}/`, applicationCategory: "EducationalApplication",
      operatingSystem: "Web browser",
      description: "Newton turns a topic into a structured course with short lessons, retrieval practice, written-answer feedback and spaced review.",
      isPartOf: { "@id": `${siteUrl}/#website` },
    },
  ],
};

export function LandingStructuredData() {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />;
}
