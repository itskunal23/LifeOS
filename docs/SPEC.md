I'd use **Motion Primitives as your primary micro-interaction library**. I would not add Bencho Pro initially. Motion Primitives is open source, integrates naturally with React, and gives you enough flexibility to create a distinctive interface without paying for another component library.

My recommended direction is a premium, interactive life simulation with the polish of a modern Apple application, the progression depth of a simulation game, and the social dynamics of a fictional professional network.

The important part of this prompt: Claude must build a working product, not just produce attractive mockups. It should implement the simulation, persistence, NPCs, career systems, and interactions while keeping the architecture expandable.

## Claude Code master prompt

\# Build a Premium, Original Life Simulation Game\
\
Act as a principal product engineer, senior full-stack architect, simulation-game designer, senior UX/UI designer, and product strategist.\
\
Your task is to design and build a complete, production-quality life simulation web application.\
\
This is not a landing page, static prototype, dashboard template, or simple BitLife clone. It is an original, persistent life simulation game with meaningful decisions, evolving characters, career progression, relationships, finances, and a living fictional world.\
\
Build it as a web application using Next.js, TypeScript, Supabase, and Vercel. The architecture must make it possible to build a native iOS application later without rewriting the game engine or backend.\
\
Do not simply give me a plan. Inspect the existing repository, understand its current implementation, and then execute the work. Make sensible decisions independently. Build the application incrementally, test it, and continue until the core experience is functional.\
\
\---\
\
\# 1. PRODUCT VISION\
\
Create an original life simulation game in which players begin at age 18 as college students and build an entirely personalized life.\
\
The player should be able to:\
\
\- Attend university and make academic decisions.\
\- Build friendships and romantic relationships.\
\- Meet people with distinct personalities, ambitions, and histories.\
\- Join clubs, attend events, and develop interests.\
\- Apply for internships and jobs.\
\- Build professional connections.\
\- Start a company.\
\- Become a doctor, lawyer, teacher, engineer, entrepreneur, professional athlete, entertainer, government employee, or pursue other careers.\
\- Change careers at any age.\
\- Build wealth, manage expenses, purchase assets, and make financial decisions.\
\- Move to new cities and experience different environments.\
\- Build a family and develop a long-term personal life.\
\- Experience unexpected opportunities, setbacks, conflicts, and milestones.\
\- Look back at their entire life through an evolving personal timeline.\
\- Experience a different life with a different character.\
\
The experience should feel like an evolving world rather than a collection of disconnected menus.\
\
The game must be original in its presentation, content, mechanics, characters, terminology, visual design, and writing.\
\
Do not copy BitLife's interface, visual arrangements, wording, events, dialogue, illustrations, branding, or distinctive presentation. General life-simulation concepts may inspire the genre, but every implementation must be independently designed.\
\
Do not use real LinkedIn branding, real company logos, real universities, real sports leagues, or real public figures. Create fictional organizations, institutions, locations, and characters.\
\
Working product name: LifePath. Treat this as a temporary name, not a legally cleared brand.\
\
\# 2. PRODUCT DESIGN PRINCIPLES\
\
The experience must follow these principles:\
\
1\. Simple to understand, deep to master.\
2\. Every action should have a meaningful consequence.\
3\. The player should always understand what is happening and what they can do next.\
4\. The world should feel alive even when the player is not interacting with it.\
5\. Characters should have persistent identities and histories.\
6\. Career paths must have genuinely different gameplay mechanics.\
7\. Players should have freedom to change direction.\
8\. Progression should feel earned rather than artificially manufactured.\
9\. The interface should be premium, responsive, accessible, and intuitive.\
10\. The game should never overwhelm players with unnecessary information.\
\
Do not create a giant dashboard filled with cards, statistics, widgets, and charts.\
\
Prioritize the player's current situation, meaningful opportunities, and a small number of useful next actions.\
\
The interface should progressively reveal complexity as the player needs it.\
\
\# 3. TECHNOLOGY STACK\
\
Use the following stack unless the repository has a compelling existing implementation that should be preserved.\
\
\## Frontend\
\
\- Next.js using the App Router.\
\- React.\
\- TypeScript with strict mode.\
\- Tailwind CSS.\
\- Motion Primitives: https\://motion-primitives.com/\
\- Lucide React for icons.\
\- Zod for validation.\
\- Zustand for lightweight client-side interface state where necessary.\
\- React Hook Form for complex forms where appropriate.\
\
Use Motion Primitives as the primary source for polished interface animations and interactions.\
\
Read the official documentation and inspect the available components before implementing them:\
\
https\://motion-primitives.com/docs\
\
GitHub:\
https\://github.com/ibelick/motion-primitives\
\
Use components selectively. Do not install every component or animate every element.\
\
Use the Motion library that Motion Primitives depends on where appropriate, but avoid introducing several overlapping animation libraries.\
\
\## Backend and persistence\
\
\- Supabase Authentication.\
\- Supabase PostgreSQL.\
\- Supabase Row Level Security.\
\- Supabase migrations.\
\- Supabase Storage only when genuinely needed.\
\- Vercel for frontend hosting and deployment.\
\- Server-side Next.js Route Handlers or Server Actions for authenticated application operations.\
\- Background jobs or scheduled processing for world simulation when appropriate.\
\
Keep the backend modular. Start with a modular monolith rather than premature microservices.\
\
\## Testing and quality\
\
\- Vitest for simulation and business logic.\
\- Playwright for important end-to-end user journeys.\
\- TypeScript strict checks.\
\- ESLint.\
\- Sentry-compatible error monitoring architecture.\
\- Structured server-side logging.\
\
Use current stable, compatible package versions. Verify package APIs instead of guessing.\
\
\# 4. ARCHITECTURE: SEPARATE THE GAME ENGINE FROM THE UI\
\
This is one of the most important requirements.\
\
The game simulation must be independent of React components and presentation logic.\
\
Organize the codebase into clear domains.\
\
Suggested structure:\
\
src/\
&#x20; app/\
&#x20;   (auth)/\
&#x20;   (game)/\
&#x20;   api/\
&#x20; components/\
&#x20;   ui/\
&#x20;   navigation/\
&#x20;   game/\
&#x20;   characters/\
&#x20;   activities/\
&#x20;   career/\
&#x20;   relationships/\
&#x20; features/\
&#x20;   onboarding/\
&#x20;   today/\
&#x20;   education/\
&#x20;   career/\
&#x20;   relationships/\
&#x20;   finances/\
&#x20;   social/\
&#x20;   world/\
&#x20;   story/\
&#x20; game-engine/\
&#x20;   simulation/\
&#x20;   time/\
&#x20;   characters/\
&#x20;   skills/\
&#x20;   education/\
&#x20;   careers/\
&#x20;   relationships/\
&#x20;   economy/\
&#x20;   activities/\
&#x20;   events/\
&#x20;   progression/\
&#x20;   rules/\
&#x20;   narrative/\
&#x20; content/\
&#x20;   careers/\
&#x20;   universities/\
&#x20;   cities/\
&#x20;   organizations/\
&#x20;   activities/\
&#x20;   events/\
&#x20;   personalities/\
&#x20; lib/\
&#x20;   supabase/\
&#x20;   auth/\
&#x20;   validation/\
&#x20;   logging/\
&#x20;   analytics/\
&#x20; server/\
&#x20;   actions/\
&#x20;   services/\
&#x20;   repositories/\
&#x20;   simulation/\
&#x20; hooks/\
&#x20; stores/\
&#x20; types/\
&#x20; tests/\
\
Adapt the structure if the existing repository has a better convention.\
\
The simulation engine must be testable without rendering the frontend.\
\
Do not put game rules inside React components.\
\
Do not let the browser decide authoritative outcomes.\
\
The server must determine:\
\
\- Player age and game time.\
\- Money and financial transactions.\
\- Skills and attributes.\
\- Grades and academic eligibility.\
\- Career qualifications.\
\- Job applications and promotions.\
\- Relationships and relationship changes.\
\- NPC progression.\
\- Event outcomes.\
\- Achievements and milestones.\
\- Inventory and ownership, if implemented.\
\
The frontend may preview possible outcomes, but the backend must validate and calculate actual results.\
\
\# 5. CORE GAME STRUCTURE\
\
Build the following primary navigation:\
\
1\. Today\
2\. Explore\
3\. Career\
4\. Connect\
5\. My Life\
\
The navigation should be consistent, intuitive, and responsive.\
\
On desktop, use a polished sidebar or similarly appropriate layout.\
\
On mobile, use a thoughtfully designed compact navigation pattern.\
\
Do not make the desktop interface look like a stretched mobile application.\
\
\## TODAY\
\
This is the main gameplay screen.\
\
It should answer:\
\
\- Where am I in my life?\
\- What is happening today?\
\- What opportunities are available?\
\- What needs my attention?\
\- What can I do next?\
\
Show relevant contextual information:\
\
\- Current age.\
\- Current date and in-game year.\
\- Current location.\
\- Education or employment status.\
\- Current major objective.\
\- Important upcoming events.\
\- Available energy or wellbeing indicators, if included.\
\- Relevant relationships or notifications.\
\
The page should adapt to the player's circumstances.\
\
Example: College student.\
\
\- Morning lecture.\
\- Assignment due soon.\
\- Friend asking to get lunch.\
\- Internship application deadline.\
\- Upcoming club event.\
\
Example: Professional athlete.\
\
\- Training session.\
\- Recovery schedule.\
\- Performance review.\
\- Upcoming competition.\
\- Agent meeting.\
\- Sponsorship opportunity.\
\
Example: Founder.\
\
\- Product milestone.\
\- Team meeting.\
\- Cash-flow issue.\
\- Customer feedback.\
\- Investor introduction.\
\
Never show irrelevant actions simply to fill space.\
\
Provide a clear, contextual action panel.\
\
\## EXPLORE\
\
Create a navigable fictional world.\
\
Initial environments:\
\
\- University campus.\
\- Student residence.\
\- City center.\
\- Library.\
\- Gym.\
\- Cafes and social venues.\
\- Corporate office.\
\- Hospital.\
\- School.\
\- Sports arena.\
\- Startup workspace.\
\- Home.\
\
Each environment should provide actual interactions rather than functioning as decorative artwork.\
\
For the first release, build a manageable set of locations with meaningful activities.\
\
A location should show:\
\
\- Its purpose.\
\- Available activities.\
\- Relevant people.\
\- Upcoming events.\
\- Available opportunities.\
\
Use original fictional location names and descriptions.\
\
Avoid trying to build an enormous 3D open world.\
\
Start with an elegant interactive location interface, contextual scenes, and useful visual details.\
\
\## CAREER\
\
Build a career system that supports different professional paths.\
\
Career families should include:\
\
\- Technology and engineering.\
\- Healthcare.\
\- Business and entrepreneurship.\
\- Law.\
\- Education.\
\- Sports.\
\- Entertainment and creative work.\
\- Government and public service.\
\
However, implement a deep initial career selection rather than pretending every career is fully developed.\
\
The architecture must support additional careers without major refactoring.\
\
Every career should eventually have:\
\
\- Entry requirements.\
\- Education requirements.\
\- Skills and attributes.\
\- Career-specific actions.\
\- Performance evaluation.\
\- Salary and compensation.\
\- Promotions.\
\- Colleagues and managers.\
\- Professional relationships.\
\- Opportunities.\
\- Career risks.\
\- Career changes.\
\- Distinct progression mechanics.\
\
Career-specific gameplay must be different.\
\
Examples:\
\
Technology:\
\- Build projects.\
\- Debug problems.\
\- Review code.\
\- Design systems.\
\- Collaborate with colleagues.\
\- Deliver projects.\
\
Healthcare:\
\- Study and qualify.\
\- Manage clinical cases.\
\- Communicate with patients.\
\- Make decisions based on case information.\
\- Improve clinical competence.\
\- Handle workload and professional responsibilities.\
\
Sports:\
\- Train.\
\- Improve attributes.\
\- Compete.\
\- Manage recovery.\
\- Negotiate contracts.\
\- Work with coaches and agents.\
\
Entrepreneurship:\
\- Identify opportunities.\
\- Build products.\
\- Find customers.\
\- Manage cash flow.\
\- Hire employees.\
\- Make strategic decisions.\
\
Education:\
\- Plan lessons.\
\- Teach.\
\- Assess student progress.\
\- Communicate with families.\
\- Improve teaching effectiveness.\
\
Law:\
\- Research cases.\
\- Prepare arguments.\
\- Negotiate.\
\- Represent clients.\
\- Manage professional reputation.\
\
Do not reduce career differences to different labels and salary values.\
\
\## CONNECT\
\
Build an entirely fictional social and professional network.\
\
It should feel like a living network within the simulation.\
\
Include:\
\
\- Player profile.\
\- NPC profiles.\
\- Connections.\
\- Friendships.\
\- Professional relationships.\
\- Messages.\
\- A fictional feed.\
\- Posts and reactions.\
\- Job opportunities.\
\- Professional milestones.\
\- Shared experiences.\
\
The feed should contain believable content from NPCs.\
\
Examples:\
\
\- A former classmate announces a new job.\
\- A friend shares a graduation photo.\
\- A colleague posts about a project milestone.\
\- A former manager announces a promotion.\
\- A competitor launches a company.\
\
Posts should reflect NPC personalities, experiences, and progression.\
\
Do not make the feed a random collection of generic AI-generated posts.\
\
The player should be able to interact with people meaningfully.\
\
\## MY LIFE\
\
This is the player's persistent life history.\
\
Include:\
\
\- Personal profile.\
\- Current age and status.\
\- Education history.\
\- Career history.\
\- Skills and attributes.\
\- Financial overview.\
\- Relationships.\
\- Important milestones.\
\- Achievements.\
\- Life timeline.\
\- Annual recaps.\
\- Character history.\
\
Build a signature feature called My Story.\
\
My Story should automatically document important events throughout the player's life.\
\
Example:\
\
Age 18: Started university.\
\
Age 19: Joined the entrepreneurship club.\
\
Age 20: Built a close friendship with a roommate.\
\
Age 21: Secured first internship.\
\
Age 22: Graduated.\
\
Age 23: Started first full-time job.\
\
Age 26: Founded a company.\
\
Age 29: Reached an important business milestone.\
\
Age 32: Reconnected with a former university friend who became a business partner.\
\
The timeline should be generated from actual simulation events, not invented history.\
\
Support a polished annual recap that summarizes:\
\
\- Important decisions.\
\- Career progress.\
\- Education.\
\- Relationships.\
\- Financial changes.\
\- New experiences.\
\- Achievements.\
\- Unexpected events.\
\
Design shareable recap cards as a future growth feature.\
\
\# 6. THE PLAYER AND CHARACTER SYSTEM\
\
Players begin at age 18.\
\
Create a lightweight onboarding process.\
\
Do not overwhelm users with a long personality questionnaire.\
\
Collect only essential information:\
\
\- Character name.\
\- Preferred starting identity.\
\- Starting university.\
\- A few interests or ambitions.\
\- Optional starting personality tendencies.\
\
Allow players to personalize their character.\
\
The player should never be permanently locked into a career based on onboarding answers.\
\
Preferences should influence opportunities, not restrict freedom.\
\
Create a character model with:\
\
\- Identity.\
\- Age.\
\- Personality traits.\
\- Skills.\
\- Interests.\
\- Education.\
\- Career.\
\- Financial state.\
\- Relationships.\
\- Location.\
\- History.\
\- Goals.\
\- Current circumstances.\
\
Use a structured, extensible data model.\
\
\# 7. PERSISTENT NPC SYSTEM\
\
NPCs are central to the experience.\
\
Do not create disposable characters that appear once and disappear.\
\
NPCs should have persistent identities and evolve independently.\
\
Each NPC should support:\
\
\- Name.\
\- Age.\
\- Personality.\
\- Interests.\
\- Skills.\
\- Education.\
\- Career.\
\- Ambitions.\
\- Relationships.\
\- Current location.\
\- Personal history.\
\- Memories.\
\- Opinions about the player.\
\- Important life events.\
\
NPCs should be capable of becoming:\
\
\- Friends.\
\- Roommates.\
\- Mentors.\
\- Romantic partners.\
\- Spouses.\
\- Colleagues.\
\- Managers.\
\- Competitors.\
\- Business partners.\
\- Employees.\
\
NPCs should have their own goals and schedules.\
\
They should progress through life even when the player is not directly interacting with them.\
\
Use event-based simulation and scheduled updates.\
\
Do not recompute the entire population every time the player opens the application.\
\
Maintain a structured relationship model.\
\
Relationships should change based on meaningful interactions, shared experiences, conflicts, reliability, communication, and time.\
\
NPC memories should store important interactions and relevant facts, not every trivial event.\
\
\# 8. TIME AND SIMULATION SYSTEM\
\
Create a coherent in-game time system.\
\
The game should support:\
\
\- Daily activities.\
\- Weekly schedules.\
\- Monthly events.\
\- Yearly aging and milestones.\
\
Actions should consume appropriate amounts of in-game time.\
\
For example:\
\
\- Quick message: minimal time.\
\- Lunch with a friend: part of a day.\
\- Study session: several hours.\
\- Workday: a working day.\
\- Major move: a significant transition.\
\
Build an action system with four levels:\
\
1\. Quick actions.\
2\. Activities.\
3\. Major decisions.\
4\. Life-changing decisions.\
\
Every action should have a preview containing:\
\
\- Time required.\
\- Cost.\
\- Energy or effort.\
\- Requirements.\
\- Potential benefits.\
\- Relevant risks.\
\- Possible consequences.\
\
The preview must not guarantee outcomes when uncertainty exists.\
\
Major or irreversible decisions should require confirmation.\
\
Actions must be validated against the player's current state on the server.\
\
Use transactions and idempotency to prevent duplicate actions or inconsistent balances.\
\
Design a simulation clock that can advance days, months, and years reliably.\
\
Do not require players to wait in real time for normal gameplay progression.\
\
The player should control meaningful time advancement.\
\
\# 9. GAMEPLAY AND ENGAGEMENT\
\
The game should be compelling because of meaningful choices, discovery, progression, relationships, and personal stories.\
\
Do not use manipulative engagement mechanics.\
\
Avoid:\
\
\- Punishing players for missing a day.\
\- Artificial energy paywalls.\
\- Forced waiting timers.\
\- Pay-to-win progression.\
\- Opaque loot boxes.\
\- Guilt-based notifications.\
\- Arbitrary streak resets.\
\
Use:\
\
\- Meaningful milestones.\
\- Career-specific achievements.\
\- Personal goals.\
\- Unexpected but coherent opportunities.\
\- NPC relationship histories.\
\- Annual recaps.\
\- Discoverable world events.\
\- Long-term aspirations.\
\- Player-controlled challenges.\
\- Memorable consequences.\
\
Progression should be visible without overwhelming the interface.\
\
Create meaningful feedback after actions.\
\
For example:\
\
The player completes a study session.\
\
The game updates academic progress, skills, time, and upcoming obligations.\
\
The interface provides a concise explanation of what changed.\
\
A player should understand why an outcome happened.\
\
Do not make every action successful. Failure, tradeoffs, and setbacks are part of the simulation.\
\
However, avoid arbitrary punishment.\
\
\# 10. FINANCIAL SIMULATION\
\
Build a structured financial system.\
\
Support:\
\
\- Income.\
\- Expenses.\
\- Tuition.\
\- Rent.\
\- Bills.\
\- Savings.\
\- Debt.\
\- Purchases.\
\- Salary.\
\- Bonuses.\
\- Business income.\
\- Financial milestones.\
\
Keep financial transactions separate from the displayed balance.\
\
Every financial change should have a recorded transaction.\
\
Use server-side validation.\
\
Prevent negative balances or impossible financial states unless the game rules explicitly allow debt or overdrafts.\
\
Do not initially build an excessively complex investment simulator.\
\
Prioritize believable personal finances.\
\
\# 11. AI AND NARRATIVE ARCHITECTURE\
\
AI can make the world more expressive, but it must never control authoritative game truth.\
\
Use a hybrid architecture.\
\
Deterministic simulation controls:\
\
\- Money.\
\- Skills.\
\- Eligibility.\
\- Relationships.\
\- Career progression.\
\- Event outcomes.\
\- Time.\
\- NPC state.\
\- Player history.\
\
AI may generate:\
\
\- NPC dialogue.\
\- Contextual descriptions.\
\- Event narration.\
\- Character messages.\
\- Annual recap prose.\
\- Personalized descriptions of important events.\
\
AI must never independently decide or modify financial balances, grades, relationship scores, qualifications, or simulation outcomes.\
\
Use structured prompts and schema-validated outputs.\
\
Treat NPC memories and user-generated content as untrusted input.\
\
Prevent prompt injection from allowing AI-generated content to access privileged tools or alter game state.\
\
Create a narrative provider abstraction so an AI provider can be added or replaced later.\
\
The core game must work without an AI API key.\
\
Do not make the application unusable if AI generation fails.\
\
Use deterministic fallback dialogue and narrative templates.\
\
Avoid generating a separate LLM call for every trivial interaction.\
\
\# 12. DATABASE AND SUPABASE DESIGN\
\
Design a normalized PostgreSQL schema with appropriate indexes, constraints, and relationships.\
\
At minimum, consider:\
\
\- profiles\
\- game_saves\
\- player_characters\
\- character_attributes\
\- character_skills\
\- character_interests\
\- game_worlds\
\- locations\
\- character_locations\
\- npc_characters\
\- npc_memories\
\- relationships\
\- relationship_history\
\- education_records\
\- courses\
\- academic_results\
\- career_records\
\- career_definitions\
\- organizations\
\- job_positions\
\- job_applications\
\- financial_accounts\
\- financial_transactions\
\- activities\
\- activity_history\
\- game_events\
\- event_choices\
\- player_goals\
\- achievements\
\- character_achievements\
\- story_entries\
\- social_posts\
\- social_reactions\
\- messages\
\- notifications\
\- simulation_snapshots\
\- simulation_jobs\
\
Adjust the schema as necessary. Do not create unnecessary tables just to follow this list.\
\
Requirements:\
\
\- Use UUID primary keys where appropriate.\
\- Use foreign keys.\
\- Use timestamps.\
\- Use constraints for valid values.\
\- Index frequently queried fields.\
\- Separate accounts from individual life saves.\
\- Allow multiple characters or save slots per account.\
\- Store important historical events.\
\- Use structured JSONB only when it provides a real benefit.\
\- Avoid putting the entire game state in one giant JSON object.\
\- Maintain a reliable event history and current state snapshot.\
\- Add migrations for every schema change.\
\- Include realistic fictional seed data.\
\
\## Security\
\
Implement Row Level Security on all user-owned data.\
\
A player must never be able to read or modify another player's private saves.\
\
Never expose Supabase service-role credentials to the browser.\
\
Use server-side Supabase clients for privileged operations.\
\
Validate ownership and authorization on every sensitive operation.\
\
Do not trust user-supplied player IDs, character IDs, balances, outcomes, or permissions.\
\
Protect API routes against abuse.\
\
Use secure authentication and session handling.\
\
Keep environment variables out of source control.\
\
Create a safe environment-variable example file without real credentials.\
\
Document Supabase setup and migration commands.\
\
\# 13. VERCEL DEPLOYMENT\
\
Prepare the application for Vercel.\
\
Requirements:\
\
\- Production build must succeed.\
\- Environment variables must be documented.\
\- Supabase URL and public anon key must be configured safely.\
\- No privileged secret may be exposed in client-side bundles.\
\- Handle production errors.\
\- Configure appropriate caching.\
\- Avoid caching personalized player state publicly.\
\- Use appropriate route protection.\
\- Support preview deployments.\
\- Ensure scheduled jobs or background work are authenticated and idempotent.\
\- Do not rely on a single long-running Vercel request to simulate an entire world.\
\
If background processing requires an external worker or scheduled service, isolate that requirement and document the recommended setup.\
\
Do not invent deployment credentials or claim deployment succeeded without actually deploying.\
\
\# 14. VISUAL DESIGN DIRECTION\
\
The design should feel premium, distinctive, and carefully art-directed.\
\
Think:\
\
\- Apple Human Interface Guidelines.\
\- High-quality consumer productivity applications.\
\- Modern simulation games.\
\- Editorial layouts.\
\- Sophisticated social applications.\
\- Subtle interactive environments.\
\
Do not copy any specific company's interface.\
\
\## Visual characteristics\
\
\- Restrained color palette.\
\- Excellent typography.\
\- Strong visual hierarchy.\
\- Generous but intentional whitespace.\
\- Thoughtful spacing.\
\- Clear navigation.\
\- Carefully designed empty states.\
\- Consistent iconography.\
\- Beautiful typography hierarchy.\
\- Subtle depth.\
\- Purposeful animation.\
\- Responsive layouts.\
\
Avoid:\
\
\- Generic SaaS dashboard appearance.\
\- Excessive glassmorphism.\
\- Unnecessary gradients.\
\- Glowing shadows.\
\- Excessive borders.\
\- Overuse of rounded cards.\
\- Huge empty hero sections inside the game.\
\- Excessive emoji.\
\- Generic AI-generated illustrations.\
\- Overloaded dashboards.\
\- Inter as an automatic default font choice.\
\- Unnecessary decorative elements.\
\- Random animations.\
\- Every section being a separate card.\
\
The product should look like a coherent application, not a collection of UI kits.\
\
Use a carefully selected typography system. Choose a suitable system or licensed font and verify its usage rights.\
\
Use semantic design tokens for:\
\
\- Backgrounds.\
\- Surfaces.\
\- Text.\
\- Muted text.\
\- Accent colors.\
\- Status colors.\
\- Borders.\
\- Spacing.\
\- Radius.\
\- Shadows.\
\- Typography.\
\- Motion timing.\
\
Support light and dark themes if they can be implemented consistently.\
\
Accessibility is mandatory.\
\
Support keyboard navigation, visible focus, reduced motion, appropriate contrast, semantic HTML, and screen readers.\
\
\# 15. MOTION PRIMITIVES AND MICRO-INTERACTIONS\
\
Use https\://motion-primitives.com/ as the main reference for interaction design.\
\
Read its documentation and GitHub repository before implementation.\
\
Do not blindly copy the marketing site's visual style.\
\
Select components that improve the actual gameplay experience.\
\
Potential uses include:\
\
\- Text reveal for important milestones.\
\- Number transitions for balances and progression.\
\- Smooth tab transitions.\
\- Dialog and popover animations.\
\- Expandable details.\
\- Animated lists.\
\- Progress indicators.\
\- Subtle navigation transitions.\
\- Toast feedback.\
\- Contextual event reveals.\
\- Character profile transitions.\
\- Timeline progression.\
\- Action confirmation feedback.\
\
Create a consistent motion system.\
\
Every animation must have a purpose.\
\
Examples:\
\
Completing an activity:\
\- A subtle interaction response.\
\- Relevant skill progression.\
\- A concise result message.\
\- Updated values animate into place.\
\
Receiving an opportunity:\
\- A restrained notification.\
\- Contextual details.\
\- Clear available actions.\
\
Completing a major milestone:\
\- A more memorable but brief transition.\
\- A story entry.\
\- An achievement if appropriate.\
\
Changing screens:\
\- Preserve spatial and contextual continuity.\
\- Avoid unnecessary full-screen animations.\
\
Motion requirements:\
\
\- Keep animations responsive.\
\- Avoid long blocking transitions.\
\- Respect prefers-reduced-motion.\
\- Avoid animating large numbers of DOM elements unnecessarily.\
\- Use CSS for simple transitions.\
\- Use Motion Primitives where they add value.\
\- Avoid multiple animation systems competing with one another.\
\
Sound and haptics can be considered later for native iOS. Do not simulate haptics in a web application.\
\
\# 16. INITIAL PLAYABLE EXPERIENCE\
\
Build a complete initial game experience rather than a collection of disconnected feature pages.\
\
The initial playable scenario should be:\
\
A player starts at age 18 at a fictional university.\
\
They create their character and begin their first semester.\
\
The player can:\
\
\- Attend lectures.\
\- Study.\
\- Join a club.\
\- Meet other students.\
\- Build friendships.\
\- Interact with roommates.\
\- Attend social events.\
\- Manage money.\
\- Apply for an internship.\
\- Develop skills.\
\- Make academic decisions.\
\- Advance in-game time.\
\- Experience events and consequences.\
\
The world should contain a small but believable group of persistent NPCs.\
\
At least one NPC should have a meaningful personality, goals, background, and evolving relationship with the player.\
\
The player should be able to see their history and how decisions change their life.\
\
The initial career progression should include a coherent route from university to an internship and an entry-level professional role.\
\
Build a deep first career family, preferably technology/business, with the architecture ready to expand.\
\
Do not create superficial placeholder implementations for every career.\
\
\# 17. GAME CONTENT AND REALISM\
\
Create believable fictional content.\
\
Include:\
\
\- At least one fictional university.\
\- One fictional city.\
\- Several campus locations.\
\- A small group of named NPCs.\
\- Clubs and organizations.\
\- Courses.\
\- Activities.\
\- Social events.\
\- Internship opportunities.\
\- Entry-level jobs.\
\- Career skills.\
\- Personal goals.\
\- Financial obligations.\
\- A starter event catalog.\
\
Content should feel authored and coherent.\
\
NPCs should not all speak identically.\
\
Avoid repetitive, generic AI prose.\
\
Use a consistent writing style: natural, concise, specific, and human.\
\
Make events context-sensitive.\
\
For example, do not offer a graduation event to someone who has not met the academic requirements.\
\
Do not show an internship opportunity that the player is ineligible for without explaining what they need to qualify.\
\
\# 18. PLAYER EXPERIENCE AND UX PSYCHOLOGY\
\
Apply the following UX principles throughout:\
\
\## Progressive disclosure\
\
Only show the information needed for the current decision.\
\
\## Cognitive load\
\
Avoid presenting too many choices at once.\
\
Group related information and prioritize important actions.\
\
\## Feedback\
\
Every meaningful action must produce understandable feedback.\
\
\## User control\
\
Players should understand what will happen before committing to major decisions.\
\
\## Recognition over recall\
\
Make important information visible when needed rather than forcing players to remember it.\
\
\## Consistency\
\
Keep navigation, controls, labels, and interaction patterns consistent.\
\
\## Context awareness\
\
The interface must respond to the player's current age, location, education, career, relationships, and circumstances.\
\
\## Meaningful choice\
\
Decisions should have tradeoffs. Avoid fake choices that all lead to the same outcome.\
\
\## Accessibility\
\
Do not rely exclusively on color, animation, or visual position to communicate information.\
\
Make the game easy to understand for a first-time player without making it shallow for experienced players.\
\
\# 19. ANALYTICS AND PRODUCT METRICS\
\
Create an analytics abstraction so product analytics can be connected later.\
\
Track meaningful product events where appropriate:\
\
\- Onboarding completed.\
\- First meaningful decision.\
\- First activity completed.\
\- First NPC relationship established.\
\- First in-game week completed.\
\- First semester completed.\
\- First internship application.\
\- First career transition.\
\- Annual recap viewed.\
\- Player returns to an existing save.\
\
Design the event structure so analytics providers can be replaced.\
\
Important metrics to evaluate later:\
\
\- Day 1 retention.\
\- Day 7 retention.\
\- Day 30 retention.\
\- Time to first meaningful decision.\
\- Average meaningful actions per session.\
\- First semester completion.\
\- NPC interaction depth.\
\- Career progression.\
\- Annual recap engagement.\
\
Do not add invasive tracking.\
\
Respect privacy and provide clear account/data controls.\
\
\# 20. MONETIZATION ARCHITECTURE\
\
Do not implement aggressive monetization during the initial build.\
\
Design the architecture so monetization can be added later.\
\
Potential future models:\
\
\- Free core experience.\
\- Premium subscription.\
\- Optional cosmetic personalization.\
\- Additional story or career content packs.\
\- Additional character slots.\
\
Do not paywall basic gameplay.\
\
Do not sell guaranteed career success, relationship outcomes, or competitive advantages.\
\
If monetization is added, it must be transparent and implemented using the appropriate payment provider.\
\
Do not implement real payments until explicitly requested.\
\
\# 21. TESTING REQUIREMENTS\
\
Write meaningful tests for the game engine.\
\
At minimum test:\
\
\- Character creation.\
\- Time advancement.\
\- Activity validation.\
\- Activity time consumption.\
\- Skill progression.\
\- Academic progression.\
\- Financial transactions.\
\- Career eligibility.\
\- Job applications.\
\- Career changes.\
\- Relationship changes.\
\- NPC memory creation.\
\- Event eligibility.\
\- Story timeline generation.\
\- Save ownership.\
\- Duplicate action prevention.\
\
Test important complete journeys using Playwright:\
\
1\. Create account.\
2\. Create a character.\
3\. Start university.\
4\. Complete an activity.\
5\. Interact with an NPC.\
6\. Advance time.\
7\. Complete an academic milestone.\
8\. Apply for an internship.\
9\. View the updated life timeline.\
\
Do not claim functionality works without testing it.\
\
\# 22. DEVELOPMENT PROCESS\
\
Follow this process.\
\
\## Phase 1: Repository audit\
\
Before making changes:\
\
\- Inspect the entire existing repository.\
\- Identify the framework and package manager.\
\- Review existing dependencies.\
\- Understand existing routes and components.\
\- Inspect existing styling and design conventions.\
\- Identify what already works.\
\- Identify broken or incomplete functionality.\
\- Check for existing Supabase configuration.\
\- Check the current build and test status.\
\
Do not delete existing work without understanding it.\
\
Do not overwrite useful existing components just to impose a new structure.\
\
\## Phase 2: Architecture and design foundation\
\
Establish:\
\
\- Project structure.\
\- Design tokens.\
\- Typography.\
\- Navigation.\
\- Responsive layout.\
\- Reusable components.\
\- Supabase integration.\
\- Authentication.\
\- Database migrations.\
\- Game-engine boundaries.\
\
\## Phase 3: Core simulation\
\
Implement:\
\
\- Character creation.\
\- Player state.\
\- In-game time.\
\- Activities.\
\- Skills.\
\- Education.\
\- NPCs.\
\- Relationships.\
\- Financial transactions.\
\- Event system.\
\- Story history.\
\
\## Phase 4: Main product experience\
\
Implement:\
\
\- Today.\
\- Explore.\
\- Career.\
\- Connect.\
\- My Life.\
\
Connect every screen to real persisted data.\
\
\## Phase 5: Gameplay depth\
\
Implement the initial university semester, persistent NPC interactions, academic progression, internship applications, and the first career transition.\
\
\## Phase 6: Quality and polish\
\
Implement:\
\
\- Motion Primitives.\
\- Loading states.\
\- Empty states.\
\- Error states.\
\- Responsive behavior.\
\- Accessibility.\
\- Tests.\
\- Performance improvements.\
\- Security review.\
\
\## Phase 7: Deployment readiness\
\
Prepare Vercel deployment.\
\
Provide:\
\
\- Required environment variables.\
\- Supabase setup steps.\
\- Database migration instructions.\
\- Seed instructions.\
\- Local development instructions.\
\- Vercel deployment instructions.\
\- Known limitations.\
\
Do not claim deployment is complete until it has actually been completed and verified.\
\
\# 23. IMPORTANT IMPLEMENTATION RULES\
\
1\. Do not stop after writing a project plan. Start implementing.\
2\. Do not build a static mockup and call it a game.\
3\. Do not create buttons that do nothing.\
4\. Do not use fake numbers presented as persisted player data.\
5\. Do not hardcode player-specific game state into components.\
6\. Do not put authoritative simulation logic in the browser.\
7\. Do not generate random NPCs every time a screen loads.\
8\. Do not let AI invent authoritative game outcomes.\
9\. Do not create excessive abstractions before they are needed.\
10\. Do not prematurely introduce microservices.\
11\. Do not install unnecessary dependencies.\
12\. Do not use placeholder content where functional implementation is expected.\
13\. Do not compromise security for development convenience.\
14\. Do not expose secrets.\
15\. Do not break existing functionality.\
16\. Do not sacrifice usability for visual effects.\
17\. Do not use generic SaaS dashboard templates.\
18\. Do not copy another life simulation game's distinctive presentation.\
19\. Do not leave TypeScript errors or broken imports.\
20\. Run tests and production builds regularly.\
\
When a feature is too large to finish safely in one pass, implement a complete, working vertical slice and document the remaining work. Do not pretend an unfinished system is complete.\
\
\# 24. DEFINITION OF DONE\
\
The first complete release candidate should allow a new user to:\
\
\- Register and authenticate.\
\- Create a character.\
\- Start a new life at age 18.\
\- Attend a fictional university.\
\- Navigate the initial world.\
\- Perform meaningful activities.\
\- Advance in-game time.\
\- Develop skills.\
\- Meet persistent NPCs.\
\- Build and change relationships.\
\- Manage basic finances.\
\- Complete academic milestones.\
\- Apply for internships.\
\- Experience a career opportunity.\
\- See consequences reflected in their state.\
\- Review their personal history.\
\- Close the application and return later to find their save intact.\
\
All important game state must persist in Supabase.\
\
All player-owned data must be protected by appropriate RLS policies.\
\
The core simulation must be independently testable.\
\
The app must work without an AI API key.\
\
The production build must succeed.\
\
The interface must work on desktop, tablet, and mobile.\
\
The game should feel like one cohesive product, not five disconnected dashboards.\
\
\# 25. FINAL EXPECTATION\
\
I want you to build a product that feels like a serious, original consumer game with the potential to become a native iOS application.\
\
Prioritize:\
\
1\. A genuinely fun and coherent simulation.\
2\. Strong architecture.\
3\. Persistent, believable NPCs.\
4\. Meaningful career and life progression.\
5\. An exceptionally polished user experience.\
6\. Security and reliable persistence.\
7\. Future extensibility.\
\
Start by auditing the repository. Then give me a concise implementation plan and immediately begin Phase 1 and Phase 2.\
\
Continue implementing in logical phases. After each phase:\
\
\- Run relevant tests.\
\- Run TypeScript checks.\
\- Run the production build when appropriate.\
\- Fix errors before proceeding.\
\- Summarize what was implemented.\
\- Identify any remaining blockers.\
\
Do not ask me to approve every minor decision. Make thoughtful product and engineering decisions independently.\
\
If an external credential or account action is required, implement the integration safely and tell me exactly what I need to configure.\
\
The objective is not to create the appearance of a life simulation. The objective is to build the foundations of a real, playable, persistent life simulation game.\

## My recommendation on Motion Primitives vs. Bencho

**Motion Primitives**

(My choice)

Use as your primary animation and interaction toolkit. It is a good fit for custom transitions, text effects, animated components, and polished UI feedback.

Documentation · GitHub

---

**Bencho**\
Useful as an optional source of individual components and sound effects, but I wouldn't make it a core dependency or buy Pro before you know which specific blocks you need.

Website · Motion Primitives GitHub

**One important implementation suggestion:** Don't ask Claude to build every career, every NPC behavior, and every world location in one enormous pass. The prompt deliberately requires a complete playable college-to-first-job experience first, with architecture for expansion. That gives you a real game to test rather than a visually impressive but shallow application.