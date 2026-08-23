import { i as __require, t as __commonJSMin } from "../_runtime.mjs";
import { t as require_dargs } from "./dargs.mjs";
import { t as require_src$1 } from "./tinyspawn.mjs";
import { t as require_is_unix } from "./is-unix.mjs";
//#region node_modules/youtube-dl-exec/src/constants.js
var require_constants = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var isUnix = require_is_unix();
	var path = __require("path");
	var PLATFORM_WIN = "win32";
	var PLATFORM_UNIX = "unix";
	var YOUTUBE_DL_HOST = process.env.YOUTUBE_DL_HOST ?? "https://api.github.com/repos/yt-dlp/yt-dlp/releases/latest";
	var YOUTUBE_DL_DIR = process.env.YOUTUBE_DL_DIR ?? path.join(__dirname, "..", "bin");
	var YOUTUBE_DL_PLATFORM = process.env.YOUTUBE_DL_PLATFORM ?? isUnix(process.platform) ? PLATFORM_UNIX : PLATFORM_WIN;
	var YOUTUBE_DL_FILENAME = process.env.YOUTUBE_DL_FILENAME || "yt-dlp";
	var YOUTUBE_DL_FILE = !YOUTUBE_DL_FILENAME.endsWith(".exe") && YOUTUBE_DL_PLATFORM === "win32" ? `${YOUTUBE_DL_FILENAME}.exe` : YOUTUBE_DL_FILENAME;
	var YOUTUBE_DL_PATH = path.join(YOUTUBE_DL_DIR, YOUTUBE_DL_FILE);
	var YOUTUBE_DL_SKIP_DOWNLOAD = process.env.YOUTUBE_DL_SKIP_DOWNLOAD;
	module.exports = {
		GITHUB_TOKEN: process.env.GITHUB_TOKEN || process.env.GH_TOKEN,
		YOUTUBE_DL_DIR,
		YOUTUBE_DL_FILE,
		YOUTUBE_DL_FILENAME,
		YOUTUBE_DL_HOST,
		YOUTUBE_DL_PATH,
		YOUTUBE_DL_PLATFORM,
		YOUTUBE_DL_SKIP_DOWNLOAD
	};
}));
//#endregion
//#region node_modules/youtube-dl-exec/src/index.js
var require_src = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var dargs = require_dargs();
	var $ = require_src$1();
	var constants = require_constants();
	var args = (flags = {}) => dargs(flags, { useEquals: false }).filter(Boolean);
	var isJSON = (str = "") => str.startsWith("{");
	var parse = ({ stdout, stderr, ...details }) => {
		if (details.exitCode === 0) return isJSON(stdout) ? JSON.parse(stdout) : stdout;
		throw Object.assign(new Error(stderr), {
			stderr,
			stdout
		}, details);
	};
	var create = (binaryPath) => {
		const needsQuoting = process.platform === "win32" && /\s/.test(binaryPath);
		const safeBinaryPath = needsQuoting ? `"${binaryPath}"` : binaryPath;
		const fn = (...args) => fn.exec(...args).then(parse).catch(parse);
		fn.exec = (url, flags, opts = {}) => {
			const fullArgs = [url].concat(args(flags));
			if (needsQuoting) opts.shell = true;
			return $(safeBinaryPath, fullArgs, opts);
		};
		return fn;
	};
	var update = (binaryPath = constants.YOUTUBE_DL_PATH) => $(binaryPath, ["-U"]);
	var defaultInstance = create(constants.YOUTUBE_DL_PATH);
	module.exports = defaultInstance;
	module.exports.youtubeDl = defaultInstance;
	module.exports.create = create;
	module.exports.update = update;
	module.exports.args = args;
	module.exports.isJSON = isJSON;
	module.exports.constants = constants;
}));
//#endregion
export { require_src as t };
