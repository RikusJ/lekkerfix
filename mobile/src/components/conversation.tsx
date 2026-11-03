// Calling, WhatsApp and the messages between a customer and a business,
// like the website's src/components/conversation.tsx.
import { useState } from "react";
import { Linking, View } from "react-native";
import { MessageCircle, Phone, Send } from "lucide-react-native";
import { formatDateTime } from "@shared/jobs";
import { formatPhone, telHref, whatsappHref } from "@shared/phone";
import type { Message, Party } from "@shared/types";
import { Button, Card, Heading, Notice, Text, TextField, showMessage } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { colors, radii } from "@/lib/theme";

export async function openLink(url: string, fallback: string) {
  try {
    await Linking.openURL(url);
  } catch {
    showMessage("We couldn't open that", fallback);
  }
}

// Call and WhatsApp buttons for the other side's number.
export function ContactButtons({ phone, name, whatsappText }: { phone: string; name: string; whatsappText?: string }) {
  if (!phone) return null;
  const whatsapp = whatsappHref(phone, whatsappText);
  return (
    <View style={{ gap: 8 }}>
      <Button
        size="lg"
        icon={Phone}
        fullWidth
        onPress={() => void openLink(telHref(phone), formatPhone(phone))}
        accessibilityLabel={`Call ${name} on ${formatPhone(phone)}`}
        testID="call"
      >
        {`Call ${formatPhone(phone)}`}
      </Button>
      {whatsapp ? (
        <Button variant="secondary" icon={MessageCircle} fullWidth onPress={() => void openLink(whatsapp, formatPhone(phone))} testID="whatsapp">
          {`WhatsApp ${name}`}
        </Button>
      ) : null}
    </View>
  );
}

// The messages, oldest first, with a box to write a new one. `me` is the
// side reading it. onSend throws when the message wasn't sent.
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
  onSend: (body: string) => Promise<void>;
  closed?: boolean;
  intro?: string;
}) {
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function send() {
    const text = body.trim();
    if (!text) return setError("Write your message first.");
    setError(null);
    setSending(true);
    try {
      await onSend(text);
      setBody("");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSending(false);
    }
  }

  return (
    <Card style={{ gap: 14 }} testID="conversation">
      <View style={{ gap: 4 }}>
        <Heading size="lg">{`Messages with ${otherName}`}</Heading>
        {intro ? <Text color="inkSoft">{intro}</Text> : null}
      </View>
      {messages.length ? (
        <View style={{ gap: 12 }} accessibilityLiveRegion="polite">
          {messages.map((m) => {
            const mine = m.from === me;
            return (
              <View key={m.id} style={{ alignItems: mine ? "flex-end" : "flex-start", gap: 4 }}>
                <View
                  style={{
                    maxWidth: "88%",
                    borderRadius: radii.card,
                    borderBottomRightRadius: mine ? 6 : radii.card,
                    borderBottomLeftRadius: mine ? radii.card : 6,
                    paddingHorizontal: 14,
                    paddingVertical: 10,
                    backgroundColor: mine ? colors.brand600 : colors.sand,
                  }}
                >
                  <Text style={{ color: mine ? colors.white : colors.ink }} selectable>
                    {m.body}
                  </Text>
                </View>
                <Text size="sm" color="inkSoft">
                  {mine ? "You" : otherName} · {formatDateTime(m.createdAt)}
                </Text>
              </View>
            );
          })}
        </View>
      ) : (
        <Text color="inkSoft">No messages yet.</Text>
      )}
      {closed ? (
        <Text color="inkSoft">This request is closed, so new messages can&apos;t be sent.</Text>
      ) : (
        <View style={{ gap: 10 }}>
          <TextField
            label={`Your message to ${otherName}`}
            value={body}
            onChangeText={setBody}
            placeholder={`Write to ${otherName}…`}
            maxLength={2000}
            multiline
            testID="message-box"
          />
          {error ? <Notice tone="error">{error}</Notice> : null}
          <Button icon={Send} onPress={() => void send()} loading={sending} loadingText="Sending…" testID="message-send">
            Send message
          </Button>
        </View>
      )}
    </Card>
  );
}
