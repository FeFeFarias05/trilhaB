export function bffUrl(): string {
  const url = process.env.BFF_URL;
  if (!url) {
    throw new Error(
      "BFF_URL não definida: informe a URL interna do BFF, por exemplo http://bff:3002",
    );
  }
  return url.replace(/\/+$/, "");
}

export function secureCookie(): boolean {
  return (
    process.env.NODE_ENV === "production" &&
    process.env.COOKIE_SECURE !== "false"
  );
}
