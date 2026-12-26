import { workspaceLint } from "../eslint.workspaces.mjs";
import reactHooks from "eslint-plugin-react-hooks";
export default [...workspaceLint(true), reactHooks.configs.flat.recommended];
