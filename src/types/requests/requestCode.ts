import type { HttpMethod, ParamItem } from "./http";


export interface ParsedRequestCode {
  language: string;
  request: {
    method: HttpMethod;
    url: string;
    reqBody: string;
    headerParams: ParamItem[];
    queryParams: ParamItem[];
  };
}
