import { t as __commonJSMin } from "../_runtime.mjs";
//#region node_modules/is-unix/index.js
var require_is_unix = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	module.exports = (platform = "") => {
		platform = platform.toLowerCase();
		return [
			"aix",
			"android",
			"darwin",
			"freebsd",
			"linux",
			"openbsd",
			"sunos"
		].indexOf(platform) !== -1;
	};
}));
//#endregion
export { require_is_unix as t };
