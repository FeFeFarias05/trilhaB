"use client";

import { useEffect, useSyncExternalStore } from "react";
import styles from "../cockpit.module.css";
import { Icon } from "./icons";

const KEY = "sidebar";
const EVENT = "sidebar-change";

const subscribe = (onChange: () => void) => {
  window.addEventListener(EVENT, onChange);
  return () => window.removeEventListener(EVENT, onChange);
};

let fallback = false;

const isCollapsed = () => {
  try {
    return localStorage.getItem(KEY) === "collapsed";
  } catch {
    return fallback;
  }
};

export function CollapseButton() {
  const collapsed = useSyncExternalStore(subscribe, isCollapsed, () => false);

  useEffect(() => {
    document.documentElement.dataset.sidebar = collapsed ? "collapsed" : "open";
  }, [collapsed]);

  function toggle() {
    fallback = !collapsed;
    try {
      localStorage.setItem(KEY, fallback ? "collapsed" : "open");
    } catch {}
    window.dispatchEvent(new Event(EVENT));
  }

  const label = collapsed ? "Expandir menu" : "Recolher menu";

  return (
    <button
      type="button"
      className={styles.collapseButton}
      aria-expanded={!collapsed}
      aria-controls="main-menu"
      aria-label={label}
      title={label}
      onClick={toggle}
    >
      <Icon name="panel" />
    </button>
  );
}
