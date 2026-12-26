"use client";

import React from "react";

function renderInline(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|_[^_]+_|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(
        <strong key={key++} className="font-semibold text-[#0F1D33]">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith("_") && token.endsWith("_")) {
      nodes.push(
        <em key={key++} className="italic text-[#5A5546]">
          {token.slice(1, -1)}
        </em>,
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push(
        <code
          key={key++}
          className="rounded bg-[#ECE6D8] px-1.5 py-0.5 text-[0.9em] text-[#0F1D33]"
        >
          {token.slice(1, -1)}
        </code>,
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

export function RichText({ text }: { text: string }) {
  const lines = text.split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    if (trimmed.startsWith("- ") || trimmed.startsWith("• ")) {
      const items: Array<{ main: string; quotes: string[] }> = [];
      while (i < lines.length) {
        const cur = lines[i].trim();
        if (cur.startsWith("- ") || cur.startsWith("• ")) {
          items.push({ main: cur.slice(2), quotes: [] });
          i++;
        } else if (cur.startsWith("> ") && items.length > 0) {
          items[items.length - 1].quotes.push(cur.slice(2));
          i++;
        } else {
          break;
        }
      }
      blocks.push(
        <ul key={`ul-${i}`} className="my-2 space-y-1.5 pl-4">
          {items.map((item, idx) => (
            <li key={idx} className="list-disc text-[15px] leading-relaxed text-[#242C3A]">
              <span>{renderInline(item.main)}</span>
              {item.quotes.length > 0 && (
                <div className="mt-1 space-y-1 border-l-2 border-[#A9873F] bg-[#F7F4EE] px-3 py-1.5 text-[13.5px] text-[#4A4638]">
                  {item.quotes.map((q, qIdx) => (
                    <div key={qIdx} className="break-words">
                      {q}
                    </div>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>,
      );
      continue;
    }

    if (trimmed.startsWith("> ")) {
      const quotes: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("> ")) {
        quotes.push(lines[i].trim().slice(2));
        i++;
      }
      blocks.push(
        <blockquote
          key={`bq-${i}`}
          className="my-2 border-l-2 border-[#A9873F] bg-[#F7F4EE] px-3 py-2 text-[14px] text-[#4A4638]"
        >
          {quotes.map((q, idx) => (
            <div key={idx}>{renderInline(q)}</div>
          ))}
        </blockquote>,
      );
      continue;
    }

    blocks.push(
      <p key={`p-${i}`} className="my-1.5 text-[15px] leading-relaxed text-[#242C3A]">
        {renderInline(trimmed)}
      </p>,
    );
    i++;
  }

  return <div className="space-y-1">{blocks}</div>;
}
