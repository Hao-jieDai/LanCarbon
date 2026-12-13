import { ConfirmationDialog } from "./ConfirmationDialog";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import "katex/dist/katex.min.css";
import { renderMystPreview } from "../preview/mystPreview";
import type { AIChat as Conversation, AIMessage, AIProvider } from "../shared/ai";
import { ChatIcon } from "./ChatIcon";
import { ActivityMark } from "./ActivityMark";
import { ChatSources } from "./ChatSources";
import { emptyKnowledgeScope, selectedKnowledgeSources, type KnowledgeScope } from "../shared/knowledge";
import { hasChatSources, citationLocation, citedLabels, mapCitations, type ChatSourceCatalogue, type CitationTarget } from "../shared/grounding";
import { ThemedSelect } from "./ThemedSelect";
import { chatMarkdown } from "../shared/chatText";
import type { WritingScope } from "../shared/writingWorkspace";
import type { WorkspaceFile } from "../shared/types";

// Only acknowledge a live reply. Opening an already completed conversation stays quiet.
function ReplyActivity({ status }: { status: AIMessage["status"] }) {
  const [live, setLive] = useState(status === "streaming");
  useEffect(() => {
    if (status !== "complete") {
      setLive(status === "streaming");
      return;
    }
    if (!live) return;
    const timer = window.setTimeout(() => setLive(false), 1600);
    return () => window.clearTimeout(timer);
  }, [status, live]);
  if (status === "streaming") return <ActivityMark kind="chat" size={18}/>;
  return live && status === "complete" ? <ActivityMark kind="done" size={18}/> : null;
}

const Message = memo(function Message({ message, onCopy, onCitation }: { message: AIMessage; onCopy(text: string): void; onCitation(messageId: string, label: string): void }) {
  const evidence = message.grounding?.evidence ?? [], labels = citedLabels(message.content);
  const [expanded, setExpanded] = useState(false);
  const markdown = message.role === "assistant" ? chatMarkdown(message.content) : message.content;
  const referenced = mapCitations(markdown, label => evidence.some(hit => hit.label === label) ? `[${label}](#evidence-${message.id}-${label})` : `[${label}]`);
  const rendered = useMemo(() => message.role === "assistant" && message.status !== "streaming" && message.content ? renderMystPreview({ id: message.id, title: "AI reply", content: referenced, navigationAnchors: evidence.map(hit => `evidence-${message.id}-${hit.label}`) }) : null, [referenced, message.status, message.role, message.id, message.grounding]);
  return <article className={`ai-message ai-message-${message.role}`} aria-label={message.role === "user" ? "Your message" : "AI reply"}>
    <header><strong>{message.role === "user" ? "You" : `${message.providerName} · ${message.modelName}`}</strong>{message.content && <button className="quiet-button" aria-label={`Copy ${message.role === "user" ? "message" : "reply"}`} onClick={() => onCopy(markdown + (message.grounding?.quantityCheck?.issues.length ? "\n\nCheck amounts:\n" + message.grounding.quantityCheck.issues.map(issue => "- " + issue).join("\n") : ""))}>Copy</button>}</header>
    {message.reasoning && <details className="ai-reasoning"><summary>Reasoning</summary><pre>{message.reasoning}</pre></details>}
    {rendered && !rendered.error ? <div className="markdown-preview ai-markdown"><div className="preview-body" onClick={event => { const link = (event.target as HTMLElement).closest("a"); if (link) { event.preventDefault(); const label = link.getAttribute("href")?.match(/-([S][1-9]\d{0,2})$/)?.[1]; if (label && evidence.some(hit => hit.label === label)) { setExpanded(true); onCitation(message.id, label); } } }} dangerouslySetInnerHTML={{ __html: rendered.html }}/></div> : <div className="ai-plain-text">{message.content || (message.status === "streaming" ? (message.reasoning ? "Thinking…" : "Waiting for the model…") : "")}</div>}
    {message.status === "streaming" && <span className="ai-generating" role="status">{message.progress || "Generating…"}</span>}
    {message.grounding?.quantityCheck?.status === "needs-review" && <details className="chat-quantity-check" open><summary>Check amounts</summary>{message.grounding.quantityCheck.issues.map((issue, i) => <p className="modal-help" key={i}>{issue}</p>)}</details>}
    {message.grounding && <details className="chat-evidence" open={expanded} onToggle={event => setExpanded(event.currentTarget.open)}><summary>Evidence · {message.grounding.evidence.length} excerpts · {message.grounding.mode === "full-text" ? "PaperQA · full text" : message.grounding.mode}</summary>
      {message.grounding.research && <p className="modal-help">{new Set(evidence.map(hit => hit.source.id)).size} sources represented · {message.grounding.research.searches} searches · {message.grounding.research.modelChecks} auxiliary model calls{message.grounding.research.supplemented ? " · Supplementary search completed" : ""}{message.grounding.research.review === "limited" ? " · Coverage needs checking" : ""}{message.grounding.research.answerRevision === "applied" ? " · Answer checked against sources" : message.grounding.research.answerRevision === "failed" ? " · Answer check incomplete" : ""}.</p>}
      {message.grounding.warnings.map((text, i) => <p key={i} className="modal-help">{text}</p>)}
      {evidence.map(hit => <article key={hit.label} aria-label={`Evidence ${hit.label}`}><header><strong>{hit.label} · {hit.source.title}</strong><button className="quiet-button" onClick={() => onCitation(message.id, hit.label)}>Open source</button></header><small>{citationLocation(hit)}{labels.has(hit.label) ? " · Cited" : message.grounding?.mode === "full-text" ? " · Included" : " · Retrieved"}</small><blockquote>{hit.chunk.text}</blockquote></article>)}
    </details>}
    {message.error && <p className={message.status === "error" ? "ai-error" : "modal-help"} role={message.status === "error" ? "alert" : "status"}>{message.error}</p>}
  </article>;
});

export function AIChat({ providers, chats, onChats, onSettings, draft, onDraft, beforeChange, onCitationOpen, onNoteExported, writing, pageHistory = false }: { pageHistory?: boolean; writing?: { noteId: string; title: string; selectionKey: string; range: WritingScope; inBook: boolean; onRange(value: WritingScope): void; getScope(): KnowledgeScope }; onNoteExported?(workspace: WorkspaceFile, noteId: string): void; beforeChange?(): Promise<void>; onCitationOpen?(target: CitationTarget): void; providers: AIProvider[]; chats: Conversation[]; onChats(value: Conversation[] | ((previous: Conversation[]) => Conversation[])): void; onSettings(): void; draft: string; onDraft(value: string): void }) {
  const [selected, setSelected] = useState(() => { try { return localStorage.getItem(writing?.selectionKey ?? (pageHistory ? "lancarbon-page-chat-history" : "lancarbon-active-chat")) || ""; } catch { return ""; } });
  const [catalogue, setCatalogue] = useState<ChatSourceCatalogue>({ sources: [], books: [], folders: [] });
  const [sourceDialog, setSourceDialog] = useState(false);
  const [choice, setChoice] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [dialog, setDialog] = useState<"rename" | "delete" | "pdf" | "note" | null>(null);
  const [includeThinking, setIncludeThinking] = useState(true);
  const [includeEvidence, setIncludeEvidence] = useState(false);
  const [title, setTitle] = useState("");
  const thread = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const [showLatest, setShowLatest] = useState(false);
  const followLatest = () => {
    follow.current = true;
    setShowLatest(false);
    if (thread.current) thread.current.scrollTop = thread.current.scrollHeight;
  };
  const chat = chats.find(item => item.id === selected) ?? chats[0];
  const ordered = [...chats].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const options = providers.filter(provider => provider.hasKey).flatMap(provider => provider.models.filter(model => model.purpose === "chat").map(model => ({ value: JSON.stringify([provider.id, model.id]), label: `${provider.name} · ${model.name}` })));
  const savedChoice = chat ? JSON.stringify([chat.providerId, chat.modelId]) : "";
  const value = options.some(item => item.value === choice) ? choice : options.some(item => item.value === savedChoice) ? savedChoice : (chat?.messages.length ? undefined : options.find(item => { const [id, model] = JSON.parse(item.value); return providers.find(provider => provider.id === id)?.defaultModel === model; }))?.value ?? "";
  const latest = chat?.messages.at(-1);
  const generating = latest?.status === "streaming";
  const upsert = (next: Conversation) => onChats(previous => previous.some(item => item.id === next.id) ? previous.map(item => item.id === next.id ? next : item) : [next, ...previous]);
  const act = async (action: () => Promise<void>) => { setBusy(true); setError(""); setNotice(""); try { await action(); } catch (error) { setError(error instanceof Error ? error.message : String(error)); } finally { setBusy(false); } };
  const refreshSources = async () => { await beforeChange?.(); const result = await window.notesDesktop.ai!.sourceCatalogue(); if (!result.ok) throw Error(result.error); setCatalogue(result.catalogue); return result.catalogue; };
  useEffect(() => { if (!window.notesDesktop.ai?.sourceCatalogue) return; void refreshSources().catch(() => undefined); }, []);
  const chooseChat = (id: string) => { setSelected(id); setChoice(""); setError(""); followLatest(); };
  useEffect(() => { if (chat) { try { localStorage.setItem(writing?.selectionKey ?? (pageHistory ? "lancarbon-page-chat-history" : "lancarbon-active-chat"), chat.id); } catch { /* optional selection */ } } }, [chat?.id]);
  useEffect(() => { if (thread.current && follow.current) thread.current.scrollTop = thread.current.scrollHeight; }, [chat?.id, chat?.messages]);
  const create = async () => { const [provider, model] = value ? JSON.parse(value) : ["", ""]; const result = await window.notesDesktop.ai!.createChat(provider, model, writing?.noteId); if (!result.ok) throw new Error(result.error); upsert(result.chat); chooseChat(result.chat.id); return result.chat; };
  const send = async (retry = false) => {
    if (!value) { onSettings(); return; }
    await beforeChange?.();
    const [provider, model] = JSON.parse(value); let current = chat;
    if (!current) current = await create();
    if (writing) { const result = await window.notesDesktop.ai!.setSources(current.id, writing.getScope()); if (!result.ok) throw Error(result.error); upsert(result.chat); }
    followLatest();
    const result = await window.notesDesktop.ai!.send(current.id, provider, model, retry ? "" : draft, retry);
    if (!result.ok) throw new Error(result.error);
    // The event subscription owns streaming updates; avoid replacing a newer event with the initial reply.
    if (!retry) onDraft("");
  };
  const applySources = async (scope: KnowledgeScope) => { await beforeChange?.(); const current = chat ?? await create(); const result = await window.notesDesktop.ai!.setSources(current.id, scope); if (!result.ok) throw Error(result.error); upsert(result.chat); setSourceDialog(false); };
  const imported = async (files?: File[], initial?: KnowledgeScope) => {
    if (generating) throw Error("Stop the reply before importing sources.");
    await beforeChange?.(); const result = files ? await window.notesDesktop.library!.importFiles(files) : await window.notesDesktop.library!.choose();
    if (!result.ok) { if (result.canceled) return; throw Error(result.error); }
    await refreshSources(); if (result.batch.items.length) { const current = chat ?? await create(), scope = structuredClone(initial ?? current.sourceScope ?? emptyKnowledgeScope()), importedIds = new Set(result.batch.items.map(item => item.entry.documentId ?? item.entry.id)); scope.fileIds = [...new Set([...scope.fileIds, ...importedIds])]; scope.excludedFileIds = scope.excludedFileIds?.filter(id => !importedIds.has(id)); const saved = await window.notesDesktop.ai!.setSources(current.id, scope); if (!saved.ok) throw Error(saved.error); upsert(saved.chat); setSourceDialog(false); }
    if (result.batch.failures.length) throw Error(result.batch.failures.map(item => `${item.name}: ${item.error}`).join("\n"));
  };
  const openCitation = (messageId: string, label: string) => { if (chat) void act(async () => { await beforeChange?.(); const result = await window.notesDesktop.ai!.openCitation(chat.id, messageId, label); if (!result.ok) throw Error(result.error); onCitationOpen?.(result.target); }); };
  const sourceCount = hasChatSources(chat?.sourceScope) ? selectedKnowledgeSources(catalogue, chat!.sourceScope!).size : 0;
  return <div className={`ai-chat-layout${writing ? " ai-chat-compact" : ""}`} onDragOver={event => { if (event.dataTransfer.types.includes("Files")) event.preventDefault(); }} onDrop={event => { if (!event.dataTransfer.files.length) return; event.preventDefault(); if (writing || (pageHistory && !chat)) return; void act(() => imported(Array.from(event.dataTransfer.files))); }}>
    <div className="ai-chat-main">
      <header className="ai-chat-heading"><h1 title={chat?.title ?? "Start a conversation"}>{chat?.title ?? "Start a conversation"}</h1>{writing && <span className="writing-chat-page" title={writing.title}>{writing.title || "Untitled"}</span>}</header>
      <div className="ai-thread-container">
        <div className="ai-thread" aria-label="Conversation" role="region" tabIndex={0} ref={thread} onScroll={event => {
          const element = event.currentTarget;
          follow.current = element.scrollHeight - element.scrollTop - element.clientHeight < 100;
          setShowLatest(!follow.current);
        }}>
        {pageHistory && !chat?.messages.length && <div className="ai-chat-empty"><p>Open chat history to choose a saved page conversation.</p></div>}
        {!pageHistory && !chat?.messages.length && <div className="ai-chat-empty">
          {!options.length ? <><p>Add a connection and a chat model to send a message.</p><button className="quiet-button" onClick={onSettings}>Configure AI</button></>
            : writing ? <p>Ask about {writing.title || "this page"}.</p> : <p>Choose sources to ask about a Library file, Note or Book page.</p>}
        </div>}
        {chat?.messages.map(message => <Message key={message.id} message={message} onCitation={openCitation} onCopy={text => { void navigator.clipboard.writeText(text).then(() => setNotice("Copied.")).catch(() => setError("Could not copy. Select the text and copy it manually.")); }}/>) }
        </div>
        {showLatest && <button type="button" className="chat-jump-latest quiet-button" onClick={followLatest}>↓ Jump to latest</button>}
      </div>
      <form className="ai-composer" onSubmit={event => { event.preventDefault(); if ((!pageHistory || !!chat) && !generating && !busy && draft.trim() && value) void act(() => send()); }}>
        <div className="ai-composer-tools" role="group" aria-label="Chat tools">
          {writing && <span className="ai-chat-origin">Page chat</span>}
          {!pageHistory && <button type="button" className="quiet-button chat-icon-button" aria-label="New chat" title="New chat" disabled={busy} onClick={() => void act(async () => { await create(); onDraft(""); })}><ChatIcon name="new"/></button>}
          <ThemedSelect className="chat-icon-menu" icon={<ChatIcon name="history"/>} action label="Chat history" title={pageHistory ? "Manage all page chats, including deleted pages" : writing ? "Chat history for this page" : "Workshop chat history"} value={chat?.id ?? ""} options={ordered.map(item => ({ value: item.id, label: item.title + (item.messages.at(-1)?.status === "streaming" ? " · Generating…" : "") }))} emptyMessage="No conversations yet." disabled={busy} onChange={chooseChat}/>
          <ThemedSelect className="chat-icon-menu" icon={<ChatIcon name="export"/>} action label="Export chat" value="" options={[{value:"pdf",label:"Export PDF"},{value:"note",label:"Export to Note"}]} disabled={busy || generating || !chat?.messages.length} onChange={value => { setError(""); setIncludeThinking(true); setIncludeEvidence(false); setDialog(value as "pdf" | "note"); }}/>
          <button type="button" className="quiet-button chat-icon-button" aria-label="AI Settings" title="AI Settings" onClick={onSettings}><ChatIcon name="settings"/></button>
          <ThemedSelect className="chat-icon-menu" icon={<ChatIcon name="more"/>} action label="More chat actions" value="" options={[{value:"rename",label:"Rename chat"},{value:"delete",label:"Delete chat"}]} disabled={busy || generating || !chat} onChange={value => { setError(""); setTitle(chat?.title ?? ""); setDialog(value as "rename" | "delete"); }}/>
        </div>
        {error && <p className="ai-error" role="alert">{error}</p>}{notice && <p role="status" className="ai-notice">{notice}</p>}
        {chat?.messages.length && value && value !== savedChoice ? <p className="ai-context-notice">The next message and this conversation's history will be sent to the selected service.</p> : null}
        {(!pageHistory || chat) && <div className="ai-composer-card">
          {writing ? <div className="writing-chat-controls" title="The latest saved text in this scope is used when you send."><ThemedSelect label="Page chat scope" value={writing.range} disabled={busy || generating} options={writing.inBook ? [{value:"page",label:"Current page"},{value:"section",label:"Current section"},{value:"book",label:"Whole Book"}] : [{value:"page",label:"Current Note"}]} onChange={value => writing.onRange(value as WritingScope)}/></div> : <div className="chat-source-bar" role="group" aria-label="Chat sources"><button type="button" className="quiet-button" disabled={busy || generating} title="Choose Library files, Notes or Book pages" onClick={() => void act(async () => { await refreshSources(); setSourceDialog(true); })}>{hasChatSources(chat?.sourceScope) ? `Sources · ${sourceCount}` : "Choose sources"}</button>{hasChatSources(chat?.sourceScope) && <button type="button" className="text-button" disabled={busy || generating} onClick={() => void act(() => applySources(emptyKnowledgeScope()))}>Clear sources</button>}</div>}
          <textarea disabled={busy} aria-label="Chat message" placeholder={writing ? writing.inBook ? "Ask about this Book…" : "Ask about this Note…" : "Write a message…"} value={draft} maxLength={writing || hasChatSources(chat?.sourceScope) ? 1500 : 100000} onChange={event => onDraft(event.target.value)} onKeyDown={event => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }}/>
          <div className="ai-composer-actions">
            <ThemedSelect className="ai-composer-model" label="Chat model" value={value} placeholder="Choose a model" options={options} disabled={busy || generating} onChange={setChoice}/>
            <div className="ai-actions">
              {latest?.role === "assistant" && <ReplyActivity key={latest.id} status={latest.status}/>}
              {latest?.role === "assistant" && ["stopped", "error"].includes(latest.status) && <button className="quiet-button chat-icon-button" title="Retry reply" aria-label="Retry reply" type="button" disabled={busy || !value} onClick={() => void act(() => send(true))}><ChatIcon name="retry"/></button>}
              {generating ? <button className="primary-button chat-icon-button" title="Stop generating" aria-label="Stop generating" type="button" disabled={busy} onClick={() => void act(async () => { const result = await window.notesDesktop.ai!.stop(chat!.id); if (!result.ok) throw new Error(result.error); })}><ChatIcon name="stop"/></button> : <button className="primary-button chat-icon-button" title="Send" aria-label="Send" type="submit" disabled={busy || !draft.trim() || !value}><ChatIcon name="send"/></button>}
            </div>
          </div>
        </div>}
        {(!pageHistory || chat) && <p className="ai-composer-shortcut">Enter to send · Shift+Enter for a new line</p>}
      </form>
    </div>
    {sourceDialog && <ChatSources catalogue={catalogue} initial={chat?.sourceScope} onSave={applySources} onClose={() => setSourceDialog(false)} onImport={scope => imported(undefined, scope)}/>}
    {dialog === "delete" && chat && <ConfirmationDialog key={chat.id} title="Delete conversation?" action="Delete conversation" onAnswer={async approved => {
      if (approved) {
        const result = await window.notesDesktop.ai!.deleteChat(chat.id);
        if (!result.ok) throw new Error(result.error);
        onChats(previous => previous.filter(item => item.id !== chat.id));
        setSelected("");
      }
      setDialog(null);
    }}>
      <p>This deletes <strong>“{chat.title}”</strong> and its messages from this computer.</p>
      <p className="confirmation-warning">This cannot be undone.</p>
    </ConfirmationDialog>}
    {dialog && dialog !== "delete" && chat && <div className="modal-backdrop"><form onKeyDown={event => { if (event.key === "Escape" && !busy) setDialog(null); }} className="settings-modal compact-modal" role="dialog" aria-modal="true" aria-label={dialog === "rename" ? "Rename conversation" : dialog === "pdf" ? "Export chat as PDF" : "Export chat as Note"} onSubmit={event => { event.preventDefault(); void act(async () => {
      if (dialog === "rename") { const result = await window.notesDesktop.ai!.renameChat(chat.id, title); if (!result.ok) throw new Error(result.error); upsert(result.chat); }
      else if (dialog === "pdf") { const result = await window.notesDesktop.ai!.exportPdf(chat.id, { includeThinking, includeEvidence }); if (!result.ok) { if (result.canceled) return; throw Error(result.error); } setNotice(`PDF saved: ${result.destination}${result.warnings.length ? ` · ${result.warnings.join(" ")}` : ""}`); }
      else if (dialog === "note") { await beforeChange?.(); const result = await window.notesDesktop.ai!.exportNote(chat.id, { includeThinking, includeEvidence }); if (!result.ok) throw Error(result.error); onNoteExported?.(result.workspace, result.noteId); }
      setDialog(null);
    }); }}><h2>{dialog === "rename" ? "Rename chat" : dialog === "pdf" ? "Export chat as PDF" : "Export chat as Note"}</h2>{dialog === "rename" ? <label>Chat name<input aria-label="Chat name" autoFocus value={title} maxLength={120} onChange={event => setTitle(event.target.value)}/></label> : <div className="chat-pdf-options"><p>Export the whole conversation with model names and source locations.</p><label><input type="checkbox" checked={includeThinking} onChange={event => setIncludeThinking(event.target.checked)}/>Include Thinking</label><label><input type="checkbox" checked={includeEvidence} onChange={event => setIncludeEvidence(event.target.checked)}/>Include cited evidence excerpts</label><p className="modal-help">Only saved content is exported. This does not call a model.</p></div>}{error && <p className="ai-error" role="alert">{error}</p>}<footer><button className="quiet-button" type="button" disabled={busy} onClick={() => setDialog(null)}>Cancel</button><button className="primary-button" disabled={busy || (dialog === "rename" && !title.trim()) || ((dialog === "pdf" || dialog === "note") && generating)} type="submit">{dialog === "rename" ? "Save name" : dialog === "pdf" ? busy ? "Exporting…" : "Export PDF" : busy ? "Exporting…" : "Export to Note"}</button></footer></form></div>}
  </div>;
}
