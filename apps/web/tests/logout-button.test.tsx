import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LogoutButton } from "../app/components/logout-button";

const replace = jest.fn();
const refresh = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace, refresh }),
}));

describe("Sair", () => {
  it("chama o logout e vai para /login", async () => {
    const fetchMock = jest.fn().mockResolvedValue({ status: 204 });
    global.fetch = fetchMock;
    render(<LogoutButton />);
    await userEvent.click(screen.getByRole("button", { name: "Sair" }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/login"));
    expect(fetchMock).toHaveBeenCalledWith("/api/logout", { method: "POST" });
  });

  it("vai para /login mesmo quando o fetch falha", async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error("rede"));
    render(<LogoutButton />);
    await userEvent.click(screen.getByRole("button", { name: "Sair" }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/login"));
  });
});
