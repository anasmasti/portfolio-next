export function isLimitedDevice() {
  const { hardwareConcurrency, deviceMemory } =
    window.navigator as Navigator & {
      deviceMemory?: number;
    };
  return (
    (hardwareConcurrency > 0 && hardwareConcurrency <= 4) ||
    (deviceMemory !== undefined && deviceMemory > 0 && deviceMemory <= 4)
  );
}
