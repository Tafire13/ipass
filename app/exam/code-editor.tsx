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

const LANGUAGE_EXTENSIONS = {
  python3: python,
  c17: cpp,
  cpp17: cpp,
  java21: java,
};

const readOnlyCompartment = new Compartment();

type CodeEditorProps = {
  language: LanguageId;
  label: string;
  filename: string;
  initialCode: string;
  readOnly: boolean;
  onChange: (value: string) => void;
};

/** จัดรูปแบบโค้ดบนเบราว์เซอร์ด้วย WebAssembly formatter (Ruff สำหรับ Python, Clang-Format สำหรับ C/C++/Java) */
async function formatSourceCode(
  source: string,
  filename: string,
): Promise<string> {
  if (filename.endsWith(".py")) {
    const ruff = await import("@wasm-fmt/ruff_fmt/web");
    await ruff.default();
    return ruff.format(source, filename);
  }

  const clangFormat = await import("@wasm-fmt/clang-format/web");
  await clangFormat.default();
  return clangFormat.format(
    source,
    filename,
    JSON.stringify({
      BasedOnStyle: "Google",
      IndentWidth: 4,
      ColumnLimit: 88,
      SortIncludes: false,
    }),
  );
}

export default function CodeEditor({
  language,
  label,
  filename,
  initialCode,
  readOnly,
  onChange,
}: CodeEditorProps) {
  const editorContainerRef = useRef<HTMLDivElement>(null);
  const editorViewRef = useRef<EditorView | null>(null);
  const initialCodeRef = useRef(initialCode);

  const [cursorPosition, setCursorPosition] = useState("Ln 1, Col 1");
  const [isFormatting, setIsFormatting] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");

  useEffect(() => {
    if (!editorContainerRef.current) {
      return;
    }

    const view = new EditorView({
      parent: editorContainerRef.current,
      doc: initialCodeRef.current,
      extensions: [
        basicSetup,
        oneDark,
        LANGUAGE_EXTENSIONS[language](),
        indentUnit.of("    "),
        EditorState.tabSize.of(4),
        keymap.of([indentWithTab]),
        readOnlyCompartment.of(EditorState.readOnly.of(false)),
        EditorView.contentAttributes.of({
          "aria-label": "โค้ดคำตอบ",
          spellcheck: "false",
        }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onChange(update.state.doc.toString());
            setStatusMessage("");
          }

          if (update.selectionSet || update.docChanged) {
            const cursorOffset = update.state.selection.main.head;
            const currentLine = update.state.doc.lineAt(cursorOffset);
            const column = cursorOffset - currentLine.from + 1;
            setCursorPosition(`Ln ${currentLine.number}, Col ${column}`);
          }
        }),
      ],
    });

    editorViewRef.current = view;

    return () => {
      editorViewRef.current = null;
      view.destroy();
    };
  }, [language, onChange]);

  useEffect(() => {
    editorViewRef.current?.dispatch({
      effects: readOnlyCompartment.reconfigure(
        EditorState.readOnly.of(readOnly),
      ),
    });
  }, [readOnly]);

  async function handleFormatCode() {
    const view = editorViewRef.current;
    if (!view || isFormatting || readOnly) {
      return;
    }

    const originalDoc = view.state.doc;
    setIsFormatting(true);
    setStatusMessage("");

    try {
      const formattedCode = await formatSourceCode(
        originalDoc.toString(),
        filename,
      );

      // ป้องกันการทับโค้ดหากผู้ใช้แก้ไขหรือส่งโค้ดระหว่างที่ formatter กำลังโหลด
      if (
        editorViewRef.current !== view ||
        view.state.doc !== originalDoc ||
        view.state.readOnly
      ) {
        return;
      }

      if (formattedCode !== originalDoc.toString()) {
        view.dispatch({
          changes: { from: 0, to: originalDoc.length, insert: formattedCode },
          annotations: isolateHistory.of("full"),
        });
      }

      setStatusMessage("จัดรูปแบบแล้ว");
      view.focus();
    } catch {
      setStatusMessage("จัดรูปแบบไม่ได้ ลองตรวจไวยากรณ์แล้วกดอีกครั้ง");
    } finally {
      setIsFormatting(false);
    }
  }

  return (
    <div className="ipass-code-window">
      <div className="ipass-code-topbar">
        <span className="ipass-code-file">{filename}</span>
        <button
          className="ipass-code-format"
          type="button"
          onClick={handleFormatCode}
          disabled={isFormatting || readOnly}
        >
          {isFormatting ? "กำลังจัดรูปแบบ…" : "จัดรูปแบบโค้ด"}
        </button>
      </div>
      <div ref={editorContainerRef} className="ipass-code-body" />
      <div className="ipass-code-statusbar">
        <span role="status">{statusMessage || label}</span>
        <span>{cursorPosition} · LF</span>
      </div>
    </div>
  );
}
