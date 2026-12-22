import { useSearchParams } from "react-router-dom";
import { Workspace } from "@/components/workspace/Workspace";
import { HTTP_METHODS } from "@/types/apiforge";

export function WorkspacePage() {
  const [params] = useSearchParams();
  const requestId = params.get("request") ?? undefined;
  const methodParam = params.get("method")?.toUpperCase();
  const method = HTTP_METHODS.find((item) => item === methodParam);
  const url = params.get("url") ?? undefined;
  const autoRun = params.get("run") === "1";

  return (
    <Workspace
      key={[requestId, method, url, autoRun].join("|")}
      initialRequestId={requestId}
      initialMethod={method}
      initialUrl={url}
      autoRun={autoRun}
    />
  );
}
