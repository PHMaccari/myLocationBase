import { useState, useEffect } from "react";
import { Alert, FlatList, StyleSheet, View } from "react-native";
import {
  Appbar,
  Button,
  List,
  PaperProvider,
  Switch,
  Text,
  MD3LightTheme as DefaultTheme,
} from "react-native-paper";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import * as SQLite from "expo-sqlite";

import myColors from "./assets/colors.json";
import myColorsDark from "./assets/colorsDark.json";

const STORAGE_KEY_DARKMODE = "@myLocation:darkMode";
const dbPromise = SQLite.openDatabaseAsync("locations.db");

export default function App() {
  const [isSwitchOn, setIsSwitchOn] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [locations, setLocations] = useState([]);

  // Carrega tema default da lib RN PAPER com customização das cores. Para customizar o tema, veja:
  // https://callstack.github.io/react-native-paper/docs/guides/theming/#creating-dynamic-theme-colors
  const [theme, setTheme] = useState({
    ...DefaultTheme,
    myOwnProperty: true,
    colors: myColors.colors,
  });

  async function createTable() {
    const db = await dbPromise;

    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS locations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        latitude REAL NOT NULL,
        longitude REAL NOT NULL,
        created_at TEXT NOT NULL
      );
    `);
  }

  // load darkMode from AsyncStorage
  async function loadDarkMode() {
    try {
      const storedValue = await AsyncStorage.getItem(STORAGE_KEY_DARKMODE);

      if (storedValue !== null) {
        setIsSwitchOn(JSON.parse(storedValue));
      }
    } catch (error) {
      console.log("Erro ao carregar dark mode:", error);
    }
  }

  // darkMode switch event
  async function onToggleSwitch() {
    try {
      const newValue = !isSwitchOn;
      setIsSwitchOn(newValue);
      await AsyncStorage.setItem(STORAGE_KEY_DARKMODE, JSON.stringify(newValue));
    } catch (error) {
      console.log("Erro ao salvar dark mode:", error);
    }
  }

  // get location (bottao capturar localização)
  async function getLocation() {
    try {
      setIsLoading(true);

      const { status } = await Location.requestForegroundPermissionsAsync();

      if (status !== "granted") {
        Alert.alert(
          "Permissão negada",
          "É necessário permitir o acesso à localização."
        );
        return;
      }

      const currentLocation = await Location.getCurrentPositionAsync({});

      const coords = {
        latitude: currentLocation.coords.latitude,
        longitude: currentLocation.coords.longitude,
      };

      const db = await dbPromise;

      await db.runAsync(
        "INSERT INTO locations (latitude, longitude, created_at) VALUES (?, ?, ?)",
        [coords.latitude, coords.longitude, new Date().toISOString()]
      );

      await loadLocations();
    } catch (error) {
      console.log("Erro ao capturar localização:", error);
      Alert.alert("Erro", "Não foi possível capturar a localização.");
    } finally {
      setIsLoading(false);
    }
  }

  // load locations from db sqlite - faz a leitura das localizações salvas no banco de dados
  async function loadLocations() {
    try {
      setIsLoading(true);

      const db = await dbPromise;
      const result = await db.getAllAsync(
        "SELECT * FROM locations ORDER BY id DESC"
      );

      setLocations(result);
    } catch (error) {
      console.log("Erro ao carregar localizações:", error);
      Alert.alert("Erro", "Não foi possível carregar as localizações.");
    } finally {
      setIsLoading(false);
    }
  }
   // Use Effect para carregar o darkMode e as localizações salvas no banco de dados
  // É executado apenas uma vez, quando o componente é montado
  useEffect(() => {
    async function init() {
      await createTable();
      await loadDarkMode();
      await loadLocations();
    }

    init();
  }, []);

  // Efetiva a alteração do tema dark/light quando a variável isSwitchOn é alterada
  // É executado sempre que a variável isSwitchOn é alterada
  useEffect(() => {
    if (isSwitchOn) {
      setTheme((prevTheme) => ({
        ...prevTheme,
        colors: myColorsDark.colors,
      }));
    } else {
      setTheme((prevTheme) => ({
        ...prevTheme,
        colors: myColors.colors,
      }));
    }
  }, [isSwitchOn]);

  return (
    <PaperProvider theme={theme}>
      <Appbar.Header>
        <Appbar.Content title="My Location BASE" />
      </Appbar.Header>

      <View style={[styles.screen, { backgroundColor: theme.colors.background }]}>
        <View style={styles.containerDarkMode}>
          <Text style={{ color: theme.colors.onBackground }}>Dark Mode</Text>
          <Switch value={isSwitchOn} onValueChange={onToggleSwitch} />
        </View>

        <Button
          style={styles.containerButton}
          icon="map"
          mode="contained"
          loading={isLoading}
          onPress={getLocation}
        >
          Capturar localização
        </Button>

        <FlatList
          style={styles.containerList}
          data={locations}
          keyExtractor={(item) => String(item.id)}
          renderItem={({ item }) => (
            <List.Item
              title={`Localização ${item.id}`}
              description={`Latitude: ${item.latitude} | Longitude: ${item.longitude}`}
              titleStyle={{ color: theme.colors.onBackground }}
              descriptionStyle={{ color: theme.colors.onSurfaceVariant }}
            />
          )}
          ListEmptyComponent={
            <Text style={{ color: theme.colors.onBackground, marginTop: 10 }}>
              Nenhuma localização salva.
            </Text>
          }
        />
      </View>
    </PaperProvider>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  containerDarkMode: {
    margin: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  containerButton: {
    margin: 10,
  },
  containerList: {
    margin: 10,
  },
});