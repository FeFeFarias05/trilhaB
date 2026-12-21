import { FormularioLogin } from "./formulario-login";
import estilos from "./login.module.css";

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ expirou?: string }>;
}) {
  const { expirou } = await searchParams;
  return (
    <main id="conteudo" tabIndex={-1} className={estilos.pagina}>
      <FormularioLogin expirou={expirou === "1"} />
    </main>
  );
}
