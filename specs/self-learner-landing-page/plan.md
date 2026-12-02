# Self-learner landing page — Plan

## Technical Design

<!-- Format: Include a concise solution description and change-relevant architecture or sequence diagram when useful. -->

Keep app/login/page.tsx as the server-rendered public composition and preserve its currentUser redirect. Introduce a server-rendered landing-story component for the static sample, philosophy, research, practical answers, and final link. Reuse the existing LearningObjects illustrations with concrete method copy. Keep exactly one LoginForm client instance and existing network contracts. Scope layout to login.css; do not change global theme or auth services.

```mermaid
flowchart TD
  A[GET /login] --> B{Existing session check}
  B -->|signed in| C[Redirect home]
  B -->|signed out| D[Server-rendered hero and story]
  D --> E[Single existing LoginForm]
  D --> F[Research source links]
  D --> G[Final anchor to authentication section]
  G --> E
  E --> H[Existing email OTP APIs]
```

## Components and Interfaces

<!-- Format: Use bullets. State each component responsibility and its inputs/outputs or interface contract. -->

- LoginPage: session-dependent redirect and server-rendered composition. Add a stable, focusable signup-section anchor with explanatory heading/copy around the existing form.
- LearningObjects: retain book/lantern/sapling assets; describe a structured path, active explanation and feedback, and later review with concrete copy.
- LandingStory (new server component): no props, state, fetch, or client directive; emits semantic sections with the static labeled sample, philosophy, three research links, practical answers, and a final native anchor to #start-learning.
- LoginForm: preserve public props and existing OTP behavior. Reuse rather than duplicate; surrounding text explains signup and sign-in. Existing request endpoint, five-minute code instructions, cooldown, and error contracts remain unchanged.
- Page metadata: route-level title and description reflecting the self-learning offer; avoid shared metadata changes affecting authenticated pages.

## Data Flow

<!-- Format: Use ordered steps or a diagram to show data transformations and boundaries. -->

1. Resolve current session using the existing access helper.
2. Redirect authenticated visitors; render public static copy and local images for signed-out visitors.
3. Render the single client LoginForm with existing state and requests. No personal/learning data is fetched to render the sample.
4. A native final CTA fragment targets the authentication section without remounting the form or calling the server. Focusable target and visible focus make keyboard arrival understandable.
5. External citations are ordinary descriptive links; no embeds, analytics, prefetch API, or new service.

## Decisions and Constraints

<!-- Format: Use `### Confirmed Decisions`, `### Assumptions`, `### Constraints`, `### Trade-offs`, and `### Open Questions`, each followed by bullets. -->

### Confirmed Decisions
- Preserve visual identity and implement independent-learner positioning on /login.
### Assumptions
- Use one hand-authored, explicitly illustrative explanation interaction about a simple everyday topic; review factual correctness manually.
- Practical answers cover choosing a topic, email codes, and AI assistance; avoid assertions about data use or price.
### Constraints
- Before writing Next.js code read relevant local node_modules/next/dist/docs guides for page composition/metadata. Read current PRODUCT.md and DESIGN.md and apply Impeccable brand guidance for the existing identity.
- Current components/login-form.tsx and e2e/login.spec.ts contain user changes; make minimal additive test edits and do not revert them.
- Reuse existing assets and current client behavior. No dependency, database, environment, provider, or global navigation changes.
### Trade-offs
- Plain static example makes method concrete without anonymous generation cost, client interaction, or invented learner records.
- One form avoids separate OTP state; a native anchor offers a later CTA without client JavaScript.
### Open Questions
- None blocking. A/B infrastructure and validated app learning outcomes require a later feature.

## File Changes

<!-- Format: Use bullets. Name each affected file or boundary and the intended change. -->

- app/login/page.tsx: rewrite hero, stable authentication anchor/copy, compose story, preserve session redirect, add route metadata.
- app/login/login.css: extend scoped layout, reading widths, research rows, sample interaction, practical answers and final CTA; preserve orchard and existing form states.
- components/learning-objects.tsx: replace generic benefit copy with accurate method descriptions, retain local images and accessibility.
- components/landing-story.tsx (new): static public sample, philosophy, research citations and evidence boundary, practical answers, final anchor.
- e2e/login.spec.ts: extend current landing tests for content, source links, anchor/state preservation, responsive/keyboard/reduced-motion checks; preserve existing auth and multi-user tests.
- DESIGN.md: document the expanded public entrance and section rhythm after implementation, retaining existing tokens.
- specs/self-learner-landing-page/{spec,plan,task}.md: maintain decisions, execution status, verification evidence.

## Failure Handling

<!-- Format: Use bullets or a table with trigger, implementation response, and recovery. -->

- Preserve LoginForm busy, delivery failure, cooldown, incorrect/expired-code, resend, and change-email behavior. Do not add wrappers that hide alerts or remount the form on anchor navigation.
- Allow vertical document scrolling. Use min-width:0, fluid widths, wrapping text/links, and responsive stacking; avoid fixed-height story sections.
- Keep static copy independent of assets/source availability. Cite sources via ordinary links, with no runtime research fetch.
- Retain reduced-motion media rules and native fragment navigation; no required animation.
- Use the controlled Playwright email transport for real auth regressions; never send test codes to real addresses.

## Implementation Steps

<!-- Format: Use ordered, small, independently checkable steps. Include dependencies when relevant. -->

1. Read local Next.js guides and current design/product context; implement the server-rendered hero and labeled illustrative sample in /login, retain one LoginForm and redirect, add route metadata and a focusable signup anchor. Verify static rendering and typecheck. Covers AC-001, AC-002, AC-004.
2. Add the philosophy, three source-linked research explanations with evidence boundary, concrete LearningObjects copy, practical answers, and final native CTA. Review claims and example accuracy against the spec. Depends on step 1. Covers AC-001, AC-002, AC-003, AC-004.
3. Extend scoped responsive styles for the longer page while preserving the orchard/form identity; document the public entrance in DESIGN.md. Inspect desktop/mobile, keyboard anchor navigation, enlarged text, reduced motion, and form error states; fix layout issues. Depends on step 2. Covers AC-004, AC-006, AC-007.
4. Extend existing landing browser tests for the new content, references, single-form anchor navigation and email/OTP/error-state preservation; run relevant existing controlled authentication and header regression tests, and correct in-scope regressions. Depends on step 3. Covers AC-001 through AC-007.
5. Run final lint, typecheck, production build, and the complete controlled login browser suite; review diff and record exact verification results and limitations in this plan. Depends on step 4. Covers AC-008.

## Verification Steps

<!-- Format: Use ordered or bulleted checks. Reference spec acceptance IDs where applicable. -->

1. V1 (AC-001, AC-002, AC-003): inspect rendered public headings, complete offer, illustrative sample labels/feedback, philosophy, all three descriptive references and evidence limitation; manually check sample facts and absence of unsupported promises. Automated checks cover meaningful content presence and link destinations, not every prose string.
2. V2 (AC-004): assert one authentication form; use final native CTA with keyboard and pointer. Verify typed email persists and repeat in the code/error state, confirming code/error remain and no additional OTP request is sent.
3. V3 (AC-005): use existing controlled mail transport tests for successful verification/redirect, recovery/error behavior and public header/signed-in redirect. Run npm run test:e2e:login; use focused tests during step 4 before the final complete run.
4. V4 (AC-006, AC-007): browser inspect and extend existing viewport coverage at 1440x900, 768x1024, 390x844, 320x568, 844x390, and 200% text at 320px. Check horizontal overflow, control reachability, 44px targets, focus, heading hierarchy, ordinary scrolling and reduced motion. Save representative screenshots under test-results if useful.
5. V5 (AC-008): run npm run lint, npm run typecheck and npm run build, then review git diff to ensure auth/service/user changes remain intact. Record outcomes with Evidence: prefixes; distinguish existing independent failures from regressions. No numerical conversion-lift claim is a release check.

Evidence: T1 read the local Next.js page, server/client composition, and metadata guides plus current PRODUCT.md and DESIGN.md. npm run typecheck passed. Browser navigation rendered the new route title, public hero, single signup section, and static sample without changing the OTP component or session check.

Evidence: T2 typecheck passed. Content review confirmed a labeled static plant-growth example, product philosophy without a founder biography, three descriptive primary-research links, the Newton-specific evidence boundary, practical email/AI explanations, and one final #start-learning anchor. Retrieval/feedback/review statements match the inspected implementation; no prices, testimonials, quantified benefits, or scientific 80% mastery claim were added.

Evidence: Implementation inspection found prediction prompts currently render alongside/after lesson content in components/chapter-page.tsx, rather than before it. Landing copy now accurately says “alongside its lessons”; the linked pretesting study is described as research before study. This landing change does not alter teaching flow.

Evidence: T3 visually reviewed the complete desktop page and 390px mobile hero. A controlled Playwright inspection against localhost:3000 passed at 1440x900, 768x1024, 390x844, 320x568, 844x390, and 320x568 with 200% text: no horizontal overflow; auth/CTA target heights >=44px and within width; reduced-motion butterfly disabled; native CTA focuses the signup section, Tab reaches email, typed email/code and expired-code alert persist without another send. Direct LAN preview returned HTML but did not reliably hydrate in an initial ad-hoc check; localhost controls worked, and isolated suite verification follows. DESIGN.md now documents the scrollable public entrance.

Evidence: T4 added public-content/source-link assertions, single-form/keyboard/native-anchor state-preservation coverage, final-CTA viewport/target checks, and an explicit authenticated /login redirect assertion. The focused run passed 9 existing/new tests; the new anchor test initially matched Next.js’s route-announcer alert as well as the login error. Scoping to the signup region fixed the locator and its rerun passed. The extended signed-in header/redirect test also passed. Some first starts were interrupted by the installed Next.js security-advisory reminder; ordinary retries started successfully. No dependency or authentication-service changes were made.

Evidence: T5 final validation: npm run build passed (exit 0) after the installed Next.js security-advisory reminder interrupted the initial invocation; compilation, TypeScript, page-data collection, and static-page generation completed. npm run typecheck passed. npm run lint completed with 0 errors and one existing react-hooks/exhaustive-deps warning at components/socratic-session.tsx:32 (untouched). npm run test:e2e:login passed all 13 tests in 42.9 seconds after retrying the same startup reminder. git diff --check and msdd review passed. Existing user authentication changes were preserved; this feature did not edit the login form, auth services, providers, environment, or database code.

Evidence: Production LAN check: served the completed build temporarily on port 3203, awaited React form hydration at http://192.168.1.24:3203/login, intercepted the email request locally, and verified transition into code entry. The production check passed and the temporary server was stopped. No real email was sent. The user's dev server on port 3000 remains running; it returned public HTML and visuals but LAN HMR failed and an ad-hoc hydration wait timed out. Localhost dev and isolated suite checks passed. This dev-server transport issue was not diagnosed or changed by this feature.

Evidence: Non-failing browser logs included the existing studies-books LCP suggestion and a hydration attribute warning for screenshot-injected caret-color on the unchanged login input. Neither blocked the 13 tests. The installed Next.js version also emitted a security advisory; dependency upgrades are outside this landing-page scope.

Evidence: T6: V1 (AC-001 to AC-003) verified by rendered desktop/mobile inspection and the passing public-content/source-link test. Plant example distinguishes energy from matter, is labeled illustrative, and is a static server component with no private data or demo API. Philosophy and three mechanism explanations are visible; sources are descriptive links and Newton-specific validation is explicitly disclaimed.

Evidence: T7: V2 (AC-004) verified by the passing return-action browser test and six-context controlled inspection: exactly one form; pointer/keyboard fragment navigation preserves email, OTP and expired-code feedback without another send; focus lands on the signup section and Tab reaches the current input.

Evidence: T8: V3 (AC-005) verified by the complete 13-test controlled login suite, including real controlled email-code signup/sign-in, recovery, mobile course creation, two-user study isolation, signed-in /login redirect and public-header navigation.

Evidence: T9: V4 (AC-006 and AC-007) verified by full-page desktop and mobile visual review, the viewport-reachability test, enlarged-text adaptation test, reduced-motion check and six-context inspection recorded under T3. All required dimensions were covered; horizontal overflow was absent and auth/final CTA targets met 44px. Existing local imagery/fonts and visual identity remain.

Evidence: T10: V5 (AC-008) verified by the successful final build/typecheck/full browser suite, lint with its documented existing warning, clean whitespace check, and final source diff review. Existing user auth edits remain. Dev LAN HMR and the dependency security advisory are recorded above as environmental/tooling limitations, not claimed fixed.

Typography amendment (2026-12-01): Per user direction, display headings now share EB Garamond with the body. The global display token was already updated in the working tree; removed the landing override and its pixel-font stylesheet import. Removed Roboto from scripts/subset-fonts.py and regenerated app/fonts/body.css and the optimized manifest, deleting its eight generated subsets while preserving licensed originals. Updated PRODUCT.md, DESIGN.md, existing style-uniformity assertions, and font performance checks, including family-based manifest lookup.

Evidence: Both existing style-uniformity browser tests passed (24.7 seconds), covering page families and login at 1440px, 390px and 320px. Live mobile inspection found every heading computed as EB Garamond, no Roboto faces in document.fonts, and no horizontal overflow. Font regeneration preserved the remaining generated assets unchanged; script syntax and git diff --check passed.

Evidence: Typography amendment production build passed after retrying the existing Next.js security-advisory interruption. Compilation, TypeScript and route generation completed successfully.

LAN login correction (2026-12-01): Reproduced the reported inert button at http://192.168.1.24:3000/login: no React props/submit handler on the form; localhost development WebSocket connected while the LAN WebSocket was rejected. The local BETTER_AUTH_URL also still named localhost. Next.js allowedDevOrigins now includes the hostname parsed from BETTER_AUTH_URL, with existing loopback allowance retained. Aligned the local ignored .env auth URL with the user's LAN origin; configuration reload restarted the development server. Kept exact-origin authentication checks intact. README.md and .env.example explain the required alignment. playwright.login.config.ts accepts LOGIN_E2E_BASE_URL so the existing controlled login checks can exercise another hostname.

Evidence: Live LAN browser now reports a hydrated form; a locally intercepted email request was sent exactly once and the code input appeared. No real email was sent. LOGIN_E2E_BASE_URL=http://127.0.0.2:3102 npx playwright test --config playwright.login.config.ts --grep 'anyone can sign up|delivery errors|landing return action' passed all 3 tests (9.8 seconds), including complete controlled signup/sign-in at a hostname that previously was absent from the dev allowlist. npx vitest run components/login-form.test.tsx lib/auth.integration.test.ts passed 15 tests, including cross-origin rejection. npm run typecheck passed. This resolves the previously recorded LAN development hydration limitation.

**Login audit remediation (2026-12-01)**

User requested all eight audit findings be addressed. Shared tokens in app/globals.css define contrast-safe primary face/hover colors, field borders and focus rings; app/buttons.css and scoped login styles consume them. Progress retains its original orange. The login CTA now uses flex layout and suppresses decorative action arrows on narrow screens, preserving label width at enlarged text sizes. components/pixel-arrow.tsx supplies shared inline vector arrows to the client form and server-rendered research/signup links. No font-source or glyph coverage was removed. The orchard sizes string includes its actual 192px phone width.

LoginForm uses a shared request flow with one active AbortController, a 30-second client deadline (longer than server email delivery's 15 seconds), cleanup on unmount, and guarded state changes. Server invalid_input/invalid_code responses carry field-invalid semantics; network, timeout and service errors remain recoverable alerts. Editing clears stale field errors. A successful response must match the existing success:true contract. Cooldown parsing rejects non-finite/invalid Retry-After values. Authentication endpoints, privacy checks and cookie contracts are unchanged.

Verification mapping: AC-009/AC-011 use a browser regression for computed contrast, high-DPI image selection and font-resource requests. AC-010 extends the existing viewport/text-enlargement flow with positive label width and bounded button-height checks before and after OTP entry. AC-012 uses focused component tests for error classification, pending-request deadlines/retry and unmount abort. Existing login and shared-style crawls cover authentication and cross-page token integration. DESIGN.md documents the updated roles and layout.

Evidence: Remediation validation passed 5 focused LoginForm component tests, including send/verify timeouts with fake clocks, preserved values/retry, invalid-code versus service-error semantics, and abort on unmount. The combined login and shared-style browser run passed all 16 tests (56.8 seconds). The enlarged-text regression was then strengthened to assert a 32px root font before and after code entry; its focused rerun passed. Production build and typecheck passed. Lint completed with zero errors and the existing unrelated useCallback dependency warning in components/socratic-session.tsx. msdd review and git diff --check passed.

Evidence: Production re-audit at 1440x900, 768x1024, 390x844 (2x DPR), 320x568 and 844x390 found no horizontal overflow. Primary text contrast improved from 3.79:1 to 4.78:1; field boundary contrast improved from 2.52:1 to 3.78:1. The normal font payload fell from 213,408 to 97,868 bytes, eliminating the 115,540-byte other subset. The 390px hero now selects w=384 instead of w=640; its measured encoded payload fell from 119,208 to 56,222 bytes under the same browser format negotiation. Axe reported no automated WCAG A/AA violations at desktop/mobile, with manual contrast verification retained for pseudo-element controls.

Evidence: After explicitly awaiting hydration and applying 200% text at 320px, the root measured 32px, button text 36px, label width 112px, and button height 188.39px (previously label width 0 and height 609.56px). Visual review confirmed readable word wrapping and no overflow. The production 200% screenshot is /tmp/newton-login-after-large-button.png; desktop/mobile screenshots and machine-readable re-audit data are in /tmp/newton-login-after-*.png and /tmp/newton-login-audit-after.json. An early ad-hoc sample applied zoom before hydration and was replaced with the explicit post-hydration measurement; the durable browser regression now asserts the actual zoom level. Browser tests use controlled email delivery; no real login email was sent.
