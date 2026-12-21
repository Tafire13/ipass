"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Editor, {
  loader,
  type BeforeMount,
  type OnMount,
} from "@monaco-editor/react";
import type * as Monaco from "monaco-editor";
import type { LanguageId } from "./workspace";
import "./code-editor.css";

// โหลดไฟล์ Monaco Editor จากเซิร์ฟเวอร์ตัวเอง (public/monaco/vs) เพื่อไม่ต้องพึ่ง CDN ภายนอกตอนสอบจริง
loader.config({ paths: { vs: "/monaco/vs" } });

const MONACO_LANGUAGES: Record<LanguageId, string> = {
  python3: "python",
  c17: "c",
  cpp17: "cpp",
  java21: "java",
};

const DEFAULT_FONT_SIZE = 15;
const MIN_FONT_SIZE = 10;
const MAX_FONT_SIZE = 32;
const FONT_SIZE_STEP = 2;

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

function clampFontSize(size: number): number {
  return Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, size));
}

export default function CodeEditor({
  language,
  label,
  filename,
  initialCode,
  readOnly,
  onChange,
}: CodeEditorProps) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null);
  const onChangeRef = useRef(onChange);

  const [fontSize, setFontSize] = useState(DEFAULT_FONT_SIZE);
  const [cursorPosition, setCursorPosition] = useState("Ln 1, Col 1");
  const [isFormatting, setIsFormatting] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const zoomIn = useCallback(() => {
    setFontSize((current) => clampFontSize(current + FONT_SIZE_STEP));
  }, []);

  const zoomOut = useCallback(() => {
    setFontSize((current) => clampFontSize(current - FONT_SIZE_STEP));
  }, []);

  const resetZoom = useCallback(() => {
    setFontSize(DEFAULT_FONT_SIZE);
  }, []);

  // รองรับ Ctrl + ลูกกลิ้งเมาส์ (และ pinch บน trackpad) ใน capture phase ก่อน Monaco จะ consume event
  useEffect(() => {
    const container = bodyRef.current;
    if (!container) {
      return;
    }

    let pinchAccumulator = 0;

    function handleWheelZoom(event: WheelEvent) {
      if (!event.ctrlKey && !event.metaKey) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();

      if (event.deltaY === 0) {
        return;
      }

      // ลูกกลิ้งเมาส์ปกติส่ง deltaY ~100 จึงซูมทันทีทุกคลิก ส่วน trackpad pinch ที่ส่งค่าเล็กๆ จะสะสมให้ลื่นไม่กระโดด
      const isMouseWheelStep = Math.abs(event.deltaY) >= 24;
      let direction = 0;

      if (isMouseWheelStep) {
        pinchAccumulator = 0;
        direction = event.deltaY < 0 ? 1 : -1;
      } else {
        pinchAccumulator += event.deltaY;
        if (Math.abs(pinchAccumulator) >= 24) {
          direction = pinchAccumulator < 0 ? 1 : -1;
          pinchAccumulator = 0;
        }
      }

      if (direction === 0) {
        return;
      }

      setFontSize((current) => {
        const nextSize = clampFontSize(current + direction);
        editorRef.current?.updateOptions({
          fontSize: nextSize,
          lineHeight: Math.round(nextSize * 1.6),
        });
        return nextSize;
      });
    }

    container.addEventListener("wheel", handleWheelZoom, {
      passive: false,
      capture: true,
    });
    return () =>
      container.removeEventListener("wheel", handleWheelZoom, {
        capture: true,
      });
  }, []);

  const handleBeforeMount: BeforeMount = useCallback((monaco) => {
    monaco.editor.defineTheme("ipass-dark", {
      base: "vs-dark",
      inherit: true,
      rules: [],
      colors: {
        "editor.background": "#1e2420",
        "editor.foreground": "#e1eae2",
        "editor.lineHighlightBackground": "#2a362e",
        "editorLineNumber.foreground": "#8aa393",
        "editorLineNumber.activeForeground": "#e1eae2",
        "editorGutter.background": "#1e2420",
        "editor.selectionBackground": "#385746",
        "editorCursor.foreground": "#ffcf81",
        "scrollbarSlider.background": "#66827280",
        "scrollbarSlider.hoverBackground": "#81a38fb3",
        "scrollbarSlider.activeBackground": "#9ec2ace0",
      },
    });
  }, []);

  const handleEditorMount: OnMount = useCallback(
    (editor, monaco) => {
      editorRef.current = editor;

      editor.onDidChangeCursorPosition((event) => {
        setCursorPosition(
          `Ln ${event.position.lineNumber}, Col ${event.position.column}`,
        );
      });

      // คีย์ลัดซูมเข้า-ออก (Ctrl + =, Ctrl + -, Ctrl + 0)
      editor.addAction({
        id: "ipass-zoom-in",
        label: "Zoom In",
        keybindings: [
          monaco.KeyMod.CtrlCmd | monaco.KeyCode.Equal,
          monaco.KeyMod.CtrlCmd | monaco.KeyCode.NumpadAdd,
        ],
        run: () => zoomIn(),
      });

      editor.addAction({
        id: "ipass-zoom-out",
        label: "Zoom Out",
        keybindings: [
          monaco.KeyMod.CtrlCmd | monaco.KeyCode.Minus,
          monaco.KeyMod.CtrlCmd | monaco.KeyCode.NumpadSubtract,
        ],
        run: () => zoomOut(),
      });

      editor.addAction({
        id: "ipass-zoom-reset",
        label: "Reset Zoom",
        keybindings: [
          monaco.KeyMod.CtrlCmd | monaco.KeyCode.Digit0,
          monaco.KeyMod.CtrlCmd | monaco.KeyCode.Numpad0,
        ],
        run: () => resetZoom(),
      });
    },
    [resetZoom, zoomIn, zoomOut],
  );

  async function handleFormatCode() {
    const editor = editorRef.current;
    const model = editor?.getModel();
    if (!editor || !model || isFormatting || readOnly) {
      return;
    }

    const originalCode = model.getValue();
    setIsFormatting(true);
    setStatusMessage("");

    try {
      const formattedCode = await formatSourceCode(originalCode, filename);

      // ป้องกันการทับโค้ดหากผู้ใช้แก้ไขระหว่างที่ formatter กำลังทำงาน
      if (
        editorRef.current !== editor ||
        model.getValue() !== originalCode ||
        readOnly
      ) {
        return;
      }

      if (formattedCode !== originalCode) {
        editor.pushUndoStop();
        editor.executeEdits("ipass-format", [
          {
            range: model.getFullModelRange(),
            text: formattedCode,
          },
        ]);
        editor.pushUndoStop();
      }

      setStatusMessage("จัดรูปแบบแล้ว");
      editor.focus();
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
        <div className="ipass-code-controls">
          <div className="ipass-zoom-group" aria-label="ปรับขนาดตัวอักษร">
            <button
              type="button"
              className="ipass-zoom-btn"
              onClick={zoomOut}
              disabled={fontSize <= MIN_FONT_SIZE}
              title="ย่อตัวอักษร (Ctrl + -)"
              aria-label="ย่อตัวอักษร"
            >
              A−
            </button>
            <button
              type="button"
              className="ipass-zoom-size"
              onClick={resetZoom}
              title="รีเซ็ตขนาดตัวอักษร (Ctrl + 0)"
              aria-label={`ขนาดตัวอักษร ${fontSize} พิกเซล คลิกเพื่อรีเซ็ต`}
            >
              {fontSize}px
            </button>
            <button
              type="button"
              className="ipass-zoom-btn"
              onClick={zoomIn}
              disabled={fontSize >= MAX_FONT_SIZE}
              title="ขยายตัวอักษร (Ctrl + +)"
              aria-label="ขยายตัวอักษร"
            >
              A+
            </button>
          </div>
          <button
            className="ipass-code-format"
            type="button"
            onClick={handleFormatCode}
            disabled={isFormatting || readOnly}
          >
            {isFormatting ? "กำลังจัดรูปแบบ…" : "จัดรูปแบบโค้ด"}
          </button>
        </div>
      </div>

      <div ref={bodyRef} className="ipass-code-body">
        <Editor
          width="100%"
          height="100%"
          language={MONACO_LANGUAGES[language]}
          defaultValue={initialCode}
          theme="ipass-dark"
          beforeMount={handleBeforeMount}
          onMount={handleEditorMount}
          onChange={(nextValue) => {
            onChangeRef.current(nextValue ?? "");
            setStatusMessage("");
          }}
          loading={
            <div className="ipass-monaco-loading" role="status">
              กำลังโหลด Monaco Editor…
            </div>
          }
          options={{
            readOnly,
            fontSize,
            fontFamily:
              'Consolas, "Cascadia Code", "SFMono-Regular", ui-monospace, monospace',
            lineHeight: Math.round(fontSize * 1.6),
            tabSize: 4,
            insertSpaces: true,
            automaticLayout: true,
            scrollBeyondLastLine: true,
            smoothScrolling: true,
            minimap: { enabled: false },
            wordWrap: "off",
            padding: { top: 14, bottom: 14 },
            renderLineHighlight: "all",
            bracketPairColorization: { enabled: true },
            autoClosingBrackets: "always",
            autoClosingQuotes: "always",
            ariaLabel: "โค้ดคำตอบ",
            scrollbar: {
              vertical: "visible",
              horizontal: "auto",
              alwaysConsumeMouseWheel: true,
              verticalScrollbarSize: 12,
              horizontalScrollbarSize: 12,
            },
          }}
        />
      </div>

      <div className="ipass-code-statusbar">
        <span role="status">{statusMessage || label}</span>
        <span>
          {cursorPosition} · {fontSize}px · Ctrl+Scroll ซูม · LF
        </span>
      </div>
    </div>
  );
}
