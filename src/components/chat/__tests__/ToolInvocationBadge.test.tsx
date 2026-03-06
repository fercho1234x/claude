import { test, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

afterEach(() => {
  cleanup();
});
import { getToolLabel, ToolInvocationBadge } from "../ToolInvocationBadge";

// --- getToolLabel unit tests ---

test("getToolLabel: str_replace_editor create", () => {
  expect(getToolLabel("str_replace_editor", { command: "create", path: "/App.jsx" })).toBe("Creating App.jsx");
});

test("getToolLabel: str_replace_editor str_replace", () => {
  expect(getToolLabel("str_replace_editor", { command: "str_replace", path: "/components/Card.jsx" })).toBe("Editing Card.jsx");
});

test("getToolLabel: str_replace_editor insert", () => {
  expect(getToolLabel("str_replace_editor", { command: "insert", path: "/components/Card.jsx" })).toBe("Editing Card.jsx");
});

test("getToolLabel: str_replace_editor view", () => {
  expect(getToolLabel("str_replace_editor", { command: "view", path: "/index.ts" })).toBe("Viewing index.ts");
});

test("getToolLabel: str_replace_editor unknown command with path", () => {
  expect(getToolLabel("str_replace_editor", { command: "unknown", path: "/foo.tsx" })).toBe("Editing foo.tsx");
});

test("getToolLabel: str_replace_editor unknown command without path", () => {
  expect(getToolLabel("str_replace_editor", {})).toBe("Editing file");
});

test("getToolLabel: file_manager rename", () => {
  expect(getToolLabel("file_manager", { command: "rename", path: "/old.jsx" })).toBe("Renaming old.jsx");
});

test("getToolLabel: file_manager delete", () => {
  expect(getToolLabel("file_manager", { command: "delete", path: "/unused.jsx" })).toBe("Deleting unused.jsx");
});

test("getToolLabel: file_manager unknown command with path", () => {
  expect(getToolLabel("file_manager", { command: "unknown", path: "/foo.jsx" })).toBe("foo.jsx");
});

test("getToolLabel: file_manager unknown command without path", () => {
  expect(getToolLabel("file_manager", {})).toBe("file_manager");
});

test("getToolLabel: unknown toolName returns toolName", () => {
  expect(getToolLabel("some_other_tool", { path: "/foo.jsx" })).toBe("some_other_tool");
});

test("getToolLabel: path undefined falls back to 'file'", () => {
  expect(getToolLabel("str_replace_editor", { command: "create" })).toBe("Creating file");
});

test("getToolLabel: path empty string falls back to 'file'", () => {
  expect(getToolLabel("str_replace_editor", { command: "create", path: "" })).toBe("Creating file");
});

// --- ToolInvocationBadge render tests ---

test("ToolInvocationBadge shows spinner when state is 'call'", () => {
  const { container } = render(
    <ToolInvocationBadge toolName="str_replace_editor" args={{ command: "create", path: "/App.jsx" }} state="call" />
  );
  expect(screen.getByText("Creating App.jsx")).toBeDefined();
  // Spinner has animate-spin class
  expect(container.querySelector(".animate-spin")).toBeDefined();
  // No green dot
  expect(container.querySelector(".bg-emerald-500")).toBeNull();
});

test("ToolInvocationBadge shows spinner when state is 'partial-call'", () => {
  const { container } = render(
    <ToolInvocationBadge toolName="str_replace_editor" args={{}} state="partial-call" />
  );
  expect(container.querySelector(".animate-spin")).toBeDefined();
  expect(container.querySelector(".bg-emerald-500")).toBeNull();
});

test("ToolInvocationBadge shows green dot when state is 'result' and result is defined", () => {
  const { container } = render(
    <ToolInvocationBadge toolName="str_replace_editor" args={{ command: "create", path: "/App.jsx" }} state="result" result="Success" />
  );
  expect(screen.getByText("Creating App.jsx")).toBeDefined();
  expect(container.querySelector(".bg-emerald-500")).toBeDefined();
  expect(container.querySelector(".animate-spin")).toBeNull();
});

test("ToolInvocationBadge shows spinner when state is 'result' but result is undefined", () => {
  const { container } = render(
    <ToolInvocationBadge toolName="str_replace_editor" args={{ command: "create", path: "/App.jsx" }} state="result" result={undefined} />
  );
  expect(container.querySelector(".animate-spin")).toBeDefined();
  expect(container.querySelector(".bg-emerald-500")).toBeNull();
});
