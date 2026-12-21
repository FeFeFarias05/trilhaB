import { LoginForm } from "./login-form";
import styles from "./login.module.css";

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ expired?: string }>;
}) {
  const { expired } = await searchParams;
  return (
    <main id="content" tabIndex={-1} className={styles.page}>
      <LoginForm expired={expired === "1"} />
    </main>
  );
}
