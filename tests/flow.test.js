import React from "react";
import {Image} from "react-native";
import { render, fireEvent, waitFor } from "@testing-library/react-native";
import { launchImageLibraryAsync } from "expo-image-picker";
import { openDatabaseAsync } from "expo-sqlite";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import App from "../App";
import { blank, validate } from "../src/journal";

jest.mock("expo-image-picker", () => ({ launchImageLibraryAsync: jest.fn() }));
jest.mock("expo-sqlite", () => ({ openDatabaseAsync: jest.fn() }));
jest.mock(
  "react-native-safe-area-context",
  () => require("react-native-safe-area-context/jest/mock").default,
);

test("elegir, validar, guardar, cancelar y volver a abrir el diario", async () => {
  const loader = Image.getSize;
  Image.getSize = (_uri, success) => success(320, 480);
  const folder = mkdtempSync(join(tmpdir(), "fitpulse-test-"));
  const oldDb = new DatabaseSync(join(folder, "fitpulse.db"));
  oldDb.exec("CREATE TABLE entries (id INTEGER PRIMARY KEY, photo TEXT NOT NULL, date TEXT NOT NULL, note TEXT NOT NULL, activity TEXT NOT NULL, minutes INTEGER)");
  oldDb.prepare("INSERT INTO entries (photo,date,note,activity,minutes) VALUES (?,?,?,?,?)")
    .run("Zm90bw==", "2025-01-01", "Entrada anterior", "Caminata", 20);
  oldDb.close();
  const connections = [];
  openDatabaseAsync.mockImplementation(async (name) => {
    const db = new DatabaseSync(join(folder, name));
    connections.push(db);
    return {
      execAsync: async (sql) => db.exec(sql),
      getAllAsync: async (sql) => db.prepare(sql).all(),
      getFirstAsync: async (sql, id) => db.prepare(sql).get(id),
      runAsync: async (sql, params) => db.prepare(sql).run(...params),
    };
  });
  try {
    const ui = render(<App />);
    launchImageLibraryAsync.mockResolvedValueOnce({
      canceled: false,
      assets: [{ base64: "Zm90bw==" }],
    });
    await waitFor(() => expect(ui.getByText("＋ Registrar")).toBeEnabled());
    fireEvent.press(ui.getByText("＋ Registrar"));
    fireEvent.changeText(
      await ui.findByLabelText("Nota (opcional)"),
      "Caminata con Ana",
    );
    expect(ui.queryByLabelText("Duración en minutos (opcional)")).toBeNull();
    fireEvent.press(ui.getByText("Detalles del entrenamiento"));
    fireEvent.changeText(
      ui.getByLabelText("Duración en minutos (opcional)"),
      "0",
    );
    fireEvent.press(ui.getByText("Guardar en privado"));
    await ui.findByText(/entre 1 y 1440/);
    fireEvent.changeText(
      ui.getByLabelText("Duración en minutos (opcional)"),
      "35",
    );
    expect(ui.getByText(/Apple Salud no está conectada/)).toBeTruthy();
    fireEvent.changeText(ui.getByLabelText("Calorías activas (opcional)"), "-1");
    fireEvent.press(ui.getByText("Guardar en privado"));
    await ui.findByText(/entero entre 0 y 99999/);
    fireEvent.changeText(ui.getByLabelText("Calorías activas (opcional)"), "180");
    fireEvent.press(ui.getByText("Guardar en privado"));
    await ui.findByText("35 min");
    expect(ui.getByText("180 kcal activas")).toBeTruthy();
    expect(ui.getByText("Caminata con Ana")).toBeTruthy();
    launchImageLibraryAsync.mockResolvedValueOnce({ canceled: true });
    fireEvent.press(ui.getByText("＋ Registrar"));
    await waitFor(() => expect(ui.getByText("＋ Registrar")).toBeEnabled());
    expect(ui.queryByText("Nueva entrada")).toBeNull();
    ui.unmount();
    connections.pop().close();
    const reopened = render(<App />);
    await waitFor(() =>
      expect(reopened.getByText("＋ Registrar")).toBeEnabled(),
    );
    fireEvent.press(reopened.getByText("Progreso"));
    expect(await reopened.findByText("Caminata con Ana")).toBeTruthy();
    expect(reopened.getByLabelText("Foto de la entrada").props.source.uri).toBe(
      "data:image/jpeg;base64,Zm90bw==",
    );
    expect(reopened.getByText("180 kcal activas")).toBeTruthy();
    fireEvent.press(reopened.getByText("Anterior →"));
    await reopened.findByText("Entrada anterior");
    expect(reopened.queryByText(/kcal activas/)).toBeNull();
    reopened.unmount();
  } finally {
    Image.getSize = loader;
    connections.forEach((db) => db.close());
    rmSync(folder, { recursive: true, force: true });
  }
});

test.each([
  [{ photo: "" }, false],
  [{ date: "2025-02-29" }, false],
  [{ date: "2024-02-29" }, true],
  [{ date: "2099-01-01" }, false],
  [{ minutes: "1.5" }, false],
  [{ minutes: "1441" }, false],
  [{ minutes: "1440" }, true],
  [{ calories: "0" }, true],
  [{ calories: "99999" }, true],
  [{ calories: "100000" }, false],
  [{ calories: "1.1" }, false],
  [{ note: "a".repeat(281) }, false],
  [{}, true],
])("validación %o", (overrides, valid) => {
  expect(
    validate(
      { ...blank(), date: "2025-01-01", photo: "Zm90bw==", ...overrides },
      "2026-12-04",
    ) === "",
  ).toBe(valid);
});

test("feed ficticio: reacción reversible y comentario local", () => {
  const { Feed } = require("../src/Feed");
  const ui = render(<Feed />);
  expect(ui.getByText("Lara Vega")).toBeTruthy();
  expect(ui.getByText("Nico Ríos")).toBeTruthy();
  const like = ui.getByLabelText("Me gusta · Lara Vega");
  fireEvent.press(like);
  expect(ui.getByText(/♥.*13/)).toBeTruthy();
  fireEvent.press(like);
  expect(ui.getByText(/♡.*12/)).toBeTruthy();
  fireEvent.press(ui.getByLabelText("Comentarios · Lara Vega"));
  fireEvent.changeText(ui.getByLabelText("Tu comentario"), "  Buen ritmo  ");
  fireEvent.press(ui.getByText("Añadir comentario local"));
  expect(ui.getByText("Buen ritmo")).toBeTruthy();
  fireEvent.press(ui.getByText(/Volver al feed/));
  fireEvent.press(ui.getByLabelText("Comentarios · Nico Ríos"));
  expect(ui.queryByText("Buen ritmo")).toBeNull();
});

test("doble toque suma una vez y Guardados filtra sin modificar el feed", () => {
  const { Feed } = require("../src/Feed");
  const ui = render(<Feed />);
  const photo = ui.getByTestId("photo-lara");
  fireEvent.press(photo);
  expect(ui.getByText(/♡.*12/)).toBeTruthy();
  fireEvent.press(photo);
  expect(ui.getByText(/♥.*13/)).toBeTruthy();
  fireEvent.press(photo);
  fireEvent.press(photo);
  expect(ui.getByText(/♥.*13/)).toBeTruthy();
  fireEvent.press(ui.getByLabelText("Guardar · Lara Vega"));
  fireEvent.press(ui.getByText("Guardados"));
  expect(ui.queryByText("Nico Ríos")).toBeNull();
  expect(ui.getByText("Lara Vega")).toBeTruthy();
  fireEvent.press(ui.getByLabelText("Guardar · Lara Vega"));
  expect(ui.getByText(/No tienes entrenamientos/)).toBeTruthy();
});

test("like, guardado y comentario se recuperan al reabrir con SQLite real", async () => {
  const { Feed } = require("../src/Feed");
  const sqlite = new DatabaseSync(":memory:");
  const db = {
    execAsync: async (sql) => sqlite.exec(sql),
    getAllAsync: async (sql) => sqlite.prepare(sql).all(),
    runAsync: async (sql, args) => sqlite.prepare(sql).run(...args),
  };
  try {
    const first = render(<Feed db={db} />);
    await waitFor(() => expect(sqlite.prepare("SELECT state FROM feed_interactions WHERE id=1").get()).toBeTruthy());
    fireEvent.press(first.getByLabelText("Me gusta · Lara Vega"));
    fireEvent.press(first.getByLabelText("Guardar · Lara Vega"));
    fireEvent.press(first.getByLabelText("Comentarios · Lara Vega"));
    fireEvent.changeText(first.getByLabelText("Tu comentario"), "Buena técnica");
    fireEvent.press(first.getByText("Añadir comentario local"));
    await waitFor(() => expect(JSON.parse(sqlite.prepare("SELECT state FROM feed_interactions WHERE id=1").get().state)).toEqual({
      liked: { lara: true }, saved: { lara: true }, comments: { lara: ["Buena técnica"] },
    }));
    first.unmount();
    const reopened = render(<Feed db={db} />);
    await reopened.findByText(/♥.*13/);
    fireEvent.press(reopened.getByText("Guardados"));
    expect(reopened.queryByText("Nico Ríos")).toBeNull();
    fireEvent.press(reopened.getByLabelText("Comentarios · Lara Vega"));
    expect(reopened.getByText("Buena técnica")).toBeTruthy();
    reopened.unmount();
  } finally {
    sqlite.close();
  }
});
