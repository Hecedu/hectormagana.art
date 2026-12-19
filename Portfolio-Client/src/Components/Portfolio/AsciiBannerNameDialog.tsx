import React, { useEffect, useRef, useState } from "react";
import { cleanTerminalName } from "./asciiFrames";

type Props = {
  /** The name currently on the banner, used as the starting text. */
  name: string;
  onSubmit: (name: string) => void;
  onReset: () => void;
  onClose: () => void;
};

/** Modal prompt that lets a visitor preview their own name on the banner. */
export default function AsciiBannerNameDialog({ name, onSubmit, onReset, onClose }: Props) {
  const [draft, setDraft] = useState(name);
  const [error, setError] = useState("");
  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextName = cleanTerminalName(draft);
    if (!nextName) {
      setError("Please enter a name.");
      inputRef.current?.focus();
      return;
    }
    onSubmit(nextName);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key !== "Tab" || !dialogRef.current) return;
    // Keep Tab and Shift+Tab cycling inside the dialog.
    const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>("input, button:not([disabled])"));
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <div className="ascii-banner__overlay">
      <div
        ref={dialogRef}
        className="ascii-banner__dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ascii-banner-dialog-title"
        aria-describedby="ascii-banner-dialog-description"
        onKeyDown={handleKeyDown}
      >
        <div className="ascii-banner__dialog-heading">
          <h2 id="ascii-banner-dialog-title">Your name on the BBS</h2>
          <button type="button" className="ascii-banner__close" onClick={onClose} aria-label="Close name dialog">×</button>
        </div>
        <p id="ascii-banner-dialog-description">Type a name to preview it in every animation style.</p>
        <form onSubmit={submit}>
          <label htmlFor="ascii-banner-name-input">Name</label>
          <input
            ref={inputRef}
            id="ascii-banner-name-input"
            type="text"
            value={draft}
            maxLength={40}
            autoComplete="off"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "ascii-banner-error" : undefined}
            onChange={(event) => { setDraft(event.target.value); setError(""); }}
          />
          {error && <p id="ascii-banner-error" role="alert" className="ascii-banner__error">{error}</p>}
          <div className="ascii-banner__dialog-actions">
            <button type="submit">Preview</button>
            <button type="button" onClick={onReset}>Reset</button>
          </div>
        </form>
      </div>
    </div>
  );
}
