import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AppProvider } from "../state";
import { AuthFlowProvider } from "../auth-flow";
export default function Layout() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <AuthFlowProvider>
          <StatusBar style="dark" />
          <Stack screenOptions={{ headerShown: false }} />
        </AuthFlowProvider>
      </AppProvider>
    </SafeAreaProvider>
  );
}
