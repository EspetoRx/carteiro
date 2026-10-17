import overview from "./overview";
import appearance from "./appearance";
import requests from "./requests";
import scripts from "./scripts";
import responses from "./responses";
import auth from "./auth";
import headersCookies from "./headers-cookies";
import environments from "./environments";
import workspaces from "./workspaces";
import git from "./git";
import fileExplorer from "./file-explorer";
import flows from "./flows";
import history from "./history";
import files from "./files";
import codeSnippets from "./code-snippets";
import downloadables from "./downloadables";
import preferences from "./preferences";
import security from "./security";
import troubleshooting from "./troubleshooting";
import releaseNotes from "./release-notes";

export const documentationPages = [
  overview,
  appearance,
  requests,
  ...scripts,
  responses,
  auth,
  headersCookies,
  environments,
  workspaces,
  git,
  fileExplorer,
  flows,
  history,
  files,
  codeSnippets,
  downloadables,
  preferences,
  security,
  troubleshooting,
  releaseNotes,
];
