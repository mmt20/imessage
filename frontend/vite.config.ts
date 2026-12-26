import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import path from "node:path";

// https://vite.dev/config/
export default defineConfig({
    plugins: [tailwindcss(), react(), babel({ presets: [reactCompilerPreset()] })],
    resolve: {
        alias: { "@": path.resolve(import.meta.dirname, "src") },
    },
    build: {
        rolldownOptions: {
            output: {
                codeSplitting: {
                    groups: [
                        { name: "vendor-react", test: /node_modules[\\/](react|react-dom|scheduler|react-router)[\\/]/, priority: 30 },
                        { name: "vendor-clerk", test: /node_modules[\\/]@clerk[\\/]/, priority: 25 },
                        { name: "vendor-heroui", test: /node_modules[\\/](@heroui|@react-aria|@react-stately|@react-types|@internationalized|tailwind-variants|clsx)[\\/]/, priority: 20 },
                        { name: "vendor-query", test: /node_modules[\\/]@tanstack[\\/]/, priority: 15 },
                        { name: "vendor-socket", test: /node_modules[\\/](socket\.io-client|engine\.io-client|socket\.io-parser|@socket\.io)[\\/]/, priority: 15 },
                        { name: "vendor-icons", test: /node_modules[\\/]lucide-react[\\/]/, priority: 10 },
                    ],
                },
            },
        },
    },
});
