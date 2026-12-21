import { render, screen } from "@testing-library/react";
import NotFound from "../app/not-found";

describe("NotFound", () => {
  it("mostra mensagem em portugues e link para o inicio", () => {
    render(<NotFound />);
    expect(
      screen.getByRole("heading", { name: "Página não encontrada" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Voltar ao início" }),
    ).toHaveAttribute("href", "/");
  });
});
