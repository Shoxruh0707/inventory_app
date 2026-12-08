module.exports = ({ config }) => {
  if (process.env.OMBOR_LAN_BUILD !== "1") return config;

  const origin = new URL(process.env.EXPO_PUBLIC_API_ORIGIN);
  if (!/^http:\/\/\d+\.\d+\.\d+\.\d+:4173$/.test(origin.origin) ||
      origin.href !== origin.origin + "/") {
    throw new Error("The LAN APK requires a Wi-Fi IPv4 URL on port 4173.");
  }

  return {
    ...config,
    name: "Ombor Wi-Fi",
    scheme: "ombor-wifi",
    android: { ...config.android, package: "me.ombor.mobile.lan" },
    plugins: config.plugins.map((plugin) =>
      Array.isArray(plugin) && plugin[0] === "expo-build-properties"
        ? [plugin[0], {
            ...plugin[1],
            android: { ...plugin[1].android, usesCleartextTraffic: true },
          }]
        : plugin,
    ),
  };
};
