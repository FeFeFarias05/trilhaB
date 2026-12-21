"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import styles from "../cockpit.module.css";

export function MenuPanel({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        ref={button}
        type="button"
        className={styles.menuButton}
        aria-expanded={open}
        aria-controls="main-menu"
        onClick={() => setOpen((current) => !current)}
      >
        {open ? "Fechar menu" : "Menu"}
      </button>
      <div
        id="main-menu"
        className={styles.menuPanel}
        data-open={open}
        onClick={(event) => {
          if ((event.target as HTMLElement).closest("a")) setOpen(false);
        }}
      >
        {children}
      </div>
    </>
  );
}
