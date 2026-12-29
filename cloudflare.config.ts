import { defineConfig } from "cf/config";

export default defineConfig({
	accountId: "1efaea1829ddf92205d2b7fc6d6cce28",
	worker: {
		name: "banana-farm",
		compatibilityDate: "2026-04-17",
		assets: {
			notFoundHandling: "single-page-application",
		},
		domains: [
			"bananafarm.ing",
			"www.bananafarm.ing",
		],
	},
});
