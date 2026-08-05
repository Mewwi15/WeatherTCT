import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Screen } from "../types/weather";
import { appTabs } from "./tabs";

type BottomNavProps = {
  current: Screen;
  onToday: () => void;
  onForecast: () => void;
  onCities: () => void;
  onPlans: () => void;
};

export function BottomNav({
  current,
  onToday,
  onForecast,
  onCities,
  onPlans,
}: BottomNavProps) {
  const actions: Record<Exclude<Screen, "welcome">, () => void> = {
    today: onToday,
    forecast: onForecast,
    cities: onCities,
    plans: onPlans,
  };

  return (
    <View style={styles.nav}>
      {appTabs.map((tab) => {
        const active = current === tab.screen;
        return (
          <Pressable
            accessibilityLabel={tab.label}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            key={tab.screen}
            onPress={actions[tab.screen]}
            style={({ pressed }) => [
              styles.item,
              active && styles.itemActive,
              pressed && styles.itemPressed,
            ]}
          >
            {active && <View style={styles.activeMarker} />}
            <Text style={[styles.icon, active && styles.active]}>{tab.icon}</Text>
            <Text style={[styles.label, active && styles.active]}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  nav: {
    alignItems: "center",
    backgroundColor: "rgba(17,31,41,0.91)",
    borderColor: "rgba(255,255,255,0.22)",
    borderRadius: 28,
    borderWidth: 1,
    bottom: 12,
    flexDirection: "row",
    height: 70,
    justifyContent: "space-around",
    left: 14,
    paddingHorizontal: 6,
    paddingVertical: 6,
    position: "absolute",
    right: 14,
    shadowColor: "#07131B",
    shadowOffset: { height: 14, width: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 24,
  },
  item: {
    alignItems: "center",
    borderColor: "transparent",
    borderRadius: 21,
    borderWidth: 1,
    flex: 1,
    justifyContent: "center",
    minHeight: 56,
    position: "relative",
  },
  itemActive: {
    backgroundColor: "rgba(255,255,255,0.13)",
    borderColor: "rgba(255,255,255,0.16)",
  },
  itemPressed: { opacity: 0.64, transform: [{ scale: 0.95 }] },
  activeMarker: {
    backgroundColor: "#7FE2F2",
    borderRadius: 2,
    height: 3,
    position: "absolute",
    top: 5,
    width: 16,
  },
  icon: { color: "rgba(219,231,237,0.52)", fontSize: 19 },
  label: {
    color: "rgba(219,231,237,0.50)",
    fontSize: 9,
    fontWeight: "700",
    marginTop: 3,
  },
  active: { color: "#FFFFFF" },
});
