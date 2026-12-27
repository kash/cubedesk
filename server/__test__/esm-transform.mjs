import ts from 'typescript';

export default {
	process(source) {
		const {outputText} = ts.transpileModule(source, {
			compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ESNext},
		});
		return {code: outputText};
	},
};
