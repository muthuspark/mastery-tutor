import { PixelArrow } from "./pixel-arrow";

export function LandingStory() {
  return <div className="landing-story">
    <section className="landing-example landing-section" aria-labelledby="example-title">
      <div className="landing-section-intro">
        <p className="landing-eyebrow">A closer look</p>
        <h2 id="example-title">From “that makes sense” to “I can explain it.”</h2>
        <p>A lesson gives you a starting point. Putting an idea into your own words helps you find the gaps. Feedback gives you something specific to work on.</p>
        <p className="landing-example-note">Illustrative example, not a live lesson or a real learner’s record.</p>
      </div>
      <article className="landing-sample" aria-labelledby="sample-title">
        <header>
          <p className="landing-sample-label">Topic: How plants grow</p>
          <h3 id="sample-title">Where does a tree’s mass come from?</h3>
        </header>
        <p>Plants use light energy to turn carbon dioxide and water into sugars. Those sugars help build new plant material. Much of a tree’s dry mass comes from carbon dioxide in the air.</p>
        <dl className="landing-conversation">
          <div><dt>A question to think through</dt><dd>A sapling grows into a large tree. Why doesn’t the soil lose the same amount of mass?</dd></div>
          <div><dt>Sample learner response</dt><dd>Because the tree gets most of its food from sunlight.</dd></div>
          <div className="landing-feedback"><dt>Feedback that moves you forward</dt><dd>You’ve identified the energy source. Sunlight supplies energy, rather than the matter that builds the tree. Carbon dioxide from the air supplies much of that material. How would you explain the difference between energy and matter here?</dd></div>
        </dl>
      </article>
    </section>
    <section className="landing-philosophy landing-section" aria-labelledby="philosophy-title">
      <h2 id="philosophy-title">Curiosity starts the journey.<br />Understanding takes practice.</h2>
      <div>
        <p>You should be able to follow a question simply because it interests you. Newton gives that curiosity a path: start with the foundations, connect ideas, and work through one concept at a time.</p>
        <p>Progress should reflect understanding. That’s why questions, feedback, and review belong inside the learning process. Explain an idea in your own words. Notice what’s missing. Try again with a clearer picture.</p>
        <p>You choose what to explore. The structure helps you keep going.</p>
      </div>
    </section>
    <section className="landing-research landing-section" aria-labelledby="research-title">
      <div className="landing-section-intro">
        <h2 id="research-title">A method with reasons behind it.</h2>
        <p>Newton’s learning loop draws on research about how people learn and remember. Here’s how those ideas shape the experience.</p>
      </div>
      <div className="landing-research-list">
        <article>
          <h3>Bring an idea to mind.</h3>
          <div><p>Recalling an idea is itself practice. In experiments with prose passages, retrieval practice improved delayed retention compared with repeated study. Newton asks you to recall and explain, then gives feedback on your answer.</p>
            <a href="https://www.psychologicalscience.org/journals/psychological-science/j.1467-9280.2006.01693.x/">Retrieval practice: Roediger &amp; Karpicke, 2006 <PixelArrow direction="up-right" className="landing-link-arrow" /></a></div>
        </article>
        <article>
          <h3>Come back to it later.</h3>
          <div><p>Practice spread across time can support later recall. A review of distributed-practice research found that useful spacing depends on how long knowledge needs to be retained. Newton schedules concepts for later review as you practice.</p>
            <a href="https://doi.org/10.1037/0033-2909.132.3.354">Spaced practice: Cepeda and colleagues, 2006 <PixelArrow direction="up-right" className="landing-link-arrow" /></a></div>
        </article>
        <article>
          <h3>Try before you’re certain.</h3>
          <div><p>Attempting a question can give you something to look for in an explanation. Pretesting experiments found that even unsuccessful attempts before study can improve subsequent learning. Newton includes prediction questions alongside its lessons.</p>
            <a href="https://pubmed.ncbi.nlm.nih.gov/19751074/">Pretesting: Richland and colleagues, 2009 <PixelArrow direction="up-right" className="landing-link-arrow" /></a></div>
        </article>
      </div>
      <p className="landing-research-note">Newton is designed around research on learning. These studies inform the method; they do not measure outcomes from Newton itself.</p>
    </section>
    <section className="landing-questions landing-section" aria-labelledby="questions-title">
      <h2 id="questions-title">Before you begin.</h2>
      <dl>
        <div><dt>Where do I start?</dt><dd>Bring a topic you want to understand. Once you’re signed in, Newton helps turn it into a course you can work through.</dd></div>
        <div><dt>Why an email code?</dt><dd>The same email-code flow creates your account or signs you back in. Enter your email, check your inbox, then enter the code. There’s no password to remember.</dd></div>
        <div><dt>How does Newton use AI?</dt><dd>AI generates lessons, questions, and written-answer feedback. It can make mistakes. Treat explanations and grading thoughtfully, and check important claims against reliable sources.</dd></div>
      </dl>
    </section>
    <section className="landing-invitation landing-section" aria-labelledby="invitation-title">
      <div><h2 id="invitation-title">What have you been wondering about?</h2><p>Give that question a little time and a path to follow.</p></div>
      <a className="button-primary landing-start-link" href="#start-learning">Start learning <PixelArrow direction="up" /></a>
    </section>
  </div>;
}
