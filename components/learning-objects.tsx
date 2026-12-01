import Image from "next/image";

/** Detailed pixel vignettes share the orchard's palette and natural ground line. */
export function LearningObjects() {
  return <section className="learning-world" aria-label="A place to keep learning">
    <section aria-labelledby="explore-title">
      <Image className="learning-world-art" src="/images/learning-books.webp" width={768} height={512} sizes="(max-width: 540px) 96px, 208px" alt="" />
      <h2 id="explore-title">Follow a structured path</h2><p>Choose a topic. Start with the foundations and connect ideas through short lessons.</p>
    </section>
    <section aria-labelledby="understand-title">
      <Image className="learning-world-art" src="/images/learning-lantern.webp" width={768} height={512} sizes="(max-width: 540px) 96px, 208px" alt="" />
      <h2 id="understand-title">Put ideas into words</h2><p>Practice explaining what you learn, with feedback to help you work through mistakes.</p>
    </section>
    <section aria-labelledby="keep-title">
      <Image className="learning-world-art" src="/images/learning-sapling.webp" width={768} height={512} sizes="(max-width: 540px) 96px, 208px" alt="" />
      <h2 id="keep-title">Keep what you learn</h2><p>Revisit concepts over time, with review that responds to your practice.</p>
    </section>
  </section>;
}
