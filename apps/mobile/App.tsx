import { createApi } from '@dink/api-client';
import { Button, colors, Title } from '@dink/ui';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

const api = createApi(process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000');

export default function App() {
  const [status, setStatus] = useState('tap to check');

  return (
    <View style={styles.container}>
      <Title>Dink 🏓</Title>
      <Text>Pickleball pickup games · running on {Platform.OS}</Text>
      <Button
        label={`API: ${status}`}
        onPress={() =>
          api
            .health()
            .then((h) => setStatus(h.status))
            .catch(() => setStatus('offline'))
        }
      />
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    gap: 16,
    backgroundColor: colors.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
