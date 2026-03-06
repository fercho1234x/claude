# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

UIGen is an AI-powered React component generator with live preview. Users describe components in chat; Claude generates them and updates a sandboxed iframe in real time. Works with or without an Anthropic API key (falls back to a mock provider).

## Common Commands

```bash
# Setup (first time only)
npm run setup              # Install dependencies, generate Prisma client, run migrations

# Development
npm run dev                # Start Next.js dev server with Turbopack
npm run dev:daemon         # Start dev server in background, logs to logs.txt

# Testing
npm test                   # Run all tests with Vitest
npm test -- <test-file>    # Run specific test file

# Database
npx prisma generate        # Regenerate Prisma client after schema changes (output: src/generated/prisma)
npx prisma migrate dev     # Create and apply new migration
npm run db:reset           # Reset database (deletes all data)
npx prisma studio          # Open Prisma Studio to view/edit database

# Build & Production
npm run build
npm start
npm run lint
```

## Architecture Overview

### Virtual File System (VFS)

The core abstraction is an **in-memory virtual file system** — files are never written to disk.

- `src/lib/file-system.ts` — `VirtualFileSystem` class with CRUD operations, serialization, and text-editor commands (`viewFile`, `replaceInFile`, `insertInFile`)
- `src/lib/contexts/file-system-context.tsx` — React context wrapping VFS; provides `useFileSystem()` hook and `handleToolCall()` which applies AI tool results to the client-side VFS
- VFS is serialized to JSON for transmission to the API and for storage in the database

### AI Chat Flow

1. User message → `ChatProvider` (`src/lib/contexts/chat-context.tsx`) via Vercel AI SDK `useChat`
2. POST to `/api/chat/route.ts` with messages, serialized VFS (`files`), and optional `projectId`
3. Server reconstructs VFS, calls `streamText` with two tools exposed to Claude
4. Client receives streaming response; tool calls are routed to `handleToolCall` → updates client VFS → triggers preview re-render
5. On finish, server saves updated VFS + messages to the database (authenticated users only)

### AI Tools

Defined in `/api/chat/route.ts` and implemented in `src/lib/tools/`:

- **`str_replace_editor`** (`str-replace.ts`) — `view`, `create`, `str_replace`, `insert` commands
- **`file_manager`** (`file-manager.ts`) — `rename`, `delete` commands

The model in use is `claude-haiku-4-5` (`src/lib/provider.ts`). When `ANTHROPIC_API_KEY` is absent, a `MockLanguageModel` is used that generates static counter/form/card components.

### Live Preview System

`PreviewFrame` (`src/components/preview/PreviewFrame.tsx`) watches VFS changes and regenerates the iframe:

1. `createImportMap()` in `src/lib/transform/jsx-transformer.ts`:
   - Transforms JSX/TSX to JS using `@babel/standalone`
   - Creates blob URLs for each file and builds an ES module import map
   - Maps `@/` alias to VFS root `/` (not Next.js `src/`)
   - Resolves unknown third-party imports to `https://esm.sh/<package>`
   - Collects CSS and injects it as `<style>` tags
   - Returns syntax errors to display in preview instead of crashing
2. `createPreviewHTML()` generates an HTML document with:
   - Tailwind CSS via CDN
   - The import map
   - A React error boundary
   - Entry point: `/App.jsx` (or `/App.tsx`)
3. HTML is injected into a sandboxed `<iframe srcdoc>`

### Database Schema

The database schema is defined in `prisma/schema.prisma`. Always consult it when you need to understand the structure of the data stored in the database.

### Authentication & Persistence

- JWT in HTTP-only cookies (`src/lib/auth.ts`), passwords hashed with bcrypt
- Anonymous users: work tracked in `localStorage` via `src/lib/anon-work-tracker.ts`
- Authenticated users: projects saved to SQLite via Prisma (`src/lib/prisma.ts`)
- `Project` model stores `name`, `messages` (JSON string), `data` (serialized VFS JSON), `userId`
- Prisma client is generated to `src/generated/prisma` (not the default location)

### Project Structure

```
src/
  app/
    api/chat/route.ts       # Main AI streaming endpoint
    [projectId]/page.tsx    # Individual project view
    page.tsx                # Home page
    main-content.tsx        # Root layout content
  components/
    chat/                   # ChatInterface, MessageList, MessageInput, MarkdownRenderer
    editor/                 # CodeEditor (Monaco), FileTree
    preview/                # PreviewFrame (iframe + JSX transform)
    auth/                   # SignInForm, SignUpForm, AuthDialog
    ui/                     # shadcn/ui components
  lib/
    file-system.ts          # VirtualFileSystem class
    contexts/               # FileSystemContext, ChatContext
    tools/                  # str-replace.ts, file-manager.ts
    transform/              # jsx-transformer.ts
    prompts/generation.tsx  # System prompt for component generation
    auth.ts                 # JWT helpers
    provider.ts             # getLanguageModel() — real or mock
    anon-work-tracker.ts    # localStorage persistence for anonymous users
  actions/                  # Server actions: create-project, get-project, get-projects
  hooks/
    use-auth.ts
prisma/
  schema.prisma
  dev.db
```

## Code Style

- **Comments**: Use sparingly. Only comment complex or non-obvious logic; do not comment self-evident code.

## Key Constraints

- **Entry point**: Preview always looks for `/App.jsx` or `/App.tsx` as the root component
- **Import alias**: In generated component code, `@/` resolves to VFS root `/` — not the Next.js `src/` directory
- **No HTML files**: Projects consist only of JSX/TSX/CSS; HTML is generated by the preview system
- **Third-party packages**: Available in preview via `esm.sh` CDN — no bundler step
- **Tests**: Vitest with jsdom environment; test files located in `__tests__` directories alongside source
