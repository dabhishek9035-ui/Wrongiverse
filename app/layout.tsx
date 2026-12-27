import "@fontsource-variable/inter";
import "@fontsource-variable/space-grotesk";
import "./style.css";
import "./observatory.css";
export const metadata = {
  title: "Wrongiverse · Orbital Observatory",
  description:
    "Investigate gravity, motion and pendulums in your own universe.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
