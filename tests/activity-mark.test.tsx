import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { AIChat } from "../src/components/AIChat";
import { BookBuildPanel } from "../src/components/BookBuildPanel";
import type { AIChat as Chat, AIMessage } from "../src/shared/ai";
import { createBook } from "../src/shared/books";

const previousApi = window.notesDesktop;
afterEach(() => {
  window.notesDesktop = previousApi;
  vi.useRealTimers();
});

it("only acknowledges a live successful reply, never a stopped reply or saved history", () => {
  vi.useFakeTimers();
  window.notesDesktop = {} as typeof window.notesDesktop;
  const view = (status: AIMessage["status"], id = "reply") => {
    const chat: Chat = {
      id: "chat", title: "Fixture", providerId: "offline", modelId: "local", createdAt: "", updatedAt: "",
      messages: [{ id, status, role: "assistant", content: "Example", createdAt: "" }]
    };
    return <AIChat providers={[]} chats={[chat]} onChats={vi.fn()} onSettings={vi.fn()} draft="" onDraft={vi.fn()}/>;
  };
  const { container, rerender } = render(view("complete"));
  expect(container.querySelector(".activity-mark")).toBeNull();
  rerender(view("streaming", "active"));
  expect(container.querySelector(".activity-chat")).toHaveAttribute("aria-hidden", "true");
  expect(screen.getByRole("button", { name: "Stop generating" })).toBeEnabled();
  rerender(view("stopped", "active"));
  expect(container.querySelector(".activity-mark")).toBeNull();
  rerender(view("streaming", "retry"));
  rerender(view("complete", "retry"));
  expect(container.querySelector(".activity-done")).toBeVisible();
  act(() => vi.advanceTimersByTime(1700));
  expect(container.querySelector(".activity-mark")).toBeNull();
});

it("ties build activity to preflight, cancellation, failure and successful completion", async () => {
  let finish!: (value: object) => void;
  const buildBook = vi.fn(() => new Promise(resolve => { finish = resolve; }));
  window.notesDesktop = {
    validateBook: async () => ({ ok: true, issues: [] }),
    getBookWebsite: async () => ({ ok: true, built: false }),
    inspectBuildEnvironment: async () => ({ ok: true, checks: [] }),
    buildBook
  } as unknown as typeof window.notesDesktop;
  const { container } = render(<BookBuildPanel book={createBook().book} onClose={vi.fn()} onNavigate={vi.fn()} onNotice={vi.fn()}/>);
  expect(screen.getByRole("status").querySelector(".activity-build")).toBeVisible();
  const build = await screen.findByRole("button", { name: "Choose Location and Build" });
  await screen.findByText("Preflight passed");
  fireEvent.click(build);
  expect(screen.getByRole("status")).toHaveTextContent("Building with Jupyter Book");
  expect(container.querySelector(".activity-build")).toBeVisible();
  await act(async () => finish({ ok: false, canceled: true }));
  expect(container.querySelector(".activity-mark")).toBeNull();
  fireEvent.click(build);
  await act(async () => finish({ ok: false, error: "Could not build" }));
  expect(container.querySelector(".activity-failed")).toBeVisible();
  expect(container.querySelector(".activity-done")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Try Build Again" }));
  await act(async () => finish({ ok: true, issues: [], durationMs: 1200, htmlPath: "index.html" }));
  expect(screen.getByRole("status")).toHaveTextContent("Completed in 1.2 seconds");
  expect(container.querySelector(".activity-done")).toBeVisible();
});
