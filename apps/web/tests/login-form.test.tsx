import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FormularioLogin } from "../app/login/formulario-login";

const replace = jest.fn();
const refresh = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh }),
}));

const fetchMock = jest.fn();

beforeEach(() => {
  global.fetch = fetchMock;
});

function resposta(status: number) {
  return { ok: status >= 200 && status < 300, status };
}

async function preencherEEnviar() {
  const usuario = userEvent.setup();
  await usuario.type(
    screen.getByLabelText("E-mail"),
    "auditor.sul@trilha.test",
  );
  await usuario.type(screen.getByLabelText("Senha"), "senha-qualquer-12");
  await usuario.click(screen.getByRole("button", { name: "Entrar" }));
}

describe("FormularioLogin", () => {
  it("tem campos rotulados com autocomplete", () => {
    render(<FormularioLogin />);
    expect(screen.getByLabelText("E-mail")).toHaveAttribute(
      "autocomplete",
      "username",
    );
    expect(screen.getByLabelText("Senha")).toHaveAttribute(
      "autocomplete",
      "current-password",
    );
    expect(screen.getByLabelText("Senha")).toHaveAttribute("type", "password");
  });

  it("envia por fetch e vai para / quando o login funciona", async () => {
    fetchMock.mockResolvedValue(resposta(200));
    render(<FormularioLogin />);
    await preencherEEnviar();
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/login");
    expect(JSON.parse(String(init?.body))).toEqual({
      email: "auditor.sul@trilha.test",
      senha: "senha-qualquer-12",
    });
  });

  it("mostra alerta generico em 401 e nao navega", async () => {
    fetchMock.mockResolvedValue(resposta(401));
    render(<FormularioLogin />);
    await preencherEEnviar();
    const alerta = await screen.findByRole("alert");
    expect(alerta).toHaveTextContent("E-mail ou senha incorretos.");
    expect(replace).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Entrar" })).toBeEnabled();
  });

  it("mostra alerta de excesso de tentativas em 429", async () => {
    fetchMock.mockResolvedValue(resposta(429));
    render(<FormularioLogin />);
    await preencherEEnviar();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Muitas tentativas",
    );
  });

  it("mostra alerta de indisponibilidade quando a rede falha", async () => {
    fetchMock.mockRejectedValue(new Error("falhou"));
    render(<FormularioLogin />);
    await preencherEEnviar();
    expect(await screen.findByRole("alert")).toHaveTextContent("indisponível");
  });

  it("desabilita o botao enquanto envia", async () => {
    let concluir: (valor: ReturnType<typeof resposta>) => void = () =>
      undefined;
    fetchMock.mockReturnValue(
      new Promise((resolver) => {
        concluir = resolver;
      }),
    );
    render(<FormularioLogin />);
    await preencherEEnviar();
    expect(screen.getByRole("button", { name: "Entrando..." })).toBeDisabled();
    concluir(resposta(401));
    await screen.findByRole("alert");
  });

  it("mostra aviso de sessao expirada", () => {
    render(<FormularioLogin expirou />);
    expect(screen.getByRole("status")).toHaveTextContent("Sua sessão expirou");
  });
});
