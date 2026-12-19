import "@novacore-ecosystem/frontend-next-shadcn/styles.css";
import type { Metadata } from "next";
import { Providers } from "./providers";

export const metadata: Metadata = {
    title: "NovaCore Playground",
    description: "Development playground for @novacore-ecosystem/frontend-next-shadcn",
};

export default function RootLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <html lang="en" suppressHydrationWarning>
            <body>
                <Providers>{children}</Providers>
            </body>
        </html>
    );
}
