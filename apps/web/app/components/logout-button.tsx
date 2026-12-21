"use client";

import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import styles from "../cockpit.module.css";
import { Icon } from "./icons";

export function LogoutButton() {
  const router = useRouter();

  async function logout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await fetch("/api/logout", { method: "POST" }).catch(() => undefined);
    router.replace("/login");
    router.refresh();
  }

  return (
    <form method="post" action="/api/logout" onSubmit={logout}>
      <button type="submit" className={styles.menuItem} title="Sair">
        <Icon name="logout" />
        <span className={styles.menuLabel}>Sair</span>
      </button>
    </form>
  );
}
