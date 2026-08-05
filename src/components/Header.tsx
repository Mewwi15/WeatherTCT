import { StyleSheet, Text, View } from "react-native";

export function Header({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <View style={styles.topBar}>
      <View>
        <Text style={styles.kicker}>{eyebrow}</Text>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.date}>
          {new Date().toLocaleDateString("en-US", {
            weekday: "long",
            month: "short",
            day: "numeric",
          })}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  kicker: {
    color: "#F3CD4E",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 2.1,
  },
  title: {
    color: "#FFFFFF",
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: -0.8,
    marginTop: 2,
  },
  date: {
    color: "rgba(218,214,235,0.68)",
    fontSize: 11,
    fontWeight: "600",
    marginTop: 4,
  },
});
