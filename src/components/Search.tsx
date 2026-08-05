import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

export function Search({
  city,
  onChange,
  onSearch,
}: {
  city: string;
  onChange: (value: string) => void;
  onSearch: () => void;
}) {
  return (
    <View style={styles.bar}>
      <Text style={styles.icon}>⌕</Text>
      <TextInput
        accessibilityLabel="City name"
        autoCapitalize="words"
        onChangeText={onChange}
        onSubmitEditing={onSearch}
        placeholder="Search for a city..."
        placeholderTextColor="#AAA6C8"
        returnKeyType="search"
        style={styles.input}
        value={city}
      />
      <Pressable
        accessibilityLabel="Search weather"
        onPress={onSearch}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      >
        <Text style={styles.buttonText}>→</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    alignItems: "center",
    backgroundColor: "rgba(10,16,46,0.58)",
    borderColor: "rgba(255,255,255,0.17)",
    borderRadius: 20,
    borderWidth: 1,
    flexDirection: "row",
    marginTop: 20,
    paddingLeft: 15,
    paddingRight: 7,
  },
  icon: { color: "#CFCBE7", fontSize: 25, marginRight: 8, marginTop: -3 },
  input: { color: "#FFFFFF", flex: 1, fontSize: 15, height: 52 },
  button: {
    alignItems: "center",
    backgroundColor: "#F3CD4E",
    borderRadius: 13,
    height: 40,
    justifyContent: "center",
    width: 42,
  },
  buttonText: { color: "#272041", fontSize: 24, fontWeight: "700" },
  pressed: { opacity: 0.72, transform: [{ scale: 0.97 }] },
});
