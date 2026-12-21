import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "jest-axe";
import { Shell } from "../app/components/shell";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), refresh: jest.fn() }),
}));

const build = (role: "AUDITOR" | "MANAGER", region: string | null) =>
  render(
    <Shell
      session={{ role, region }}
      active="pending-items"
      counters={{ exceptions: 7, "pending-items": 2, suggestions: null }}
    >
      <h1>Conteúdo</h1>
    </Shell>,
  );

describe("Shell", () => {
  it("mostra papel e regional do auditor e o botão Sair", () => {
    build("AUDITOR", "Sul");
    expect(screen.getByText("Auditor · Regional Sul")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sair" })).toBeInTheDocument();
  });

  it("mostra o gestor com todas as regionais", () => {
    build("MANAGER", null);
    expect(screen.getByText("Gestor · Todas as regionais")).toBeInTheDocument();
  });

  it("marca a seção ativa e lê o contador com a unidade", () => {
    build("AUDITOR", "Sul");
    const pendingItems = screen.getByRole("link", { name: /^Pendências/ });
    expect(pendingItems).toHaveAttribute("aria-current", "page");
    expect(pendingItems).toHaveAttribute("href", "/?tab=pending-items");
    expect(pendingItems).toHaveAccessibleName("Pendências 2 na lista");
    expect(
      screen.getByRole("link", { name: "Exceções 7 abertas" }),
    ).not.toHaveAttribute("aria-current");
    expect(
      screen.getByRole("link", { name: "Sugestões da IA" }),
    ).toBeInTheDocument();
  });

  it("o conteúdo fica no main de id content", () => {
    build("AUDITOR", "Sul");
    expect(screen.getByRole("main")).toHaveAttribute("id", "content");
  });

  it("botão Menu abre e fecha, e Esc devolve o foco ao botão", async () => {
    const user = userEvent.setup();
    build("AUDITOR", "Sul");
    const button = screen.getByRole("button", { name: "Menu" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    await user.click(button);
    expect(screen.getByRole("button", { name: "Fechar menu" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    await user.keyboard("{Escape}");
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveFocus();
  });

  it("fecha o menu ao escolher uma seção", async () => {
    const user = userEvent.setup();
    build("AUDITOR", "Sul");
    await user.click(screen.getByRole("button", { name: "Menu" }));
    await user.click(screen.getByRole("link", { name: "Exceções 7 abertas" }));
    expect(screen.getByRole("button", { name: "Menu" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("não tem violações de acessibilidade", async () => {
    const { container } = build("AUDITOR", "Sul");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("recolhe e expande a barra lateral e guarda a escolha", async () => {
    const user = userEvent.setup();
    localStorage.clear();
    build("AUDITOR", "Sul");
    const button = screen.getByRole("button", { name: "Recolher menu" });
    expect(button).toHaveAttribute("aria-expanded", "true");
    await user.click(button);
    expect(
      screen.getByRole("button", { name: "Expandir menu" }),
    ).toHaveAttribute("aria-expanded", "false");
    expect(document.documentElement.dataset.sidebar).toBe("collapsed");
    expect(localStorage.getItem("sidebar")).toBe("collapsed");
    expect(
      screen.getByRole("link", { name: "Exceções 7 abertas" }),
    ).toBeInTheDocument();
  });
});
