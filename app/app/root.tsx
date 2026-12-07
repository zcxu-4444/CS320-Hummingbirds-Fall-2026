import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
} from "react-router";

import type { Route } from "./+types/root";
import "./app.css";
import { NavBar } from "./components/NavBar";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import { getSupabaseServerClient } from "./supabase/server";
import { useMediaQuery } from "@mui/material";

export async function loader({ request }: Route.LoaderArgs) {
  const { supabase, responseHeaders } = getSupabaseServerClient(request);

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  return Response.json(
    {
      user: error ? null : user,
    },
    { headers: responseHeaders },
  );
}

export const links: Route.LinksFunction = () => [
  { rel: "preconnect", href: "https://fonts.googleapis.com" },
  {
    rel: "preconnect",
    href: "https://fonts.gstatic.com",
    crossOrigin: "anonymous",
  },
  { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
  {
    rel: "stylesheet",
    href: "https://fonts.googleapis.com/css2?family=Nunito:ital,wght@0,200..1000;1,200..1000&display=swap",
  },
];

const theme = createTheme({
  palette: { primary: { main: "#662d91" } },
  typography: {
    fontFamily: '"Nunito", "Helvetica", "Arial", sans-serif',
    // MUI's default is 14; 17.5 makes all MUI text 25% bigger.
    fontSize: 17.5,
  },
});

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <Links />
      </head>
      <body>
        <ThemeProvider theme={theme}>
          <Content>{children}</Content>
        </ThemeProvider>
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

function Content({ children }: { children: React.ReactNode }) {
  const isMobile = useMediaQuery((theme) => theme.breakpoints.down("lg"));
  return (
    <div style={{ paddingTop: 16, paddingBottom: isMobile ? 64 : 0 }}>
      <NavBar isMobile={isMobile} />
      <main className="flex flex-col gap-4 items-center justify-center pt-16 pb-4">
        {children}
      </main>
    </div>
  );
}

export default function App() {
  return <Outlet />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let message = "Oops!";
  let details = "An unexpected error occurred.";
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    message = error.status === 404 ? "404" : "Error";
    details =
      error.status === 404
        ? "The requested page could not be found."
        : error.statusText || details;
  } else if (import.meta.env.DEV && error && error instanceof Error) {
    details = error.message;
    stack = error.stack;
  }

  return (
    <main className="pt-16 p-4 container mx-auto">
      <h1>{message}</h1>
      <p>{details}</p>
      {stack && (
        <pre className="w-full p-4 overflow-x-auto">
          <code>{stack}</code>
        </pre>
      )}
    </main>
  );
}
