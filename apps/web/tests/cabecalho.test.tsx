import { render, screen } from "@testing-library/react";
import { Abas } from "../app/componentes/abas";
import { Cabecalho } from "../app/componentes/cabecalho";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), refresh: jest.fn() }),
}));

describe("Cabecalho", () => {
  it("mostra papel e regional do auditor", () => {
    render(<Cabecalho sessao={{ papel: "AUDITOR", regional: "Sul" }} />);
    expect(screen.getByText("Auditor · Regional Sul")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sair" })).toBeInTheDocument();
  });

  it("mostra o gestor com todas as regionais", () => {
    render(<Cabecalho sessao={{ papel: "GESTOR", regional: null }} />);
    expect(screen.getByText("Gestor · Todas as regionais")).toBeInTheDocument();
  });
});

describe("Abas", () => {
  it("marca a aba ativa com aria-current", () => {
    render(<Abas ativa="pendencias" />);
    expect(screen.getByRole("link", { name: "Pendências" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Exceções" })).not.toHaveAttribute(
      "aria-current",
    );
    expect(screen.getByRole("link", { name: "Pendências" })).toHaveAttribute(
      "href",
      "/?aba=pendencias",
    );
  });
});
