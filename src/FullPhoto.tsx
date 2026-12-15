import { useEffect, useState } from "react";
import { Image, type ImageSourcePropType } from "react-native";
import { palette } from "./palette";

export function frameRatio(width?: number, height?: number) {
  if (
    !width ||
    !height ||
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  )
    return 1;
  return Math.max(0.75, width / height);
}

export function FullPhoto({
  source,
  label,
  width,
  height,
}: {
  source: ImageSourcePropType;
  label: string;
  width?: number;
  height?: number;
}) {
  const uri =
    typeof source === "object" && "uri" in source
      ? source.uri
      : undefined;
  const [measured, setMeasured] = useState<{
    uri: string;
    width: number;
    height: number;
  } | null>(null);
  useEffect(() => {
    if (!uri) return;
    let current = true;
    Image.getSize(
      uri,
      (w, h) => {
        if (current) setMeasured({ uri, width: w, height: h });
      },
      () => {},
    );
    return () => {
      current = false;
    };
  }, [uri]);
  const size = measured && measured.uri === uri ? measured : { width, height };
  return (
    <Image
      accessible
      accessibilityLabel={label}
      source={source}
      resizeMode="contain"
      style={{
        width: "100%",
        aspectRatio: frameRatio(size.width, size.height),
        backgroundColor: palette.canvas,
      }}
    />
  );
}
