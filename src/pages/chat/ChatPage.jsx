import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { getLocale, useTranslation } from "../../i18n.js";
import { Alert } from "../../components/Alert";
import AppLayout from "../../components/AppLayout";
import TablerIcon from "../../components/TablerIcon";
import {
  addUserMessage,
  clearChat,
  requestChatReply,
} from "../../store/chatSlice";

function ChatAvatar({ isUser }) {
  return (
    <div className="chat-avatar avatar avatar-placeholder">
      <div
        className={`size-9 rounded-full ${
          isUser
            ? "bg-primary text-primary-content"
            : "bg-primary/10 text-primary"
        }`}
      >
        <TablerIcon
          icon={isUser ? "user-circle" : "sparkles"}
          className="size-5"
        />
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

export function ChatPage() {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const { messages, status, error } = useSelector((state) => state.chat);
  const [draft, setDraft] = useState("");
  const endRef = useRef(null);
  const sending = status === "sending";

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length, status]);

  function handleSubmit(event) {
    event.preventDefault();
    const content = draft.trim();
    if (!content || sending) return;
    dispatch(addUserMessage(content));
    dispatch(requestChatReply());
    setDraft("");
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
          <h1 className="truncate text-lg font-bold text-base-content">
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
          onClick={() => dispatch(clearChat())}
        >
          <TablerIcon icon="trash" className="size-5" />
        </button>
      )}
    </div>
  );

  return (
    <AppLayout header={header} contentClassName="flex flex-col">
      <div className="flex flex-1 flex-col gap-2 pb-2">
        {messages.length === 0 && !sending && !error && (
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
                onClick={() => document.getElementById("chat-input")?.focus()}
              >
                {t("chat.emptyAction")}
              </button>
            </div>
          </section>
        )}

        {messages.map((message) => (
          <MessageBubble key={message.id} message={message} />
        ))}

        {sending && <TypingBubble />}

        {status === "error" && (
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

      <form
        onSubmit={handleSubmit}
        className="sticky bottom-0 flex items-center gap-2 bg-base-100 pb-1 pt-2"
      >
        <input
          id="chat-input"
          type="text"
          className="input flex-1"
          value={draft}
          placeholder={t("chat.placeholder")}
          aria-label={t("chat.placeholder")}
          disabled={sending}
          onChange={(event) => setDraft(event.target.value)}
        />
        <button
          type="submit"
          className="btn btn-primary btn-circle"
          aria-label={t("chat.send")}
          disabled={sending || !draft.trim()}
        >
          <TablerIcon icon="send" className="size-5" />
        </button>
      </form>
    </AppLayout>
  );
}
