import type { ReactNode } from "react";

interface Props {
  role: "user" | "assistant";
  content: string;
  onSpeak?: (text: string) => void;
  onCopy?: (text: string) => void;
}

/** Convierte **negrita** y `código` en nodos, sin dependencias externas. */
function inline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`|https?:\/\/[^\s)]+)/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let i = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    const token = match[0];
    const key = `${keyPrefix}-${i++}`;

    if (token.startsWith("**")) {
      nodes.push(
        <strong key={key} className="font-semibold">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("`")) {
      nodes.push(
        <code key={key} className="rounded bg-black/5 px-1 py-0.5 text-[0.92em]">
          {token.slice(1, -1)}
        </code>
      );
    } else {
      nodes.push(
        <a
          key={key}
          href={token}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2"
        >
          {token}
        </a>
      );
    }
    last = match.index + token.length;
  }

  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

/** Render ligero de markdown: párrafos, listas y saltos de línea. */
function renderRich(content: string) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  let paragraph: string[] = [];

  const flushList = (key: string) => {
    if (!list.length) return;
    blocks.push(
      <ul key={key} className="my-1 list-disc space-y-0.5 pl-4">
        {list.map((item, idx) => (
          <li key={`${key}-${idx}`}>{inline(item, `${key}-${idx}`)}</li>
        ))}
      </ul>
    );
    list = [];
  };

  const flushParagraph = (key: string) => {
    if (!paragraph.length) return;
    blocks.push(
      <p key={key} className={blocks.length ? "mt-1.5" : undefined}>
        {paragraph.map((line, idx) => (
          <span key={`${key}-${idx}`}>
            {idx > 0 && <br />}
            {inline(line, `${key}-${idx}`)}
          </span>
        ))}
      </p>
    );
    paragraph = [];
  };

  lines.forEach((raw, index) => {
    const line = raw.trimEnd();
    const bullet = line.match(/^\s*[-•*]\s+(.*)$/);

    if (bullet) {
      flushParagraph(`p-${index}`);
      list.push(bullet[1]);
      return;
    }

    if (!line.trim()) {
      flushList(`l-${index}`);
      flushParagraph(`p-${index}`);
      return;
    }

    flushList(`l-${index}`);
    paragraph.push(line);
  });

  flushList("l-end");
  flushParagraph("p-end");
  return blocks;
}

export default function ChatMessage({ role, content, onSpeak, onCopy }: Props) {
  const isUser = role === "user";
  const plainText = content
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/`(.*?)`/g, "$1")
    .replace(/\n/g, " ");

  function handleShare(platform: "whatsapp" | "twitter" | "facebook") {
    const urls: Record<string, string> = {
      whatsapp: `https://wa.me/?text=${encodeURIComponent(plainText)}`,
      twitter: `https://twitter.com/intent/tweet?text=${encodeURIComponent(plainText)}`,
      facebook: `https://www.facebook.com/sharer/sharer.php?quote=${encodeURIComponent(plainText)}&u=${encodeURIComponent("https://piratasdenabia.com")}`,
    };
    window.open(urls[platform], "_blank", "noopener,noreferrer,width=600,height=500");
  }

  return (
    <div className={`flex gap-3 ${isUser ? "flex-row-reverse" : ""}`}>
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
          isUser ? "bg-ocean-100 text-ocean-700" : "bg-gold-500 text-navy-900"
        }`}
        aria-hidden="true"
      >
        {isUser ? "Tú" : "N"}
      </div>
      <div className="max-w-[85%]">
        <div
          className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
            isUser
              ? "bg-ocean-500 text-white"
              : "bg-white text-navy-800 shadow-sm border border-white/20"
          }`}
        >
          {isUser ? content : renderRich(content)}
        </div>
        {!isUser && onSpeak && onCopy && (
          <div className="mt-1 flex items-center gap-1.5 px-1">
            <button
              onClick={() => onSpeak(plainText)}
              className="text-xs text-navy-400 transition-colors hover:text-ocean-500"
              title="Escuchar"
              aria-label="Escuchar respuesta"
            >
              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
              </svg>
            </button>
            <button
              onClick={() => onCopy(plainText)}
              className="text-xs text-navy-400 transition-colors hover:text-ocean-500"
              title="Copiar"
              aria-label="Copiar respuesta"
            >
              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
            </button>
            <button
              onClick={() => handleShare("whatsapp")}
              className="text-xs text-navy-400 transition-colors hover:text-green-500"
              title="Compartir en WhatsApp"
              aria-label="Compartir en WhatsApp"
            >
              <svg className="h-3.5 w-3.5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
              </svg>
            </button>
            <button
              onClick={() => handleShare("twitter")}
              className="text-xs text-navy-400 transition-colors hover:text-sky-500"
              title="Compartir en X"
              aria-label="Compartir en X"
            >
              <svg className="h-3.5 w-3.5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
              </svg>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
