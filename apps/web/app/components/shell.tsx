import Link from "next/link";
import type { ReactNode } from "react";
import type { Session } from "../../lib/session";
import styles from "../cockpit.module.css";
import { Icon, type IconName } from "./icons";
import { MenuPanel } from "./menu-panel";
import { LogoutButton } from "./logout-button";

export type Tab = "exceptions" | "pending-items" | "suggestions";

export type Counters = Partial<Record<Tab, number | null>>;

const SECTIONS: {
  tab: Tab;
  label: string;
  href: string;
  icon: IconName;
  unit: string;
}[] = [
  {
    tab: "exceptions",
    label: "Exceções",
    href: "/",
    icon: "alert",
    unit: "abertas",
  },
  {
    tab: "pending-items",
    label: "Pendências",
    href: "/?tab=pending-items",
    icon: "pendingItem",
    unit: "na lista",
  },
  {
    tab: "suggestions",
    label: "Sugestões da IA",
    href: "/?tab=suggestions",
    icon: "ai",
    unit: "esperando decisão",
  },
];

export function describeSession({ role, region }: Session): string {
  const name = role === "AUDITOR" ? "Auditor" : "Gestor";
  return `${name} · ${region ? `Regional ${region}` : "Todas as regionais"}`;
}

const initials = ({ region }: Session): string =>
  region ? `A${region[0]}`.toUpperCase() : "GG";

export function Shell({
  session,
  active,
  counters = {},
  children,
}: {
  session: Session;
  active: Tab | null;
  counters?: Counters;
  children: ReactNode;
}) {
  return (
    <div className={styles.app}>
      <header className={styles.sidebar}>
        <Link href="/" className={styles.brand}>
          <span>
            Auditoria Contratual
            <span className={styles.subBrand}>Cockpit do auditor</span>
          </span>
        </Link>
        <MenuPanel>
          <nav aria-label="Seções" className={styles.menu}>
            <ul>
              {SECTIONS.map(({ tab, label, href, icon, unit }) => {
                const total = counters[tab];
                return (
                  <li key={tab}>
                    <Link
                      href={href}
                      className={styles.menuItem}
                      aria-current={active === tab ? "page" : undefined}
                    >
                      <Icon name={icon} />
                      <span className={styles.menuLabel}>{label}</span>
                      {typeof total === "number" && (
                        <span className={styles.counter}>
                          {total}
                          <span className={styles.srOnly}> {unit}</span>
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          <div className={styles.user}>
            <span className={styles.avatar} aria-hidden="true">
              {initials(session)}
            </span>
            <span className={styles.who}>{describeSession(session)}</span>
            <LogoutButton />
          </div>
        </MenuPanel>
      </header>
      <main id="content" tabIndex={-1} className={styles.content}>
        {children}
      </main>
    </div>
  );
}
