const defaultTheme = require("tailwindcss/defaultTheme");

module.exports = {
	content: [
		"./src/app/**/*.{ts,tsx,js,jsx}",
		"./src/components/**/*.{ts,tsx,js,jsx}",
		"./src/pages/**/*.{ts,tsx,js,jsx}"
	],
	theme: {
		screens: {
			xs: "400px",
			...defaultTheme.screens
		},
		extend: {
			fontFamily: {
				heading: ["Inter", ...defaultTheme.fontFamily.sans],
				sans: ["Outfit", "var(--outfit)", ...defaultTheme.fontFamily.sans]
			}
		}
	},
	variants: {},
	corePlugins: {
		container: false
	},
	plugins: [
		function ({ addComponents }) {
			addComponents({
				".container": {
					width: "100%",
					"@screen md": {
						width: "768px"
					},
					"@screen lg": {
						width: "960px"
					},
					"@screen xl": {
						width: "1080px"
					}
				}
			});
		}
	]
};
