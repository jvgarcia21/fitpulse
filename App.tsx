import { FullPhoto } from "./src/FullPhoto";
import { palette as t } from "./src/palette";
import { Pressable, TextInput } from "./src/Controls";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import * as Picker from "expo-image-picker";
import * as SQLite from "expo-sqlite";
import { blank, caloriesMigration, insert, schema, validate, values } from "./src/journal";
import { Feed } from "./src/Feed";
import type { Draft, Entry } from "./src/journal";

function Journal() {
  const [tab, setTab] = useState<"feed" | "profile">("feed");
  const database = useRef<SQLite.SQLiteDatabase | null>(null);
  const lock = useRef(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ids, setIds] = useState<number[]>([]);
  const [entry, setEntry] = useState<Entry | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [pickedSize, setPickedSize] = useState<{
    width: number;
    height: number;
  }>();
  const [details, setDetails] = useState(false);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);

  async function run(action: () => Promise<void>, message: string) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch {
      setError(message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function init() {
    void run(async () => {
      const db =
        database.current ?? (await SQLite.openDatabaseAsync("fitpulse.db"));
      database.current = db;
      await db.execAsync(schema);
      const columns = await db.getAllAsync<{ name: string }>("PRAGMA table_info(entries)");
      if (!columns.some(({ name }) => name === "calories")) {
        await db.execAsync(caloriesMigration);
      }
      const rows = await db.getAllAsync<{ id: number }>(
        "SELECT id FROM entries ORDER BY id DESC",
      );
      const first = rows.length
        ? await db.getFirstAsync<Entry>(
            "SELECT * FROM entries WHERE id=?",
            rows[0].id,
          )
        : null;
      setIds(rows.map((row) => row.id));
      setEntry(first);
      setReady(true);
    }, "No se pudo abrir el diario. Vuelve a intentarlo.");
  }
  useEffect(init, []);

  function selectPhoto() {
    void run(async () => {
      const result = await Picker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.65,
        base64: true,
      });
      if (result.canceled) return;
      const photo = result.assets[0]?.base64;
      if (!photo || photo.length > 4 * 1024 * 1024) {
        setError("Elige otra imagen de hasta 3 MiB después de comprimir.");
        return;
      }
      setPickedSize({
        width: result.assets[0].width,
        height: result.assets[0].height,
      });
      setDraft((current) => ({ ...(current ?? blank()), photo }));
      scroll.current?.scrollTo({ y: 0, animated: false });
    }, "No se pudo abrir la foto. Comprueba el acceso a Fotos o elige otra imagen.");
  }

  function save() {
    if (!draft || !database.current) return;
    const problem = validate(draft);
    if (problem) {
      setDetails(true);
      setError(problem);
      return;
    }
    const db = database.current;
    void run(async () => {
      const params = values(draft);
      const { lastInsertRowId: id } = await db.runAsync(insert, params);
      setEntry({
        id,
        photo: draft.photo,
        date: draft.date,
        note: draft.note.trim(),
        activity: draft.activity.trim(),
        minutes: draft.minutes ? Number(draft.minutes) : null,
        calories: draft.calories ? Number(draft.calories) : null,
      });
      setTab("profile");
      setIds((previous) => [id, ...previous]);
      setDetails(false);
      setDraft(null);
      scroll.current?.scrollTo({ y: 0, animated: false });
    }, "No se pudo guardar. Tu borrador sigue aquí.");
  }

  function show(id: number) {
    void run(async () => {
      const found = await database.current!.getFirstAsync<Entry>(
        "SELECT * FROM entries WHERE id=?",
        id,
      );
      if (!found) throw new Error("Missing entry");
      setEntry(found);
    }, "No se pudo abrir esta entrada.");
  }

  function field(
    key: Exclude<keyof Draft, "photo">,
    label: string,
    hint: string,
    limit: number,
  ) {
    return (
      <View style={s.field}>
        <Text style={s.label}>{label}</Text>
        <TextInput
          accessibilityLabel={label}
          placeholder={hint}
          placeholderTextColor={t.muted}
          style={s.input}
          value={draft?.[key]}
          editable={!busy}
          maxLength={limit}
          multiline={key === "note"}
          keyboardType={key === "minutes" || key === "calories" ? "number-pad" : "default"}
          onChangeText={(value) => {
            setDraft((current) => current && { ...current, [key]: value });
            setError("");
          }}
        />
      </View>
    );
  }
  const index = entry ? ids.indexOf(entry.id) : -1;
  const photo = draft?.photo ?? entry?.photo;
  const day = entry && new Date(entry.date + "T12:00:00");
  const action = (title: string, onPress: () => void, primary = false) => (
    <Pressable
      accessibilityRole="button"
      disabled={busy}
      accessibilityState={{ disabled: busy }}
      onPress={onPress}
      style={() => [primary ? s.primary : s.link]}
    >
      <Text style={primary ? s.cta : s.linkText}>{title}</Text>
      {primary && (
        <Text accessible={false} style={s.ctaIcon}>
          {draft ? "✓" : "+"}
        </Text>
      )}
    </Pressable>
  );
  return (
    <SafeAreaView style={s.page}>
      <StatusBar style={t.status} />
      <KeyboardAvoidingView behavior="padding" style={s.flex}>
        <View style={s.mast}>
          <Text style={s.brand}>FitPulse</Text>
          <View style={{borderRadius: 12, backgroundColor: "#263357", paddingHorizontal: 10, paddingVertical: 5}}>
            <Text style={{color: t.highlight, fontSize: 10, fontWeight: "800", letterSpacing: 1}}>DEMO</Text>
          </View>
        </View>
        <View
          style={{
            flex: 1,
            display: tab === "feed" && !draft ? "flex" : "none",
          }}
        >
          <Feed db={ready ? database.current : null} />
        </View>
        {(tab === "profile" || draft) && (
          <>
            <ScrollView
              ref={scroll}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={s.content}
            >
              {draft ? (
                <View style={s.row}>
                  <Text accessibilityRole="header" style={s.editorTitle}>
                    Nueva entrada
                  </Text>
                  {action("Cancelar", () => {
                    setDraft(null);
                    setDetails(false);
                    setError("");
                  })}
                </View>
              ) : (
                <View style={s.heading}>
                  <Text accessibilityRole="header" style={s.editorTitle}>
                    Mi progreso
                  </Text>
                  <Text style={s.linkText}>
                    {ids.length}{" "}
                    {ids.length === 1
                      ? "entrenamiento guardado"
                      : "entrenamientos guardados"}
                  </Text>
                  <Text style={s.metric}>
                    Diario privado
                    {day
                      ? " · " +
                        day.toLocaleDateString("es", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })
                      : ""}
                  </Text>
                </View>
              )}
              {photo && (
                <View style={s.imageWrap}>
                  <FullPhoto
                    label="Foto de la entrada"
                    width={draft ? pickedSize?.width : undefined}
                    height={draft ? pickedSize?.height : undefined}
                    source={{ uri: "data:image/jpeg;base64," + photo }}
                  />
                  {draft && (
                    <Pressable
                      accessibilityRole="button"
                      disabled={busy}
                      onPress={selectPhoto}
                      style={s.change}
                    >
                      <Text style={s.changeText}>Cambiar foto</Text>
                    </Pressable>
                  )}
                </View>
              )}
              {draft ? (
                <View style={s.pad}>
                  <TextInput
                    accessibilityLabel="Nota (opcional)"
                    multiline
                    maxLength={280}
                    editable={!busy}
                    placeholder="Añade una nota…"
                    placeholderTextColor={t.muted}
                    style={s.noteInput}
                    value={draft.note}
                    onChangeText={(note) =>
                      setDraft((current) => current && { ...current, note })
                    }
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: details }}
                    onPress={() => setDetails(!details)}
                    style={s.disclosure}
                  >
                    <Text style={s.linkText}>Detalles del entrenamiento</Text>
                    <Text style={s.sign}>{details ? "−" : "+"}</Text>
                  </Pressable>
                  {details && (
                    <View style={s.fields}>
                      <Text style={s.label}>Registro manual</Text>
                      <Text style={s.metric}>Apple Salud no está conectada en esta versión. No se piden permisos ni se leen datos del reloj.</Text>
                      {field(
                        "activity",
                        "Actividad (opcional)",
                        "Ej. Caminata",
                        60,
                      )}
                      {field(
                        "minutes",
                        "Duración en minutos (opcional)",
                        "Ej. 35",
                        5,
                      )}
                      {field(
                        "calories",
                        "Calorías activas (opcional)",
                        "Ej. 180",
                        5,
                      )}
                      {field("date", "Fecha", "AAAA-MM-DD", 10)}
                    </View>
                  )}
                </View>
              ) : entry ? (
                <View style={s.pad}>
                  {!!(entry.activity || entry.minutes || entry.calories != null) && (
                    <View style={s.metrics}>
                      {!!entry.activity && (
                        <Text style={s.kicker}>
                          {entry.activity.toLocaleUpperCase("es")}
                        </Text>
                      )}
                      {!!entry.minutes && (
                        <Text style={s.metric}>{entry.minutes} min</Text>
                      )}
                      {entry.calories != null && (
                        <Text style={s.metric}>{entry.calories} kcal activas</Text>
                      )}
                    </View>
                  )}
                  {!!entry.note && <Text style={s.caption}>{entry.note}</Text>}
                  {ids.length > 1 && (
                    <View style={s.row}>
                      {index > 0 &&
                        action("← Más reciente", () => show(ids[index - 1]))}
                      {index < ids.length - 1 &&
                        action("Anterior →", () => show(ids[index + 1]))}
                    </View>
                  )}
                </View>
              ) : ready ? (
                <View style={s.empty}>
                  <View style={s.frame}>
                    <View style={s.film}>
                      <View style={s.lens} />
                    </View>
                  </View>
                  <Text accessibilityRole="header" style={s.title}>
                    Tu primer entrenamiento
                  </Text>
                  <Text style={s.body}>
                    Empieza con una foto de tu entrenamiento o de tu paseo.
                  </Text>
                </View>
              ) : (
                !busy && action("Abrir diario", init)
              )}
              {busy && (
                <ActivityIndicator
                  accessibilityLabel="Procesando"
                  color={t.highlight}
                />
              )}
            </ScrollView>
          </>
        )}
        {!!error && (
          <Text accessibilityRole="alert" style={s.error}>
            {error}
          </Text>
        )}
        {ready && draft && (
          <View style={s.footer}>
            {action(
              draft
                ? "Guardar en privado"
                : entry
                  ? "Añadir otra foto"
                  : "Elegir mi primera foto",
              draft ? save : selectPhoto,
              true,
            )}
            <Text style={s.privacy}>Solo tú puedes ver este diario</Text>
          </View>
        )}
        {!draft && (
          <View
            style={{
              flexDirection: "row",
              backgroundColor: t.surface,
              paddingVertical: 5,
              borderTopWidth: 1,
              borderColor: t.divider,
            }}
          >
            {(["Inicio", "＋ Registrar", "Progreso"] as const).map((label, i) => (
              <Pressable
                key={label}
                accessibilityRole="button"
                disabled={busy || (i === 1 && !ready)}
                accessibilityState={{
                  selected:
                    (i === 0 && tab === "feed") ||
                    (i === 2 && tab === "profile"),
                }}
                onPress={() => {
                  if (i === 1) selectPhoto();
                  else {
                    setTab(i === 0 ? "feed" : "profile");
                    setError("");
                  }
                }}
                style={{
                  flex: 1,
                  minHeight: 46,
                  justifyContent: "center",
                  alignItems: "center",
                  borderRadius: 9,
                  backgroundColor: i === 1 ? t.primary : "transparent",
                }}
              >
                <Text
                  style={{
                    fontSize: 15,
                    fontWeight:
                      (i === 0 && tab === "feed") ||
                      (i === 2 && tab === "profile") ||
                      i === 1
                        ? "800"
                        : "500",
                    color:
                      i === 1
                        ? t.onPrimary
                        : (i === 0 && tab === "feed") ||
                            (i === 2 && tab === "profile")
                          ? t.highlight
                          : t.muted,
                  }}
                >
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
export default function App() {
  return (
    <SafeAreaProvider>
      <Journal />
    </SafeAreaProvider>
  );
}
const ink = t.ink,
  paper = t.canvas,
  muted = t.muted,
  line = t.line;
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: paper },
  flex: { flex: 1 },
  content: { paddingBottom: 18, flexGrow: 1 },
  mast: {
    marginHorizontal: 22,
    minHeight: 48,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    borderBottomColor: t.divider,
    borderBottomWidth: 1,
    gap: 8,
    flexWrap: "wrap",
  },
  brand: {
    fontSize: 30,
    fontStyle: "italic",
    fontWeight: "900",
    letterSpacing: -2,
    color: ink,
  },
  meta: { fontSize: 11, letterSpacing: 1.6, fontWeight: "700", color: muted },
  heading: { paddingHorizontal: 22, paddingTop: 25, paddingBottom: 18, gap: 3 },
  title: {
    fontSize: 28,
    letterSpacing: -2.2,
    color: ink,
  },
  editorTitle: {
    fontSize: 32,
    letterSpacing: -1.3,
    color: ink,
    flexShrink: 1,
  },
  imageWrap: { position: "relative" },
  change: {
    alignSelf: "flex-end",
    marginRight: 14,
    backgroundColor: paper,
    borderRadius: 18,
    paddingHorizontal: 15,
    minHeight: 44,
    justifyContent: "center",
  },
  changeText: { fontSize: 13, fontWeight: "700", color: ink },
  row: {
    paddingHorizontal: 22,
    paddingVertical: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  pad: { paddingHorizontal: 22 },
  metrics: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flexWrap: "wrap",
    marginTop: 20,
  },
  kicker: {
    fontSize: 12,
    letterSpacing: 1.4,
    fontWeight: "800",
    color: t.ink,
  },
  metric: { color: muted, fontSize: 14 },
  caption: {
    fontSize: 27,
    lineHeight: 35,
    color: ink,
    marginTop: 12,
  },
  link: { minHeight: 44, justifyContent: "center" },
  linkText: { fontSize: 15, fontWeight: "600", color: ink },
  noteInput: {
    fontSize: 23,
    minHeight: 76,
    paddingVertical: 16,
    color: ink,
  },
  disclosure: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: line,
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sign: { fontSize: 23, color: ink },
  fields: { paddingVertical: 14, gap: 12 },
  field: { gap: 4 },
  label: { fontSize: 13, color: muted },
  input: {
    color: ink,
    fontSize: 17,
    minHeight: 44,
    borderBottomWidth: 1,
    borderColor: line,
  },
  footer: {
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 10,
    gap: 8,
    backgroundColor: paper,
  },
  primary: {
    backgroundColor: t.primary,
    borderRadius: 10,
    paddingHorizontal: 17,
    paddingVertical: 10,
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  cta: { fontWeight: "700", fontSize: 17, color: t.onPrimary, flexShrink: 1 },
  ctaIcon: { fontSize: 23, color: t.onPrimary },
  privacy: { color: muted, textAlign: "center", fontSize: 12 },
  empty: { flex: 1, justifyContent: "center", padding: 24, gap: 14 },
  frame: {
    width: 105,
    height: 92,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 10,
  },
  film: {
    width: 78,
    height: 78,
    backgroundColor: t.surface,
    transform: [{ rotate: "-8deg" }],
    borderWidth: 1,
    borderColor: ink,
    alignItems: "center",
    justifyContent: "center",
  },
  lens: {
    width: 38,
    height: 38,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: ink,
  },
  body: { fontSize: 18, lineHeight: 26, color: muted, maxWidth: 320 },
  error: { color: t.error, paddingHorizontal: 22, fontSize: 15 },
});
