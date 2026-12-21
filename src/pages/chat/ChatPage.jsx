import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { createSelector } from "@reduxjs/toolkit";
import { getLocale, useTranslation } from "../../i18n.js";
import { Alert } from "../../components/Alert";
import { AppLayout } from "../../components/AppLayout";
import { ErrorCard } from "../../components/ErrorCard";
import { ChatScanPanel } from "./ChatScanPanel.jsx";
import { ScanResultCard } from "./ScanResultCard.jsx";
import { DocumentForm } from "../../components/form/DocumentForm.jsx";
import { FormDialog } from "../../components/form/FormDialog.jsx";
import { TablerIcon } from "../../components/TablerIcon";
import { LANGUAGE_NAMES } from "../../data/appPreferences.js";
import { DOCUMENT_CATEGORY_LABELS } from "../../services/documents/categories.js";
import { useChatScan } from "../../hooks/useChatScan";
import { useServiceDown } from "../../hooks/useServiceDown";
import { useSpeechInput } from "../../hooks/useSpeechInput";
import { switchTitle } from "../../services/smarthome/rooms";
import { selectIsAdmin } from "../../store/authSlice.js";
import {
  addUserMessage,
  clearChat,
  requestChatReply,
  resolveChatActions,
} from "../../store/chatSlice";

const selectHouseholdMembers = createSelector(
  [(state) => state.members.byId],
  (membersById) => Object.values(membersById),
);

// The user's side shows their profile picture, or their initial when they have none.
function ChatAvatar({ isUser }) {
  const { t } = useTranslation();
  const user = useSelector((state) => state.auth.user);
  const picture = isUser ? user?.profilePicture : null;
  const name = user?.displayName || user?.email?.split("@")[0] || "";
  const initial = name.charAt(0).toUpperCase();

  let content = (
    <TablerIcon icon={isUser ? "user-circle" : "sparkles"} className="size-5" />
  );
  if (picture) {
    content = (
      <img className="size-full object-cover" src={picture} alt={t("Profile")} />
    );
  } else if (isUser && initial) {
    content = <span className="text-sm font-semibold">{initial}</span>;
  }

  return (
    <div className="chat-avatar avatar avatar-placeholder">
      <div
        className={`size-9 overflow-hidden rounded-full ${
          isUser
            ? "bg-primary text-primary-content"
            : "bg-primary/10 text-primary"
        }`}
      >
        {content}
      </div>
    </div>
  );
}

function MessageBubble({ message }) {
  const { t } = useTranslation();
  const isUser = message.role === "user";
  const time = message.createdAt
    ? new Date(message.createdAt).toLocaleTimeString(getLocale(), {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";
  return (
    <div className={`chat ${isUser ? "chat-sender" : "chat-receiver"}`}>
      <ChatAvatar isUser={isUser} />
      <div className="chat-header text-xs text-base-content/60">
        {isUser ? t("chat.you") : t("chat.assistant")}
        {time && <time className="ml-2 opacity-70">{time}</time>}
      </div>
      <div
        className={`chat-bubble whitespace-pre-wrap break-words ${
          isUser ? "" : "border border-base-content/10 shadow-sm"
        }`}
      >
        {message.content}
      </div>
    </div>
  );
}

// Assistant bubble shown while a reply is on its way.
function TypingBubble() {
  const { t } = useTranslation();
  return (
    <div
      className="chat chat-receiver"
      role="status"
      aria-label={t("chat.typing")}
    >
      <ChatAvatar isUser={false} />
      <div className="chat-bubble border border-base-content/10 shadow-sm">
        <span className="loading loading-dots loading-sm" />
      </div>
    </div>
  );
}

function describeAction(toolUse, { switches, members, tasks, documents, t }) {
  const input = toolUse.input ?? {};
  if (toolUse.name === "set_switches") {
    return (input.changes ?? []).map(({ id, on }) => {
      const target = switches.find((item) => item.id === id);
      const name = target ? switchTitle(target, t) : id;
      return t(on ? "chat.action.switchOn" : "chat.action.switchOff", { name });
    });
  }
  if (toolUse.name === "create_task") {
    const parts = [t("chat.action.createTask", { title: input.title })];
    if (input.dueDate) {
      parts.push(t("chat.action.due", { date: input.dueDate }));
    }
    const assignee = members[input.assigneeId]?.displayName;
    if (assignee) parts.push(t("chat.action.assignee", { name: assignee }));
    return [parts.join(" · ")];
  }
  if (toolUse.name === "update_task") {
    const title = tasks.find((task) => task.id === input.id)?.title ?? input.id;
    const parts = [t("chat.action.updateTask", { title })];
    if (input.title !== undefined) parts.push(t("chat.action.newTitle", { title: input.title }));
    if (input.description !== undefined) parts.push(t("chat.action.newDescription"));
    if (input.category !== undefined) parts.push(t("chat.action.newCategory", { category: input.category }));
    if (input.dueDate !== undefined) {
      parts.push(input.dueDate ? t("chat.action.due", { date: input.dueDate }) : t("chat.action.noDue"));
    }
    if (input.estimatedCost !== undefined) {
      parts.push(
        input.estimatedCost === null
          ? t("chat.action.noCost")
          : t("chat.action.cost", { amount: input.estimatedCost.toLocaleString(getLocale()) }),
      );
    }
    if (input.assigneeId !== undefined) {
      const assignee = members[input.assigneeId]?.displayName;
      parts.push(
        input.assigneeId === null
          ? t("chat.action.unassigned")
          : t("chat.action.assignee", { name: assignee ?? input.assigneeId }),
      );
    }
    if (input.status !== undefined) {
      parts.push(t(input.status === "completed" ? "chat.action.markDone" : "chat.action.reopen"));
    }
    return [parts.join(" · ")];
  }
  if (toolUse.name === "delete_task") {
    const title = tasks.find((task) => task.id === input.id)?.title ?? input.id;
    return [t("chat.action.deleteTask", { title })];
  }
  if (toolUse.name === "create_document") {
    const parts = [t("chat.action.createDocument", { title: input.title })];
    const category = DOCUMENT_CATEGORY_LABELS[input.category];
    if (category) parts.push(t(category));
    if (input.amount != null) {
      parts.push(t("chat.action.cost", { amount: Number(input.amount).toLocaleString(getLocale()) }));
    }
    if (input.dueDate) parts.push(t("chat.action.due", { date: input.dueDate }));
    return [parts.join(" · ")];
  }
  if (toolUse.name === "delete_document") {
    const title = documents.find((item) => item.id === input.id)?.title ?? input.id;
    return [t("chat.action.deleteDocument", { title })];
  }
  if (toolUse.name === "set_language") {
    const language = LANGUAGE_NAMES[input.language] ?? input.language;
    return [t("chat.action.setLanguage", { language })];
  }
  if (toolUse.name === "set_theme") {
    return [t("chat.action.setTheme", { theme: input.theme })];
  }
  return [toolUse.name];
}

// Lists what the assistant wants to change and waits for the user's yes or no.
function ActionCard({ actions, busy, onResolve }) {
  const { t } = useTranslation();
  const switches = useSelector((state) => state.aqara.switches);
  const members = useSelector((state) => state.members.byId);
  const tasks = useSelector((state) => state.tasks.items);
  const documents = useSelector((state) => state.documents.items);
  const lines = actions.flatMap((toolUse) =>
    describeAction(toolUse, { switches, members, tasks, documents, t }),
  );
  return (
    <section className="card bg-base-100 shadow-sm">
      <div className="card-body gap-3 p-4">
        <h2 className="card-title text-base">{t("chat.action.title")}</h2>
        <ul className="list-inside list-disc text-sm">
          {lines.map((line, index) => (
            <li key={`${index}-${line}`}>{line}</li>
          ))}
        </ul>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            className="btn btn-soft btn-sm"
            disabled={busy}
            onClick={() => onResolve(false)}
          >
            {t("chat.action.decline")}
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={busy}
            onClick={() => onResolve(true)}
          >
            {busy && <span className="loading loading-spinner loading-xs" />}
            {t("chat.action.confirm")}
          </button>
        </div>
      </div>
    </section>
  );
}

// Bars move while the browser hears speech and sit still while it is quiet.
function SpeakingBars({ active }) {
  return (
    <span className="flex h-5 items-center gap-0.5" aria-hidden="true">
      {["h-2", "h-4", "h-5", "h-3", "h-2"].map((height, index) => (
        <span
          key={index}
          className={`w-1 rounded-full bg-error ${height} ${
            active ? "animate-pulse" : "opacity-30"
          }`}
          style={{ animationDelay: `${index * 120}ms` }}
        />
      ))}
    </span>
  );
}

// Mounted only while listening, so it starts again at 0:00 every time.
function ListeningTimer() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const startedAt = Date.now();
    const id = setInterval(
      () => setSeconds(Math.floor((Date.now() - startedAt) / 1000)),
      1000,
    );
    return () => clearInterval(id);
  }, []);
  const mm = Math.floor(seconds / 60);
  const ss = String(seconds % 60).padStart(2, "0");
  return <span className="tabular-nums text-base-content/60">{`${mm}:${ss}`}</span>;
}

// Shows what the app has recognised so far. Confirmed words are solid, words the
// browser may still change are muted. Nothing reaches the input until the user taps Done.
function DictationPanel({ speech, onDiscard, onDone }) {
  const { t } = useTranslation();
  const endRef = useRef(null);
  const hasText = speech.finalText || speech.interimText;

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [speech.finalText, speech.interimText]);

  return (
    <section className="card bg-base-100 shadow-sm">
      <div className="card-body gap-2 p-3">
        <div className="flex items-center justify-between gap-2">
          <div
            className="flex items-center gap-2 text-sm font-medium"
            role="status"
          >
            <SpeakingBars active={speech.speaking} />
            <span>{t("chat.voice.listening")}</span>
            <ListeningTimer />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              className="btn btn-soft btn-circle btn-sm"
              aria-label={t("chat.voice.cancel")}
              title={t("chat.voice.cancel")}
              onClick={onDiscard}
            >
              <TablerIcon icon="x" className="size-5" />
            </button>
            <button
              type="button"
              className="btn btn-primary btn-circle btn-sm"
              aria-label={t("chat.voice.done")}
              title={t("chat.voice.done")}
              onClick={onDone}
            >
              <TablerIcon icon="check" className="size-5" />
            </button>
          </div>
        </div>
        <div className="max-h-32 min-h-10 overflow-y-auto whitespace-pre-wrap break-words text-sm">
          {hasText ? (
            <>
              <span>{speech.finalText}</span>{" "}
              <span className="italic text-base-content/50">
                {speech.interimText}
              </span>
            </>
          ) : (
            <span className="text-base-content/50">{t("chat.voice.prompt")}</span>
          )}
          <div ref={endRef} />
        </div>
      </div>
    </section>
  );
}

export function ChatPage() {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const { messages, pendingActions, resolving, status, error } = useSelector(
    (state) => state.chat,
  );
  const [draft, setDraft] = useState("");
  const speech = useSpeechInput(getLocale());
  const scan = useChatScan();
  const canAddDocuments = useSelector(selectIsAdmin);
  const members = useSelector(selectHouseholdMembers);
  const [chatDown, checkChat] = useServiceDown("/api/ChatBot");
  const [scanDown, checkScan] = useServiceDown("/api/ScanDocument");
  const endRef = useRef(null);
  const sending = status === "sending";
  const awaitingConfirmation = pendingActions.length > 0;
  // Nothing can be typed or started while chat is down or something else is in progress.
  const locked =
    chatDown || sending || awaitingConfirmation || speech.listening || scan.active;
  const visibleMessages = messages.filter(
    (message) => !message.hidden && message.content,
  );

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length, status, awaitingConfirmation, scan.step]);

  function handleSubmit(event) {
    event.preventDefault();
    const content = draft.trim();
    if (!content || locked) {
      return;
    }
    dispatch(addUserMessage(content));
    dispatch(requestChatReply());
    setDraft("");
  }

  // When the user taps Done, the dictated words go after what is already typed.
  // The user still presses Send.
  function startDictation() {
    speech.start((heard) =>
      setDraft((typed) => (typed.trim() ? `${typed.trim()} ${heard}` : heard)),
    );
  }

  const header = (
    <div className="flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <Link
          to="/"
          className="btn btn-circle btn-soft btn-sm"
          aria-label={t("chat.back")}
        >
          <TablerIcon icon="arrow-left" className="size-5" />
        </Link>
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold text-base-content">
            {t("chat.title")}
          </h1>
          <p className="truncate text-sm text-base-content/60">
            {t("chat.subtitle")}
          </p>
        </div>
      </div>
      {messages.length > 0 && (
        <button
          type="button"
          className="btn btn-circle btn-soft btn-sm"
          aria-label={t("chat.clear")}
          disabled={sending}
          onClick={() => {
            scan.reset();
            dispatch(clearChat());
          }}
        >
          <TablerIcon icon="trash" className="size-5" />
        </button>
      )}
    </div>
  );

  return (
    <AppLayout header={header} contentClassName="flex flex-col pb-0!">
      <div className="flex flex-1 flex-col gap-2 pb-2">
        {chatDown && (
          <ErrorCard
            title={t("chat.serviceDownTitle")}
            message={t("chat.serviceDown")}
            onRetry={checkChat}
          />
        )}
        {scanDown && canAddDocuments && (
          <ErrorCard
            title={t("scan.serviceDownTitle")}
            message={t("scan.serviceDown")}
            onRetry={checkScan}
          />
        )}

        {visibleMessages.length === 0 && !sending && !error && (
          <section className="card bg-base-100 shadow-sm">
            <div className="card-body items-center gap-3 p-6 text-center">
              <span className="flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <TablerIcon icon="sparkles" className="size-6" />
              </span>
              <h2 className="card-title text-base">{t("chat.emptyTitle")}</h2>
              <p className="text-sm text-base-content/60">
                {t("chat.emptyDescription")}
              </p>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={chatDown}
                onClick={() => document.getElementById("chat-input")?.focus()}
              >
                {t("chat.emptyAction")}
              </button>
            </div>
          </section>
        )}

        {visibleMessages.map((message) => (
          <MessageBubble key={message.id} message={message} />
        ))}

        {awaitingConfirmation && !sending && (
          <ActionCard
            actions={pendingActions}
            busy={resolving}
            onResolve={(approved) => dispatch(resolveChatActions(approved))}
          />
        )}

        {(scan.step === "confirm" || scan.step === "editing") && (
          <ScanResultCard scan={scan} />
        )}

        {(sending || scan.step === "scanning") && <TypingBubble />}

        {status === "error" && !scan.active && (
          <Alert
            type="error"
            showIcon
            message={t("chat.error", { error })}
            action={
              <button
                type="button"
                className="btn btn-sm btn-error"
                onClick={() => dispatch(requestChatReply())}
              >
                {t("chat.retry")}
              </button>
            }
          />
        )}
        <div ref={endRef} />
      </div>

      <div className="sticky bottom-0 flex flex-col gap-2 bg-base-200 pb-1 pt-2">
      {speech.error && (
        <p role="alert" className="text-error text-xs">
          {t(`chat.voice.${speech.error}`)}
        </p>
      )}
      {(scan.step === "picking" || scan.step === "preview") && (
        <ChatScanPanel scan={scan} />
      )}
      {speech.listening && (
        <DictationPanel
          speech={speech}
          onDiscard={speech.cancel}
          onDone={speech.stop}
        />
      )}
      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <input
          id="chat-input"
          type="text"
          className="input flex-1"
          value={draft}
          placeholder={t("chat.placeholder")}
          aria-label={t("chat.placeholder")}
          disabled={locked}
          onChange={(event) => setDraft(event.target.value)}
        />
        {canAddDocuments && (
          <button
            type="button"
            className="btn btn-soft btn-circle"
            aria-label={t("scan.chat.title")}
            title={t("scan.chat.title")}
            disabled={locked}
            onClick={scan.open}
          >
            <TablerIcon icon="camera" className="size-5" />
          </button>
        )}
        <button
          type="button"
          className="btn btn-soft btn-circle"
          aria-label={t("chat.voice.start")}
          title={t(speech.supported ? "chat.voice.start" : "chat.voice.unsupported")}
          disabled={!speech.supported || locked}
          onClick={startDictation}
        >
          <TablerIcon icon="microphone" className="size-5" />
        </button>
        <button
          type="submit"
          className="btn btn-primary btn-circle"
          aria-label={t("chat.send")}
          disabled={locked || !draft.trim()}
        >
          <TablerIcon icon="send" className="size-5" />
        </button>
      </form>
      </div>

      {scan.step === "editing" && (
        <FormDialog
          title={t("Add household document")}
          className="document-form-dialog"
          onClose={scan.back}
        >
          <DocumentForm
            members={members}
            initialValues={scan.values}
            initialPhotos={scan.photos}
            onSubmit={scan.save}
            onCancel={scan.back}
          />
        </FormDialog>
      )}
    </AppLayout>
  );
}
