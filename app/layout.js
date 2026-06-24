//app/layout.js
import "./globals.css";
import MongoDbConsoleLogger from "./components/MongoDbConsoleLogger";

export const metadata = {
  title: "Advice Chat",
  description: "powered by ADVICE IT INFINITE LIMITED",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <MongoDbConsoleLogger />
        {children}
      </body>
    </html>
  );
}
