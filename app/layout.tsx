import "@fontsource-variable/inter";
import "@fontsource-variable/space-grotesk";
import "./style.css";
import "./observatory.css";
import "./research.css";
import "./projects.css";
export const metadata = {
  title: "Wrongiverse · Orbital Observatory",
  description:
    "Investigate gravity, motion, pendulums and satellite orbits in your own universe.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
