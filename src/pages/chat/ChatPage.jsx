import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { useTranslation } from "../../i18n.js";
import AppLayout from "../../components/AppLayout";
import SkeletonScreen from "../../components/SkeletonScreen";
import TablerIcon from "../../components/TablerIcon";
import {
  addUserMessage,
  clearChat,
  requestChatReply,
} from "../../store/chatSlice";

function MessageBubble({ message }) {
  const isUser = message.role === "user";
  return (
    <div className={`chat ${isUser ? "chat-end" : "chat-start"}`}>
      <div
        className={`chat-bubble whitespace-pre-wrap break-words ${
          isUser ? "chat-bubble-primary" : ""
        }`}
      >
        {message.content}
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

        {sending && <SkeletonScreen />}

        {status === "error" && (
          <div className="alert alert-soft alert-error text-sm" role="alert">
            <TablerIcon icon="alert-circle" className="size-5" />
            <span className="flex-1">
              {t("chat.error", { error })}
            </span>
            <button
              type="button"
              className="btn btn-sm btn-error"
              onClick={() => dispatch(requestChatReply())}
            >
              {t("chat.retry")}
            </button>
          </div>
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
