<!-- Use this file to provide workspace-specific custom instructions to Copilot. For more details, visit https://code.visualstudio.com/docs/copilot/copilot-customization#_use-a-githubcopilotinstructionsmd-file -->
- [x] Verify that the copilot-instructions.md file in the .github directory is created.

- [x] Clarify Project Requirements
	<!-- Requirements are fully specified in the master build prompt. -->

- [x] Scaffold the Project
	<!-- Create the Vite/React frontend and FastAPI backend in the current monorepo. -->

- [x] Customize the Project
	<!-- Implement DRPI analytics, APIs, data layer, UI, exports, and seeded mode. -->

- [x] Install Required Extensions
	<!-- No additional extensions are required by the selected Vite setup. -->

- [x] Compile the Project
	<!-- Install dependencies, lint, type-check, test, and build. -->

- [x] Create and Run Task
	<!-- Add workspace tasks for the documented developer workflow. -->

- [x] Launch the Project
	<!-- Launch both services and validate the application in a browser. -->

- [x] Ensure Documentation is Complete
	<!-- Keep README and project documentation synchronized with implementation. -->

- Work through each checklist item systematically.
- Keep communication concise and focused.
- Follow development best practices.
- Preserve strict separation between UI, data access, analytics, and persistence.
- Seed/offline mode must work without network access, API keys, PostgreSQL, or Redis.
- Never fabricate unavailable values; preserve missingness and source metadata.
- All research outputs must state “Not investment advice.”
