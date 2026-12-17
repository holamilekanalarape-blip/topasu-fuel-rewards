import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity } from 'react-native';

export default function App() {
  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.logo}>TOPASU</Text>
      <Text style={styles.subtitle}>Fuel Rewards</Text>

      <View style={styles.card}>
        <Text style={styles.label}>Wallet Balance</Text>
        <Text style={styles.balance}>12,450 TOPASU</Text>
        <Text style={styles.credit}>Fuel Credit  ₦8,500</Text>
      </View>

      <View style={styles.grid}>
        <Action label="⛽ Buy Fuel" />
        <Action label="📱 Scan QR" />
        <Action label="🎁 Earn" />
        <Action label="💳 Pay" />
        <Action label="📍 Find Station" />
        <Action label="👛 Wallet" />
        <Action label="📊 Transactions" />
      </View>

      <Text style={styles.note}>
        MVP UI skeleton. Connect to backend at localhost:4000 when running.
      </Text>
      <StatusBar style="auto" />
    </ScrollView>
  );
}

function Action({ label }: { label: string }) {
  return (
    <TouchableOpacity style={styles.action}>
      <Text style={styles.actionText}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 24,
    paddingTop: 60,
    backgroundColor: '#0f172a',
    minHeight: '100%',
  },
  logo: {
    fontSize: 32,
    fontWeight: '800',
    color: '#22c55e',
    textAlign: 'center',
  },
  subtitle: {
    color: '#94a3b8',
    textAlign: 'center',
    marginBottom: 24,
  },
  card: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
  },
  label: { color: '#94a3b8', fontSize: 14 },
  balance: { color: '#fff', fontSize: 28, fontWeight: '700', marginVertical: 4 },
  credit: { color: '#22c55e', fontSize: 16 },
  grid: { gap: 12 },
  action: {
    backgroundColor: '#1e293b',
    padding: 16,
    borderRadius: 12,
  },
  actionText: { color: '#f1f5f9', fontSize: 16 },
  note: { color: '#64748b', marginTop: 32, textAlign: 'center', fontSize: 12 },
});
