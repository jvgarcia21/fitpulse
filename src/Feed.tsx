import { FullPhoto } from "./FullPhoto";
import { palette as t } from "./palette";
import { Pressable, TextInput } from "./Controls";
import { useCallback, useEffect, useRef, useState } from "react";
import { Animated, AccessibilityInfo, ScrollView, StyleSheet, Text, View } from "react-native";

const posts = [
  {
    id: "lara",
    name: "Lara Vega",
    initials: "LV",
    tint: t.avatar,
    time: "24 min",
    activity: "Fuerza",
    session: "Sentadilla",
    metrics: ["60 kg", "3 × 8 reps"],
    photo: require("../assets/demo/gym.jpg"),
    alt: "Atleta haciendo una sentadilla con barra",
    note: "Última serie con el mismo peso y mejor técnica.",
    likes: 12,
  },
  {
    id: "nico",
    name: "Nico Ríos",
    initials: "NR",
    tint: t.avatarAlt,
    time: "1 h",
    activity: "Running",
    session: "Rodaje suave",
    metrics: ["5,2 km", "31 min"],
    photo: require("../assets/demo/run.jpg"),
    alt: "Corredor junto al río",
    note: "Hoy tocaba salir sin mirar el ritmo.",
    likes: 8,
  },
];

type Snapshot = {
  liked: Record<string, boolean>;
  saved: Record<string, boolean>;
  comments: Record<string, string[]>;
};
type FeedStore = {
  execAsync(sql: string): Promise<void>;
  getAllAsync<T>(sql: string): Promise<T[]>;
  runAsync(sql: string, args: string[]): Promise<unknown>;
};

export function Feed({ db }: { db?: FeedStore | null } = {}) {
  const lastTap = useRef<{ id: string; time: number } | null>(null);
  const [pulse] = useState(() => new Animated.Value(0));
  const [pulseId, setPulseId] = useState("");
  const [saved, setSaved] = useState<Record<string, boolean>>({});
  const [onlySaved, setOnlySaved] = useState(false);
  const [liked, setLiked] = useState<Record<string, boolean>>({});
  const photoTap = useCallback((id: string) => {
    const now = Date.now();
    if (lastTap.current?.id !== id || now - lastTap.current.time > 280) {
      lastTap.current = { id, time: now };
      return;
    }
    lastTap.current = null;
    setLiked((old) => old[id] ? old : { ...old, [id]: true });
    setPulseId(id);
    pulse.setValue(1);
    Animated.timing(pulse, { toValue: 0, duration: 420, useNativeDriver: true }).start();
    AccessibilityInfo.announceForAccessibility("Me gusta");
  }, [pulse]);
  const [comments, setComments] = useState<Record<string, string[]>>({});
  const [open, setOpen] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [syncError, setSyncError] = useState(false);
  const savedJson = useRef("");
  const queue = useRef(Promise.resolve());
  useEffect(() => {
    if (!db) return;
    let current = true;
    void (async () => {
      await db.execAsync("CREATE TABLE IF NOT EXISTS feed_interactions (id INTEGER PRIMARY KEY CHECK(id=1), state TEXT NOT NULL)");
      const [row] = await db.getAllAsync<{state: string}>("SELECT state FROM feed_interactions WHERE id=1");
      if (!current) return;
      if (row) {
        const snapshot: Snapshot = JSON.parse(row.state);
        setLiked(snapshot.liked);
        setSaved(snapshot.saved);
        setComments(snapshot.comments);
        savedJson.current = row.state;
      }
      setLoaded(true);
    })().catch(() => { if (current) { setSyncError(true); setLoaded(true); } });
    return () => { current = false; };
  }, [db]);
  useEffect(() => {
    if (!db || !loaded || syncError) return;
    const json = JSON.stringify({ liked, saved, comments });
    if (json === savedJson.current) return;
    savedJson.current = json;
    queue.current = queue.current
      .then(async () => { await db.runAsync("INSERT OR REPLACE INTO feed_interactions (id,state) VALUES (1,?)", [json]); })
      .catch(() => setSyncError(true));
  }, [db, loaded, syncError, liked, saved, comments]);
  const current = posts.find((p) => p.id === open);
  const close = () => {
    setOpen(null);
    setDraft("");
  };
  if (current)
    return (
      <ScrollView
        key="thread"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={f.thread}
      >
        <Pressable accessibilityRole="button" onPress={close} style={f.touch}>
          <Text style={f.action}>← Volver al feed</Text>
        </Pressable>
        <Text accessibilityRole="header" style={f.title}>
          Comentarios
        </Text>
        <Text style={f.sub}>
          {current.name} · {current.session}
        </Text>
        <Text style={f.notice}>
          {db && loaded && !syncError ? "DEMO · Solo en este dispositivo." : "DEMO · Solo durante esta sesión."}
        </Text>
        {(comments[current.id] ?? []).map((c, i) => (
          <View key={i} style={f.comment}>
            <Text style={f.name}>Tú</Text>
            <Text style={f.copy}>{c}</Text>
          </View>
        ))}
        <TextInput
          accessibilityLabel="Tu comentario"
          multiline
          maxLength={280}
          value={draft}
          onChangeText={setDraft}
          placeholder="Escribe un comentario…"
          placeholderTextColor={t.muted}
          style={f.input}
        />
        <Pressable
          accessibilityRole="button"
          disabled={!draft.trim()}
          onPress={() => {
            setComments((old) => ({
              ...old,
              [current.id]: [...(old[current.id] ?? []), draft.trim()],
            }));
            setDraft("");
          }}
          style={[f.send, !draft.trim() && { backgroundColor: t.disabled }]}
        >
          <Text style={[f.sendText, !draft.trim() && { color: t.onDisabled }]}>
            Añadir comentario local
          </Text>
        </Pressable>
      </ScrollView>
    );
  return (
    <ScrollView key="stream" contentContainerStyle={{ paddingBottom: 12 }}>
      <View style={f.heading}>
        {syncError && <Text style={f.notice}>Demo · Cambios guardados solo durante esta sesión</Text>}
        <View style={f.filters}>
          {["Actividad", "Guardados"].map((label, index) => <Pressable key={label} accessibilityRole="button"
            accessibilityState={{ selected: onlySaved === !!index }} onPress={() => setOnlySaved(!!index)}
            style={[f.filter, onlySaved === !!index && f.filterOn]}><Text style={f.action}>{label}</Text></Pressable>)}
        </View>
      </View>
      {onlySaved && !posts.some((p) => saved[p.id]) && <Text style={f.empty}>No tienes entrenamientos guardados. Pulsa el marcador en una actividad.</Text>}
      {posts.filter((p) => !onlySaved || saved[p.id]).map((p) => (
        <View key={p.id} style={f.post}>
          <View style={f.author}>
            <View style={[f.avatar, { backgroundColor: p.tint }]}>
              <Text style={f.avatarText}>{p.initials}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={f.name}>{p.name}</Text>
              <Text style={f.sub}>{p.activity.toUpperCase()} · PERFIL DEMO</Text>
            </View>
            <Text style={f.sub}>{p.time}</Text>
          </View>
          <View style={f.strip}>
            <Text style={f.session}>{p.session}</Text>
            {p.metrics.map((m) => (
              <Text key={m} style={f.metric}>
                {m}
              </Text>
            ))}
          </View>
          <View style={f.hero}>
            <Pressable accessible={false} onPress={() => photoTap(p.id)} testID={"photo-" + p.id}>
              <FullPhoto label={p.alt} source={p.photo} width={1080} height={720} />
            </Pressable>
            {pulseId === p.id && <Animated.View pointerEvents="none" accessible={false} style={[f.overlay, { opacity: pulse }]}>
              <Text style={f.heart}>♥</Text>
            </Animated.View>}
          </View>
          <Text style={f.caption}>{p.note}</Text>
          <View style={f.actions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={"Me gusta · " + p.name}
              accessibilityState={{ selected: !!liked[p.id] }}
              onPress={() =>
                setLiked((old) => ({ ...old, [p.id]: !old[p.id] }))
              }
              style={[f.touch, f.reaction, liked[p.id] && f.filterOn]}
            >
              <Text style={[f.action, liked[p.id] && { color: t.highlight }]}>
                {liked[p.id] ? "♥" : "♡"} {p.likes + Number(!!liked[p.id])}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={"Comentarios · " + p.name}
              onPress={() => {
                setDraft("");
                setOpen(p.id);
              }}
              style={f.touch}
            >
              <Text style={f.action}>
                Comentar
                {comments[p.id]?.length ? " · " + comments[p.id].length : ""}
              </Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={"Guardar · " + p.name}
              accessibilityState={{ selected: !!saved[p.id] }} style={[f.touch, f.bookmark]}
              onPress={() => setSaved((old) => ({...old, [p.id]: !old[p.id]}))}>
              <Text style={[f.action, saved[p.id] && {color: t.highlight}]}>{saved[p.id] ? "Guardado" : "Guardar"}</Text>
            </Pressable>
          </View>
        </View>
      ))}
    </ScrollView>
  );
}
const f = StyleSheet.create({
  heading: { paddingHorizontal: 18, paddingTop: 6, paddingBottom: 9, gap: 5 },
  eyebrow: { color: t.highlight, fontSize: 10, fontWeight: "900", letterSpacing: 3 },
  title: { fontSize: 36, fontWeight: "900", letterSpacing: -2, color: t.ink },
  notice: { fontSize: 12, color: t.muted, fontWeight: "600" },
  filters: { flexDirection: "row", gap: 8, marginTop: 0 },
  filter: { borderRadius: 22, paddingHorizontal: 16, minHeight: 44, justifyContent: "center", backgroundColor: t.surface },
  filterOn: { backgroundColor: "#263357" },
  empty: { padding: 24, color: t.muted, fontSize: 16, lineHeight: 23 },
  post: { marginHorizontal: 12, marginBottom: 15, borderRadius: 21, backgroundColor: t.surface, borderWidth: 1, borderColor: t.divider, overflow: "hidden" },
  author: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 13, paddingVertical: 12 },
  hero: { marginHorizontal: 8, borderRadius: 14, overflow: "hidden" },
  overlay: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
  heart: { color: "#B5C8FF", fontSize: 72, textShadowColor: "#111621", textShadowRadius: 12 },
  reaction: { borderRadius: 18, backgroundColor: t.canvas, paddingHorizontal: 12 },
  bookmark: { marginLeft: "auto", minWidth: 44, alignItems: "center" },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 13, fontWeight: "900", color: t.avatarInk },
  name: { fontSize: 16, fontWeight: "700", color: t.ink },
  sub: { fontSize: 13, color: t.muted },
  strip: {
    backgroundColor: "#171F30",
    borderRadius: 12,
    marginHorizontal: 10,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flexWrap: "wrap",
  },
  session: { color: t.ink, fontSize: 18, fontWeight: "900", flexGrow: 1 },
  metric: { color: t.highlight, fontWeight: "800", fontSize: 13 },
  caption: {
    paddingHorizontal: 18,
    paddingTop: 9,
    color: t.ink,
    fontSize: 15,
    lineHeight: 21,
  },
  actions: { paddingHorizontal: 12, paddingVertical: 6, flexDirection: "row", gap: 15 },
  touch: { minHeight: 44, justifyContent: "center" },
  action: { color: t.ink, fontWeight: "700", fontSize: 15 },
  thread: { padding: 18, gap: 12 },
  comment: {
    paddingVertical: 10,
    gap: 4,
    borderBottomWidth: 1,
    borderColor: t.divider,
  },
  copy: { fontSize: 16, color: t.ink },
  input: {
    padding: 12,
    minHeight: 75,
    borderWidth: 1,
    borderColor: t.line,
    borderRadius: 8,
    fontSize: 16,
    color: t.ink,
  },
  send: {
    backgroundColor: t.primary,
    padding: 14,
    borderRadius: 8,
    alignItems: "center",
  },
  sendText: { color: t.onPrimary, fontWeight: "700" },
});
