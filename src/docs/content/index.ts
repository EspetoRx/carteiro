import overview from "./overview";
import requests from "./requests";
import scripts from "./scripts";
import responses from "./responses";
import auth from "./auth";
import headersCookies from "./headers-cookies";
import environments from "./environments";
import workspaces from "./workspaces";
import flows from "./flows";
import history from "./history";
import files from "./files";
import codeSnippets from "./code-snippets";
import preferences from "./preferences";
import security from "./security";
import troubleshooting from "./troubleshooting";
import releaseNotes from "./release-notes";

export const documentationPages = [
  overview,
  requests,
  ...scripts,
  responses,
  auth,
  headersCookies,
  environments,
  workspaces,
  flows,
  history,
  files,
  codeSnippets,
  preferences,
  security,
  troubleshooting,
  releaseNotes,
];
