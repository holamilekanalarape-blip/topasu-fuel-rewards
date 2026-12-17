export default function Home() {
  return (
    <main style={{ fontFamily: 'system-ui', padding: '2rem', maxWidth: 800, margin: '0 auto' }}>
      <h1>TOPASU Fuel – Admin & Merchant Portal</h1>
      <p>MVP skeleton for demonstration.</p>
      <ul>
        <li>Customer mobile app (Expo) – see <code>apps/mobile</code></li>
        <li>Backend API – see <code>backend</code></li>
        <li>This portal will host Admin Command Center, Station dashboards and Fleet management.</li>
      </ul>
      <h2>Quick links (to be wired)</h2>
      <ul>
        <li>Admin Overview</li>
        <li>Stations</li>
        <li>Reward Rules</li>
        <li>Fraud Alerts</li>
        <li>Fleet Vehicles</li>
      </ul>
      <p style={{ marginTop: '2rem', color: '#666' }}>
        Built for TOPASU submission – closed-loop rewards first, blockchain-ready architecture.
      </p>
    </main>
  );
}
