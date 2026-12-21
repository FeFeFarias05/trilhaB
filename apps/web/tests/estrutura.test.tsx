import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "jest-axe";
import { Estrutura } from "../app/componentes/estrutura";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), refresh: jest.fn() }),
}));

const montar = (papel: "AUDITOR" | "GESTOR", regional: string | null) =>
  render(
    <Estrutura
      sessao={{ papel, regional }}
      ativa="pendencias"
      contadores={{ excecoes: 7, pendencias: 2, sugestoes: null }}
    >
      <h1>Conteúdo</h1>
    </Estrutura>,
  );

describe("Estrutura", () => {
  it("mostra papel e regional do auditor e o botão Sair", () => {
    montar("AUDITOR", "Sul");
    expect(screen.getByText("Auditor · Regional Sul")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sair" })).toBeInTheDocument();
  });

  it("mostra o gestor com todas as regionais", () => {
    montar("GESTOR", null);
    expect(screen.getByText("Gestor · Todas as regionais")).toBeInTheDocument();
  });

  it("marca a seção ativa e lê o contador com a unidade", () => {
    montar("AUDITOR", "Sul");
    const pendencias = screen.getByRole("link", { name: /^Pendências/ });
    expect(pendencias).toHaveAttribute("aria-current", "page");
    expect(pendencias).toHaveAttribute("href", "/?aba=pendencias");
    expect(pendencias).toHaveAccessibleName("Pendências 2 na lista");
    expect(
      screen.getByRole("link", { name: "Exceções 7 abertas" }),
    ).not.toHaveAttribute("aria-current");
    expect(
      screen.getByRole("link", { name: "Sugestões da IA" }),
    ).toBeInTheDocument();
  });

  it("o conteúdo fica no main de id conteudo", () => {
    montar("AUDITOR", "Sul");
    expect(screen.getByRole("main")).toHaveAttribute("id", "conteudo");
  });

  it("botão Menu abre e fecha, e Esc devolve o foco ao botão", async () => {
    const usuario = userEvent.setup();
    montar("AUDITOR", "Sul");
    const botao = screen.getByRole("button", { name: "Menu" });
    expect(botao).toHaveAttribute("aria-expanded", "false");
    await usuario.click(botao);
    expect(screen.getByRole("button", { name: "Fechar menu" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    await usuario.keyboard("{Escape}");
    expect(botao).toHaveAttribute("aria-expanded", "false");
    expect(botao).toHaveFocus();
  });

  it("fecha o menu ao escolher uma seção", async () => {
    const usuario = userEvent.setup();
    montar("AUDITOR", "Sul");
    await usuario.click(screen.getByRole("button", { name: "Menu" }));
    await usuario.click(
      screen.getByRole("link", { name: "Exceções 7 abertas" }),
    );
    expect(screen.getByRole("button", { name: "Menu" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("não tem violações de acessibilidade", async () => {
    const { container } = montar("AUDITOR", "Sul");
    expect(await axe(container)).toHaveNoViolations();
  });
});
