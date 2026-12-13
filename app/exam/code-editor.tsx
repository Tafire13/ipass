"use client";

import { useEffect, useRef, useState } from "react";
import { basicSetup } from "codemirror";
import { EditorView, keymap } from "@codemirror/view";
import { Compartment, EditorState } from "@codemirror/state";
import { indentUnit } from "@codemirror/language";
import { indentWithTab, isolateHistory } from "@codemirror/commands";
import { python } from "@codemirror/lang-python";
import { cpp } from "@codemirror/lang-cpp";
import { java } from "@codemirror/lang-java";
import { oneDark } from "@codemirror/theme-one-dark";
import type { LanguageId } from "./workspace";
import "./code-editor.css";

const syntax = { python3: python, c17: cpp, cpp17: cpp, java21: java };
const lock = new Compartment();

async function formatSource(source: string, filename: string) {
  if (filename.endsWith(".py")) {
    const ruff = await import("@wasm-fmt/ruff_fmt/web");
    await ruff.default();
    return ruff.format(source, filename);
  }
  const clang = await import("@wasm-fmt/clang-format/web");
  await clang.default();
  return clang.format(source, filename, JSON.stringify({
    BasedOnStyle: "Google", IndentWidth: 4, ColumnLimit: 88, SortIncludes: false,
  }));
}

type Props = {
  language: LanguageId;
  label: string;
  filename: string;
  initialCode: string;
  readOnly: boolean;
  onChange: (value: string) => void;
};

export default function CodeEditor({ language, label, filename, initialCode, readOnly, onChange }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<EditorView | null>(null);
  const initial = useRef(initialCode);
  const [position, setPosition] = useState("Ln 1, Col 1");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!host.current) return;
    const view = new EditorView({
      parent: host.current,
      doc: initial.current,
      extensions: [
        basicSetup, oneDark, syntax[language](),
        indentUnit.of("    "), EditorState.tabSize.of(4),
        keymap.of([indentWithTab]),
        lock.of(EditorState.readOnly.of(false)),
        EditorView.contentAttributes.of({ "aria-label": "โค้ดคำตอบ", spellcheck: "false" }),
        EditorView.updateListener.of(update => {
          if (update.docChanged) {
            onChange(update.state.doc.toString());
            setMessage("");
          }
          if (update.selectionSet || update.docChanged) {
            const head = update.state.selection.main.head;
            const line = update.state.doc.lineAt(head);
            setPosition("Ln " + line.number + ", Col " + (head - line.from + 1));
          }
        }),
      ],
    });
    editor.current = view;
    return () => {
      editor.current = null;
      view.destroy();
    };
  }, [language, onChange]);

  useEffect(() => {
    editor.current?.dispatch({ effects: lock.reconfigure(EditorState.readOnly.of(readOnly)) });
  }, [readOnly]);

  async function format() {
    const view = editor.current;
    if (!view || busy || readOnly) return;
    const doc = view.state.doc;
    setBusy(true);
    setMessage("");
    try {
      const formatted = await formatSource(doc.toString(), filename);
      // The formatter may still be downloading while the user edits or runs code.
      if (editor.current !== view || view.state.doc !== doc || view.state.readOnly) return;
      if (formatted !== doc.toString()) {
        view.dispatch({
          changes: { from: 0, to: doc.length, insert: formatted },
          annotations: isolateHistory.of("full"),
        });
      }
      setMessage("จัดรูปแบบแล้ว");
      view.focus();
    } catch {
      setMessage("จัดรูปแบบไม่ได้ ลองตรวจไวยากรณ์แล้วกดอีกครั้ง");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ipass-code-window">
      <div className="ipass-code-topbar">
        <span className="ipass-code-file">{filename}</span>
        <button className="ipass-code-format" type="button" onClick={format} disabled={busy || readOnly}>
          {busy ? "กำลังจัดรูปแบบ…" : "จัดรูปแบบโค้ด"}
        </button>
      </div>
      <div ref={host} className="ipass-code-body" />
      <div className="ipass-code-statusbar">
        <span role="status">{message || label}</span>
        <span>{position} · LF</span>
      </div>
    </div>
  );
}
