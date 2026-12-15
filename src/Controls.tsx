import { useState } from "react";
import {
  Pressable as NativePressable,
  TextInput as NativeInput,
} from "react-native";
import type { PressableProps, TextInputProps, ViewStyle } from "react-native";
import { palette } from "./palette";

const ring: ViewStyle = {
  outlineColor: palette.focus,
  outlineWidth: 2,
  outlineStyle: "solid",
  outlineOffset: 2,
};
export function Pressable({
  style,
  onFocus,
  onBlur,
  ...props
}: PressableProps) {
  const [focused, setFocused] = useState(false);
  return (
    <NativePressable
      {...props}
      onFocus={(e) => {
        setFocused(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        onBlur?.(e);
      }}
      style={(state) => [
        typeof style === "function" ? style(state) : style,
        focused && ring,
        state.pressed && {
          outlineWidth: 2,
          outlineColor: palette.focus,
          outlineStyle: "solid",
        },
      ]}
    />
  );
}
export function TextInput({
  style,
  onFocus,
  onBlur,
  ...props
}: TextInputProps) {
  const [focused, setFocused] = useState(false);
  return (
    <NativeInput
      {...props}
      selectionColor={palette.highlight}
      onFocus={(e) => {
        setFocused(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        onBlur?.(e);
      }}
      style={[style, focused && ring]}
    />
  );
}
