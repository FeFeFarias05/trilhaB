import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Cockpit de Auditoria",
    template: "%s · Cockpit de Auditoria",
  },
};

const SIDEBAR_SCRIPT =
  'try{document.documentElement.dataset.sidebar=localStorage.getItem("sidebar")==="collapsed"?"collapsed":"open"}catch(e){}';

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SIDEBAR_SCRIPT }} />
      </head>
      <body>
        <a href="#content" className="skip-link">
          Pular para o conteúdo
        </a>
        {children}
      </body>
    </html>
  );
}
