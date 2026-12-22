import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'HoneySight | Monitoreo de Colmenas',
  description:
    'Panel de monitoreo ambiental y alertas apícolas · Finca Santa Marta, San Cristóbal, Medellín',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="bg-stone-100 text-stone-900 antialiased">
        {children}
      </body>
    </html>
  );
}