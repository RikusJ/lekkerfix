"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { MessageCircle, Phone, Send } from "lucide-react";
import { formatDateTime } from "@/lib/jobs";
import { formatPhone, telHref, whatsappHref } from "@/lib/phone";
import type { Message, Party } from "@/lib/types";
import { Button, ButtonLink, Notice, cardClass } from "./ui";

// Call and WhatsApp buttons for the other side's number.
export function ContactButtons({ phone, name, whatsappText }: { phone: string; name: string; whatsappText?: string }) {
  if (!phone) return null;
  const whatsapp = whatsappHref(phone, whatsappText);
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
      <ButtonLink href={telHref(phone)} size="lg" iconStart={<Phone />} className="price" data-testid="call-link">
        Call {formatPhone(phone)}
      </ButtonLink>
      {whatsapp && (
        <ButtonLink href={whatsapp} target="_blank" rel="noreferrer" size="lg" variant="secondary" iconStart={<WhatsAppIcon />}>
          WhatsApp {name}
        </ButtonLink>
      )}
    </div>
  );
}

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.4.8 3.2.7.5-.1 1.5-.6 1.8-1.2.2-.6.2-1.1.1-1.2l-.4-.2Z" />
    </svg>
  );
}

// The messages between a customer and a business, oldest first, with a box
// to write a new one. `me` is the side reading it.
export function Conversation({
  messages,
  me,
  otherName,
  onSend,
  closed = false,
  intro,
}: {
  messages: Message[];
  me: Party;
  otherName: string;
  onSend: (body: string) => Promise<{ error?: string }>;
  closed?: boolean;
  intro?: string;
}) {
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const listRef = useRef<HTMLOListElement>(null);
  const count = messages.length;

  // The latest message stays in view.
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [count]);

  function send(event: React.FormEvent) {
    event.preventDefault();
    const text = body.trim();
    if (!text) return setError("Write your message first.");
    setError(null);
    start(async () => {
      const result = await onSend(text);
      if (result.error) setError(result.error);
      else setBody("");
    });
  }

  return (
    <section aria-labelledby="messages-title" className={cardClass({ padding: "md", className: "space-y-4" })} data-testid="conversation">
      <div>
        <h2 id="messages-title" className="heading-3 flex items-center gap-2">
          <MessageCircle className="size-6 text-brand-700" aria-hidden />
          Messages with {otherName}
        </h2>
        {intro && <p className="mt-1 text-body-sm text-ink-soft">{intro}</p>}
      </div>
      {count > 0 ? (
        <ol ref={listRef} className="flex max-h-[28rem] flex-col gap-3 overflow-y-auto pr-1" aria-live="polite">
          {messages.map((m) => {
            const mine = m.from === me;
            return (
              <li key={m.id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
                <p
                  className={`max-w-[85%] whitespace-pre-line break-words rounded-card px-4 py-2.5 ${
                    mine ? "rounded-br-[2px] bg-brand-600 text-white" : "rounded-bl-[2px] bg-sand text-ink"
                  }`}
                >
                  {m.body}
                </p>
                <span className="mt-1 text-badge text-ink-soft">
                  {mine ? "You" : otherName} · {formatDateTime(m.createdAt)}
                </span>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="text-ink-soft">No messages yet.</p>
      )}
      {closed ? (
        <p className="text-body-sm text-ink-soft">This request is closed, so new messages can&apos;t be sent.</p>
      ) : (
        <form onSubmit={send} noValidate className="space-y-3">
          <label className="block">
            <span className="sr-only">Your message to {otherName}</span>
            <textarea
              rows={2}
              maxLength={2000}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={`Write to ${otherName}…`}
              className="input"
              data-testid="message-box"
            />
          </label>
          {error && (
            <Notice tone="alarm" role="alert">
              {error}
            </Notice>
          )}
          <Button type="submit" loading={pending} loadingText="Sending…" icon={<Send />} data-testid="message-send">
            Send message
          </Button>
        </form>
      )}
    </section>
  );
}
