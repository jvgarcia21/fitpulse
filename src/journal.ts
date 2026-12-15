export type Draft = {
  photo: string;
  date: string;
  note: string;
  activity: string;
  minutes: string;
  calories: string;
};
export type Entry = {
  id: number;
  photo: string;
  date: string;
  note: string;
  activity: string;
  minutes: number | null;
  calories: number | null;
};

export function today(now = new Date()) {
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
}

export function blank(): Draft {
  return { photo: "", date: today(), note: "", activity: "", minutes: "", calories: "" };
}

export function validate(d: Draft, maxDate = today()) {
  if (!d.photo) return "Elige una foto para guardar la entrada.";
  if (d.photo.length > 4 * 1024 * 1024)
    return "La foto supera los 3 MiB. Elige una imagen más pequeña.";
  const day = new Date(d.date + "T12:00:00Z");
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(d.date) ||
    !Number.isFinite(day.valueOf()) ||
    day.toISOString().slice(0, 10) !== d.date ||
    d.date > maxDate
  )
    return "Introduce una fecha válida hasta hoy (AAAA-MM-DD).";
  if (d.note.trim().length > 280 || d.activity.trim().length > 60)
    return "Acorta la nota o la actividad.";
  if (
    d.minutes &&
    (!/^\d{1,4}$/.test(d.minutes) ||
      Number(d.minutes) < 1 ||
      Number(d.minutes) > 1440)
  )
    return "La duración debe ser un número entero entre 1 y 1440 minutos.";
  if (d.calories && !/^\d{1,5}$/.test(d.calories))
    return "Las calorías activas deben ser un número entero entre 0 y 99999.";
  return "";
}

export const schema =
  "CREATE TABLE IF NOT EXISTS entries (id INTEGER PRIMARY KEY, photo TEXT NOT NULL, date TEXT NOT NULL, note TEXT NOT NULL, activity TEXT NOT NULL, minutes INTEGER, calories INTEGER)";
export const caloriesMigration = "ALTER TABLE entries ADD COLUMN calories INTEGER";
export const insert =
  "INSERT INTO entries (photo,date,note,activity,minutes,calories) VALUES (?,?,?,?,?,?)";
export function values(d: Draft) {
  const error = validate(d);
  if (error) throw new Error(error);
  return [
    d.photo,
    d.date,
    d.note.trim(),
    d.activity.trim(),
    d.minutes ? Number(d.minutes) : null,
    d.calories ? Number(d.calories) : null,
  ];
}
