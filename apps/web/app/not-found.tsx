import Link from "next/link";
import { Icon } from "./components/icons";
import styles from "./login/login.module.css";

export default function NotFound() {
  return (
    <main id="content" tabIndex={-1} className={styles.page}>
      <section className={styles.card}>
        <div className={styles.brand}>
          <span className={styles.mark}>
            <Icon name="alert" />
          </span>
          <span className={styles.brandText}>
            Auditoria Contratual
            <span className={styles.subBrand}>Cockpit do auditor</span>
          </span>
        </div>
        <h1 className={styles.title}>Página não encontrada</h1>
        <p className={styles.lead}>
          O endereço não existe ou você não tem acesso a ele.
        </p>
        <Link href="/" className={styles.linkButton}>
          Voltar ao início
        </Link>
      </section>
    </main>
  );
}
