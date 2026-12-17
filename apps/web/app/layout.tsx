export const metadata = {
  title: 'TOPASU Fuel',
  description: 'TOPASU Fuel Rewards Admin & Merchant Portal',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
