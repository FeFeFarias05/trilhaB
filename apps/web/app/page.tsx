import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { fetchBff } from "../lib/bff";
import { indicators } from "../lib/indicators";
import { COOKIE_TOKEN, readSession } from "../lib/session";
import type { Exception, ExtractionFailure, PendingItem, Suggestion } from "../lib/types";
import { Shell } from "./components/shell";
import { IndicatorBand } from "./components/indicator-band";
import { ExceptionList } from "./components/exception-list";
import { PendingItemList } from "./components/pending-item-list";
import { Suggestions } from "./components/suggestions";
import styles from "./cockpit.module.css";

const SECTIONS = {
  exceptions: {
    title: "Exceções",
    help:
      "Divergências entre fatura, medição e contrato encontradas pelo sistema, com cálculo determinístico, sem IA. Abra uma para ver o cálculo, a cláusula e decidir. LPU é a lista de preços unitários do contrato; SLA é o nível de serviço acordado (meta padrão de 98%).",
  },
  "pending-items": {
    title: "Pendências",
    help:
      "Faturas que o sistema ainda não consegue auditar, por exemplo sem preço vigente na data do serviço. Não viram alerta até serem resolvidas na origem.",
  },
  suggestions: {
    title: "Sugestões da IA",
    help:
      "Eventos que a IA leu nos documentos do contrato (suspensão, prorrogação, encerramento, aditivo). Só passam a valer no cálculo depois que um auditor aprova.",
  },
} as const;

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = await searchParams;
  return {
    title:
      tab === "pending-items" || tab === "suggestions"
        ? SECTIONS[tab].title
        : SECTIONS.exceptions.title,
  };
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; state?: string }>;
}) {
  const { tab, state } = await searchParams;
  const token = (await cookies()).get(COOKIE_TOKEN)?.value;
  const session = token ? readSession(token) : null;
  if (!session) redirect("/login?expired=1");

  const active = tab === "pending-items" || tab === "suggestions" ? tab : "exceptions";
  const stateFilter = state === "DECIDED" ? "DECIDED" : "PENDING";
  const [exceptions, pendingSuggestions, tabSuggestions, failures, pendingItems] =
    await Promise.all([
      fetchBff<Exception>("/exceptions"),
      fetchBff<Suggestion>("/suggestions?state=PENDING"),
      active === "suggestions" && stateFilter === "DECIDED"
        ? fetchBff<Suggestion>("/suggestions?state=DECIDED")
        : null,
      active === "suggestions"
        ? fetchBff<ExtractionFailure>("/extraction/failures")
        : null,
      fetchBff<PendingItem>("/pending-items"),
    ]);
  const summary = indicators(exceptions, pendingSuggestions);
  const greeting = session.role === "AUDITOR" ? "Olá, auditor" : "Olá, gestor";
  const where = session.region
    ? `Regional ${session.region}`
    : "Todas as regionais";
  const todayStatus =
    summary.open === null
      ? "não foi possível contar os alertas agora"
      : `${summary.open} ${summary.open === 1 ? "alerta aberto" : "alertas abertos"}, ${summary.high} de gravidade alta`;
  const section = SECTIONS[active];

  return (
    <Shell
      session={session}
      active={active}
      counters={{
        exceptions: summary.open,
        "pending-items": pendingItems.ok ? pendingItems.data.length : null,
        suggestions: summary.suggestions,
      }}
    >
      <div className={styles.greeting}>
        <h1>{greeting}</h1>
        <p>
          {where} · {todayStatus}
        </p>
      </div>
      <IndicatorBand values={summary} />
      <section aria-labelledby="section-title" className={styles.panel}>
        <div className={styles.panelTop}>
          <h2 id="section-title">{section.title}</h2>
          <p className={styles.help}>{section.help}</p>
        </div>
        {active === "pending-items" ? (
          <PendingItemList result={pendingItems} />
        ) : failures ? (
          <Suggestions
            key={stateFilter}
            state={stateFilter}
            suggestions={tabSuggestions ?? pendingSuggestions}
            failures={failures}
            canDecide={session.role === "AUDITOR"}
          />
        ) : (
          <ExceptionList
            result={exceptions}
            showRegion={session.role === "MANAGER"}
          />
        )}
      </section>
    </Shell>
  );
}
