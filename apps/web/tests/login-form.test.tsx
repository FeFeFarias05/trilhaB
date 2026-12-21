import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LoginForm } from "../app/login/login-form";

const replace = jest.fn();
const refresh = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh }),
}));

const fetchMock = jest.fn();

beforeEach(() => {
  global.fetch = fetchMock;
});

function fakeResponse(status: number) {
  return { ok: status >= 200 && status < 300, status };
}

async function fillAndSubmit() {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("E-mail"), "auditor.sul@trilha.test");
  await user.type(screen.getByLabelText("Senha"), "senha-qualquer-12");
  await user.click(screen.getByRole("button", { name: "Entrar" }));
}

describe("FormularioLogin", () => {
  it("mostra a marca, o titulo e a linha de apoio", () => {
    render(<LoginForm />);
    expect(screen.getByText("Auditoria Contratual")).toBeInTheDocument();
    expect(screen.getByText("Cockpit do auditor")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Entrar no cockpit" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Ambiente de demonstração: use um dos usuários de teste descritos no README.",
      ),
    ).toBeInTheDocument();
  });

  it("tem campos rotulados com autocomplete", () => {
    render(<LoginForm />);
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
    fetchMock.mockResolvedValue(fakeResponse(200));
    render(<LoginForm />);
    await fillAndSubmit();
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/login");
    expect(JSON.parse(String(init?.body))).toEqual({
      email: "auditor.sul@trilha.test",
      password: "senha-qualquer-12",
    });
  });

  it("mostra alerta generico em 401 e nao navega", async () => {
    fetchMock.mockResolvedValue(fakeResponse(401));
    render(<LoginForm />);
    await fillAndSubmit();
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("E-mail ou senha incorretos.");
    expect(replace).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Entrar" })).toBeEnabled();
  });

  it("mostra alerta de excesso de tentativas em 429", async () => {
    fetchMock.mockResolvedValue(fakeResponse(429));
    render(<LoginForm />);
    await fillAndSubmit();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Muitas tentativas",
    );
  });

  it("mostra alerta de indisponibilidade quando a rede falha", async () => {
    fetchMock.mockRejectedValue(new Error("falhou"));
    render(<LoginForm />);
    await fillAndSubmit();
    expect(await screen.findByRole("alert")).toHaveTextContent("indisponível");
  });

  it("desabilita o botao enquanto envia", async () => {
    let finish: (value: ReturnType<typeof fakeResponse>) => void = () =>
      undefined;
    fetchMock.mockReturnValue(
      new Promise((resolver) => {
        finish = resolver;
      }),
    );
    render(<LoginForm />);
    await fillAndSubmit();
    expect(screen.getByRole("button", { name: "Entrando..." })).toBeDisabled();
    finish(fakeResponse(401));
    await screen.findByRole("alert");
  });

  it("mostra aviso de sessao expirada", () => {
    render(<LoginForm expired />);
    expect(screen.getByRole("status")).toHaveTextContent("Sua sessão expirou");
  });
});
