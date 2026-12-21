import { useMemo, type ComponentProps } from "react";

/**
 * A shader material that shares its uniforms. The `uniforms` prop of
 * `shaderMaterial` is copied by React Three Fiber, which would leave every
 * clock here standing still; only the constructor keeps the same objects.
 */
export default function Shader({
  uniforms,
  raw = false,
  ...props
}: Omit<ComponentProps<"shaderMaterial">, "args" | "uniforms"> & {
  uniforms: Record<string, { value: unknown }>;
  /** Without anything three.js would add. */
  raw?: boolean;
}) {
  const args = useMemo<[{ uniforms: typeof uniforms }]>(
    () => [{ uniforms }],
    [uniforms]
  );
  return raw ? (
    <rawShaderMaterial args={args} {...props} />
  ) : (
    <shaderMaterial args={args} {...props} />
  );
}
