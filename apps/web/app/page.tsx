import styles from "./page.module.css";

export default function Home() {
  return (
    <main className={styles.main}>
      <h1 className={styles.title}>Cockpit de Auditoria</h1>
      <p className={styles.status}>Ambiente pronto</p>
    </main>
  );
}
