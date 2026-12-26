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
        <strong key={key++} className="font-semibold text-[#0B1628]">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith("_") && token.endsWith("_")) {
      nodes.push(
        <span key={key++} className="text-slate-500">
          {token.slice(1, -1)}
        </span>,
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push(
        <code
          key={key++}
          className="font-mono-num rounded-md bg-slate-100 px-1.5 py-0.5 text-[0.88em] font-medium text-[#0B1628]"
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
    const trimmed = lines[i].trim();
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
        <ul key={`ul-${i}`} className="my-2.5 space-y-2">
          {items.map((item, idx) => (
            <li
              key={idx}
              className="flex items-start gap-2.5 text-[15px] leading-relaxed text-slate-700"
            >
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#B8934A]" />
              <div className="min-w-0 flex-1">
                <div>{renderInline(item.main)}</div>
                {item.quotes.length > 0 && (
                  <div className="mt-1.5 space-y-1 rounded-xl bg-[#F7F5F0] px-3.5 py-2 text-[13px] leading-relaxed text-slate-600">
                    {item.quotes.map((q, qIdx) => (
                      <div key={qIdx} className="break-words">
                        {q}
                      </div>
                    ))}
                  </div>
                )}
              </div>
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
          className="my-2.5 rounded-xl border-l-2 border-[#B8934A] bg-[#F7F5F0] px-3.5 py-2.5 text-[14px] text-slate-600"
        >
          {quotes.map((q, idx) => (
            <div key={idx}>{renderInline(q)}</div>
          ))}
        </blockquote>,
      );
      continue;
    }

    blocks.push(
      <p key={`p-${i}`} className="my-2 text-[15px] leading-relaxed text-slate-700">
        {renderInline(trimmed)}
      </p>,
    );
    i++;
  }

  return <div className="space-y-1">{blocks}</div>;
}
