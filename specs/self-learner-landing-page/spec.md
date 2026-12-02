# Self-learner landing page — Spec

## Summary

<!-- Format: State the outcome, scope, and measurable reason for doing this. -->

Update the public /login entrance so self-directed learners can understand Newton, see its learning method, inspect its research foundations, and start through the existing email-code flow. Preserve the approved parchment and pixel-art identity. Completion is demonstrated by content, accessibility, responsive behavior, and authentication checks; conversion lift is a hypothesis, not a release guarantee.

## Problem

<!-- Format: Describe the current behavior, observed failure/opportunity, affected users, and evidence. -->

The inspected desktop and mobile page leads with “A little curiosity. A lot to discover.”, a private-space tagline, an email form, and three broad benefits. It does not explain structured courses, questions, feedback, review, or the philosophy behind those choices. A curious visitor must give an email before seeing a representative learning interaction. Product documentation already describes the instructional rationale, and implementation includes assessment, feedback, mastery gates, and concept review.

## Goals and Non-Goals

<!-- Format: Use `### Goals` and `### Non-goals` headings, each followed by a Markdown bullet list. Keep each item testable or explicitly bounded. -->

Goals:
- Explain the offer to independent learners across personal, academic, and professional interests without segmenting the audience by occupation.
- Show how the learning experience works and why it is designed that way.
- Provide inspectable research references and a clear signup path in the established visual language.
Non-goals:
- Changes to teaching, grading, review scheduling, authentication, onboarding, or private learning data.
- A live anonymous course generator, interactive assessment demo, new marketing route, pricing promises, testimonials, or an invented founder biography.
- Analytics infrastructure, A/B assignment, third-party tracking, or claims of measured conversion/learning gains.

## Users and Scenarios

<!-- Format: Use `### Actors` followed by a Markdown bullet list, then `### Scenarios` followed by a Markdown numbered list. Include the expected result for each scenario. -->

- New self-learner: arrives with curiosity about a topic and needs to understand the product before providing an email.
- Evidence-seeking visitor: wants to understand the instructional philosophy and inspect the supporting research.
- Returning signed-out learner: wants quick access to the existing sign-in form.
- Signed-in learner: visiting /login continues to the authenticated home as today.

## Requirements

<!-- Format: Use stable IDs such as REQ-001. For each requirement state the behavior, inputs/outputs, and priority. -->

- REQ-001: The first textual introduction names Newton as a tool that turns a chosen topic into a structured course with lessons, practice, feedback, and review. Present independent learning without student/professional segmentation.
- REQ-002: Present the positioning “Follow your curiosity. Build lasting understanding.” with explanatory copy that frames lasting understanding as the aim of the method, not a guaranteed result.
- REQ-003: Show one clearly labeled illustrative example containing a topic, brief explanation, an explanation question, a sample learner response, and constructive feedback. It is readable without signing in and cannot be mistaken for a live assessment or real learner record.
- REQ-004: Explain the philosophy: progress should reflect understanding; learners recall, explain, learn from mistakes, and return to ideas. State a product rationale without attributing an unprovided personal founding story.
- REQ-005: Explain retrieval practice, spaced practice, and prediction before instruction using plain language, connect each to the learner experience, and link descriptive original-research references. State that these findings inform the design and do not establish Newton-specific outcomes. Do not equate the 80% progression policy with a universal scientific mastery threshold.
- REQ-006: Keep the existing email-code form available near the introduction, explain that an email code signs up or signs in without a password, and offer a later “Start learning” action returning to that same form. The later action must not submit a request or reset entered email/code/error state.
- REQ-007: Answer concise practical questions about starting, the email-code step, and AI-generated lessons/feedback. Do not invent prices, free-access guarantees, privacy promises, or supported-topic coverage.
- REQ-008: Preserve the orchard, warm parchment, EB Garamond display headings and body copy, orange actions, visible focus, and reduced-motion behavior. Allow normal vertical scrolling with no horizontal overflow and ensure content and controls remain usable on narrow screens and with enlarged text.
- REQ-009: Preserve current signed-in redirect, public header behavior, email delivery and verification, recovery controls, and successful navigation into the existing authenticated experience.

## User/System Flows

<!-- Format: Use numbered steps. Name the actor, system action, state change, and failure branch at each relevant step. -->

1. Signed-out visitor opens /login, reads the concrete offer and can immediately use the email form or continue reading.
2. Visitor examines the labeled sample, philosophy, and research explanations. Research links navigate to their named sources without requiring authentication or sending learner data.
3. Visitor reads practical answers and activates the later Start learning link. The browser returns to the existing authentication section; keyboard navigation can reach its controls and current form state remains intact.
4. Visitor requests and enters an email code using current behavior. Busy, error, resend, change-email, and success flows remain available.
5. Signed-in visitor opens /login and is redirected to home under the existing session check.

## Decisions and Constraints

<!-- Format: Use `### Confirmed Decisions`, `### Assumptions`, `### Constraints`, and `### Open Questions` headings, each followed by Markdown bullets. Do not hide unresolved choices. -->

### Confirmed Decisions
- Focus on self-learners regardless of student or professional status.
- Explain the product research, philosophy, and why; retain the approved visual identity.
### Assumptions
- Expand /login in place; reuse its single authentication form.
- A static illustrative example is sufficient for this release.
### Constraints
- Research about instructional mechanisms is distinct from validation of this app.
- Existing uncommitted authentication changes are user work and must be accommodated.
### Trade-offs
- More explanation increases page length; immediate form access and a later return action serve visitors with different information needs.
- Static content is inexpensive and public but does not demonstrate personalization live.
### Open Questions
- None blocking this bounded release. Future conversion experiments need traffic, baseline, sample planning, and measurement decisions.

## Edge Cases and Failure Handling

<!-- Format: Use a case/action table or bullets with trigger, expected behavior, recovery, and user-visible error. -->

- Long text, narrow landscape, enlarged text, and OTP errors: keep all content and recovery actions reachable through document scrolling without horizontal clipping.
- Pending/incorrect/expired code or request cooldown: preserve current feedback and controls; the later CTA only navigates within the document.
- Images or external sources unavailable: readable textual product explanation and functional signup remain; external sources are optional reading.
- No JavaScript: product explanation and references remain readable; email-code authentication retains its existing JavaScript requirement.
- Reduced motion: no required animated explanation or smooth-scroll dependency.
- Signed-in visitor: preserve redirect and do not render private content in public examples.

## Acceptance Criteria

<!-- Format: Use stable IDs such as AC-001. Make each criterion observable and state how it will be verified. -->

- AC-001: Content review and browser inspection establish that the introduction communicates topic-to-course, lessons, questions/practice, feedback, and review for self-learners without role segmentation.
- AC-002: A public labeled illustration includes a topic, lesson excerpt, question, sample response, and explanatory feedback, with no backend calls or personal data.
- AC-003: Content review finds the philosophy and all three research-to-experience explanations with descriptive source links and an explicit boundary on Newton-specific evidence; no unsupported claims, invented biography, prices, or testimonials.
- AC-004: Browser checks show one email-code form and a later Start learning link targeting it; navigation preserves typed values and current OTP/error state. Email-code explanation distinguishes the next step clearly.
- AC-005: Browser checks demonstrate request, focus on code, incorrect/expired-code feedback, resend/change-email recovery, and successful controlled sign-in. Existing signed-in redirect and public-header regression checks pass.
- AC-006: At 1440x900, 768x1024, 390x844, 320x568, and 844x390, content and controls are reachable with no horizontal overflow; 320px with 200% text remains usable. Check keyboard traversal, visible focus, 44px auth/CTA targets, headings, source-link names, and reduced motion.
- AC-007: Visual inspection confirms the established orchard, parchment, typography, orange CTA, and responsive reading hierarchy; no new external image/font dependency or live demo service.
- AC-008: Relevant automated browser/auth checks, lint, typecheck, and production build pass or any independently established pre-existing blocker is explicitly recorded with its impact.

- AC-009: Primary action text has at least 4.5:1 contrast and input boundaries at least 3:1 on their backgrounds. Focus colors use a shared semantic token.
- AC-010: At 320px and 200% text, primary labels retain positive width, wrap into readable words, and keep button height below 200px without horizontal overflow.
- AC-011: Decorative arrows use vector icons without downloading an additional text-font subset. At a 390px viewport and 2x pixel ratio, the 192px orchard selects the 384px image candidate.
- AC-012: Login requests stop waiting after 30 seconds and outstanding requests abort on unmount. Timeouts and service failures preserve entered values and allow retry; only explicit invalid-input/code responses mark fields invalid.

## Explanation and Output Artifacts

<!-- Format: Use a Markdown bullet list with separate `Audience:`, `Writing profile:`, `Primary artifact:`, `Supporting artifacts:`, and `Accessibility:` fields. Prefer an 80% ASD-STE100 controlled-language style for explanatory prose unless strict ASD-STE100 or plain language is required. Choose the clearest medium: prose, diagram, interactive HTML, or narrated explainer video. State the topic, purpose, interaction or narration needs, delivery location, and acceptance evidence for each requested artifact. -->

Deliver the revised public page and these three MSDD artifacts. Copy baseline:
- Hero: “Follow your curiosity. Build lasting understanding.”
- Description: “Newton turns a topic you want to learn into a structured course, with short lessons, practice, feedback, and review to help you build understanding over time.”
- Philosophy: “Curiosity starts the journey. Understanding takes practice.” Explain foundations, reasoning, mistakes, and revisiting concepts.
- Research boundary: “Newton is designed around research on learning. These studies inform the method; they do not measure outcomes from Newton itself.”
- Source references: [Roediger & Karpicke (2006)](https://www.psychologicalscience.org/journals/psychological-science/j.1467-9280.2006.01693.x/), [Cepeda et al. (2006)](https://doi.org/10.1037/0033-2909.132.3.354), [Richland et al. (2009)](https://pubmed.ncbi.nlm.nih.gov/19751074/).
Research used during exploration motivates clearer value communication and scannable factual copy, not a promised lift: [JumpBox case](https://marketingexperiments.com/value-proposition/optimizing-headlines), [NN/g usability study](https://www.nngroup.com/articles/how-users-read-on-the-web/), [controlled-experiment methodology](https://ai.stanford.edu/~ronnyk/GuideControlledExperiments.pdf). Future evaluation should measure verified signup and first completed learning activity with predefined experiment criteria; instrumentation is outside this implementation.

Typography update (2026-12-01): User requested EB Garamond for display text as well as body text and removal of Roboto Condensed. This supersedes the earlier pixel-heading direction. Keep the orchard artwork and outlined logo.
