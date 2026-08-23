import { i as __require, t as __commonJSMin } from "../_runtime.mjs";
//#region node_modules/tinyspawn/src/index.js
var require_src = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var { spawn } = __require("child_process");
	var { EOL } = __require("os");
	var EE_PROPS = Object.getOwnPropertyNames(__require("events").EventEmitter.prototype).filter((name) => !name.startsWith("_")).concat([
		"kill",
		"ref",
		"unref"
	]);
	var eos = (stream, listener, buffer = []) => stream[listener] ? stream[listener].on("data", (data) => buffer.push(data)) && buffer : buffer;
	var createChildProcessError = ({ cmd, cmdArgs, childProcess }) => {
		const command = `${cmd} ${cmdArgs.join(" ")}`;
		let message = `The command spawned as:${EOL}${EOL}`;
		message += `  \`${command}\`${EOL}${EOL}`;
		message += `exited with:${EOL}${EOL}`;
		message += `  \`{ signal: '${childProcess.signalCode}', code: ${childProcess.exitCode} }\` ${EOL}${EOL}`;
		message += `with the following trace:${EOL}`;
		const error = new Error(message);
		error.command = command;
		error.name = "ChildProcessError";
		Object.keys(childProcess).filter((key) => !key.startsWith("_") && !["stdio", "stdin"].includes(key)).forEach((key) => {
			error[key] = childProcess[key];
		});
		return error;
	};
	var clean = (str) => str.trim().replace(/\n$/, "");
	var parse = (buffer, { json } = {}) => (encoding, start, end) => {
		const data = clean(Buffer.concat(buffer).toString(encoding, start, end));
		return json ? JSON.parse(data) : data;
	};
	var extend = (defaults) => (input, args, options) => {
		if (!(args instanceof Array)) {
			options = args;
			args = [];
		}
		const [cmd, ...cmdArgs] = input.split(" ").concat(args).filter(Boolean);
		let childProcess;
		const promise = new Promise((resolve, reject) => {
			const opts = {
				...defaults,
				...options
			};
			childProcess = spawn(cmd, cmdArgs, opts);
			const stdout = eos(childProcess, "stdout");
			const stderr = eos(childProcess, "stderr");
			childProcess.on("error", reject).on("exit", (exitCode) => {
				Object.defineProperty(childProcess, "stdout", { get: parse(stdout, opts) });
				Object.defineProperty(childProcess, "stderr", { get: parse(stderr) });
				if (exitCode !== 0) {
					const error = createChildProcessError({
						cmd,
						cmdArgs,
						childProcess
					});
					if (opts.reject !== false) return reject(error);
					childProcess.error = error;
				}
				return resolve(childProcess);
			});
		});
		const subprocess = Object.assign(promise, childProcess);
		if (childProcess) EE_PROPS.forEach((name) => subprocess[name] = childProcess[name].bind(childProcess));
		return subprocess;
	};
	var $ = extend();
	$.extend = extend;
	$.json = $.extend({ json: true });
	module.exports = $;
}));
//#endregion
export { require_src as t };
