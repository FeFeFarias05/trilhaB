import { cookies } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { fetchWorkspace } from "../../../lib/bff";
import { formatMoney } from "../../../lib/format";
import { exceptionName } from "../../../lib/exception-names";
import { COOKIE_TOKEN, readSession } from "../../../lib/session";
import { DecisionActions } from "../../components/decision-actions";
import { Shell } from "../../components/shell";
import { Icon } from "../../components/icons";
import {
  differenceWithDirection,
  Severity,
  STATUS,
} from "../../components/exception-list";
import { Timeline } from "../../components/timeline";
import { CalculationMemoPanel } from "../../components/calculation-memo";
import { Draft } from "../../components/draft";
import { AskContract } from "../../components/ask-contract";
import styles from "../../cockpit.module.css";

const ID = /^[1-9]\d{0,9}$/;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const workspace = ID.test(id) ? await fetchWorkspace(id) : null;
  return {
    title: workspace
      ? `${exceptionName(workspace.exception.code)} · ${workspace.exception.contractCode}`
      : "Alerta",
  };
}

export default async function ExceptionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!ID.test(id)) notFound();
  const token = (await cookies()).get(COOKIE_TOKEN)?.value;
  const session = token ? readSession(token) : null;
  if (!session) redirect("/login?expired=1");
  const workspace = await fetchWorkspace(id);

  return (
    <Shell session={session} active="exceptions">
      <Link href="/" className={styles.back}>
        <Icon name="back" />
        Voltar para as exceções
      </Link>
      {!workspace ? (
        <p role="alert" className={styles.error}>
          Não foi possível carregar o alerta agora. Tente novamente em
          instantes.
        </p>
      ) : (
        <>
          <section
            aria-labelledby="alert-title"
            className={`${styles.panel} ${styles.alertHeader}`}
          >
            <div className={styles.badges}>
              <Severity amount={workspace.exception.severity} />
              <span className={styles.neutralBadge}>
                {STATUS[workspace.exception.status] ??
                  workspace.exception.status}
              </span>
              <span className={styles.neutralBadge}>
                Contrato {workspace.exception.contractCode}
              </span>
            </div>
            <h1 id="alert-title">{exceptionName(workspace.exception.code)}</h1>
            {workspace.exception.obsolete && (
              <p className={styles.help}>Não detectada na última auditoria.</p>
            )}
            <dl className={styles.alertValues}>
              <div>
                <dt>Valor cobrado</dt>
                <dd>{formatMoney(workspace.exception.chargedAmount)}</dd>
              </div>
              <div>
                <dt>Valor devido</dt>
                <dd>{formatMoney(workspace.exception.dueAmount)}</dd>
              </div>
              <div>
                <dt>Diferença</dt>
                <dd>{differenceWithDirection(workspace.exception)}</dd>
              </div>
            </dl>
            <div className={styles.decision}>
              <h2>Decisão do auditor</h2>
              <DecisionActions
                id={workspace.exception.id}
                status={workspace.exception.status}
                canDecide={session.role === "AUDITOR"}
              />
            </div>
          </section>
          <div className={styles.workspace}>
            <div className={styles.stack}>
              <Timeline
                data={workspace.timeline}
                serviceDate={workspace.serviceDate}
              />
              <section className={styles.column} aria-labelledby="memo-title">
                <h2 id="memo-title">Memória de cálculo</h2>
                <p className={styles.source}>
                  Calculado pelo sistema a partir das tabelas de origem, sem IA.
                </p>
                <CalculationMemoPanel
                  memo={workspace.exception.calculationMemo}
                  expanded
                />
              </section>
              <section className={styles.column} aria-labelledby="clause-title">
                <h2 id="clause-title">Cláusula</h2>
                <p className={styles.source}>
                  Texto literal do documento do contrato.
                </p>
                {workspace.clause ? (
                  <figure className={styles.figure}>
                    <blockquote className={styles.clause}>
                      {workspace.clause.text}
                    </blockquote>
                    {workspace.clause.fileName && (
                      <figcaption>
                        Fonte: {workspace.clause.fileName}
                      </figcaption>
                    )}
                  </figure>
                ) : (
                  <p>
                    Sem cláusula:{" "}
                    {workspace.noClauseReason ?? "não identificada"}.
                  </p>
                )}
              </section>
            </div>
            <div className={styles.stack}>
              <Draft id={workspace.exception.id} />
              <AskContract contractCode={workspace.exception.contractCode} />
            </div>
          </div>
        </>
      )}
    </Shell>
  );
}
