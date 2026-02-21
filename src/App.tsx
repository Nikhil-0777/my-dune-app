import { useDune } from "@cognite/dune";
import { useState } from "react";

import { Badge } from "@/components/ui/aura/badge";
import { Button } from "@/components/ui/aura/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/aura/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/aura/dialog";

type ViewSummary = {
  space: string;
  externalId: string;
  version?: string;
  name?: string;
  properties?: Record<string, any>;
};

type ContainerSummary = {
  space: string;
  externalId: string;
  name?: string;
  properties?: Record<string, any>;
};

type ModelSummary = {
  space: string;
  externalId: string;
  version?: string;
  name?: string;
  description?: string;
  views: ViewSummary[];
  containers: ContainerSummary[];
};

type SpaceSummary = {
  space: string;
  name?: string;
  models: ModelSummary[];
};

type DetailItem = {
  type: "view" | "container";
  title: string;
  subtitle: string;
  properties?: Record<string, any>;
};

const matchesIsaManufacturing = (text: string) =>
  text.includes("isa") && (text.includes("manufacturing") || text.includes("manufacture"));

function App() {
  const { sdk, isLoading, error } = useDune();
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [message, setMessage] = useState<string | undefined>();
  const [spaces, setSpaces] = useState<SpaceSummary[]>([]);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailItem, setDetailItem] = useState<DetailItem | null>(null);
  const [expandedSpace, setExpandedSpace] = useState<string | null>(null);
  const [expandedModel, setExpandedModel] = useState<string | null>(null);

  const openDetail = (item: DetailItem) => {
    setDetailItem(item);
    setDetailOpen(true);
  };

  const loadIsaModels = async () => {
    setStatus("loading");
    setMessage(undefined);
    setSpaces([]);

    try {
      const listResponse: any = await sdk.dataModels.list({
        includeGlobal: true,
        inlineViews: false,
        limit: 1000,
      });
      const allModels: any[] = "items" in listResponse
        ? listResponse.items
        : "autoPagingToArray" in listResponse
          ? await listResponse.autoPagingToArray()
          : [];
      const isaModels = allModels.filter((model) => {
        const haystack = `${model.externalId ?? ""} ${model.name ?? ""} ${model.description ?? ""}`.toLowerCase();
        const spaceId = `${model.space ?? ""}`.toLowerCase();
        return (
          matchesIsaManufacturing(haystack) ||
          spaceId.includes("isa") ||
          spaceId.includes("manufacturing") ||
          spaceId.includes("maintenance")
        );
      });

      if (isaModels.length === 0) {
        setStatus("error");
        setMessage("No ISA manufacturing data models found in this project.");
        return;
      }

      const modelRefs = isaModels.map((model) => ({
        space: model.space,
        externalId: model.externalId,
      }));
      const retrievedModels = await sdk.dataModels.retrieve(modelRefs, { inlineViews: true });
      const retrievedItems: any[] = retrievedModels.items ?? [];

      const modelSummaries: ModelSummary[] = retrievedItems.map((model: any) => {
        const views: ViewSummary[] = (model.views ?? []).map((view: any) => ({
          space: view.space,
          externalId: view.externalId,
          version: view.version,
          name: view.name,
          properties: view.properties,
        }));
        const containers = new Map<string, ContainerSummary>();
        views.forEach((view) => {
          Object.values(view.properties ?? {}).forEach((property: any) => {
            const container = property?.container;
            if (container?.space && container?.externalId) {
              const key = `${container.space}:${container.externalId}`;
              containers.set(key, { space: container.space, externalId: container.externalId });
            }
          });
        });
        return {
          space: model.space,
          externalId: model.externalId,
          version: model.version,
          name: model.name,
          description: model.description,
          views,
          containers: Array.from(containers.values()),
        };
      });

      const allContainerRefs = modelSummaries.flatMap((model) => model.containers);
      const uniqueContainerRefs = Array.from(
        new Map(
          allContainerRefs.map((container) => [
            `${container.space}:${container.externalId}`,
            container,
          ])
        ).values()
      );
      if (uniqueContainerRefs.length > 0) {
        const containerResponse = await sdk.containers.retrieve(
          uniqueContainerRefs.map((container) => ({
            space: container.space,
            externalId: container.externalId,
          }))
        );
        const containerMap = new Map<string, ContainerSummary>();
        (containerResponse.items ?? []).forEach((container) => {
          containerMap.set(`${container.space}:${container.externalId}`, {
            space: container.space,
            externalId: container.externalId,
            name: container.name,
            properties: container.properties,
          });
        });
        modelSummaries.forEach((model) => {
          model.containers = model.containers.map(
            (container) =>
              containerMap.get(`${container.space}:${container.externalId}`) ?? container
          );
        });
      }

      const spacesResponse: any = await sdk.spaces.list({
        includeGlobal: true,
        limit: 1000,
      });
      const spacesList: any[] = "items" in spacesResponse
        ? spacesResponse.items
        : "autoPagingToArray" in spacesResponse
          ? await spacesResponse.autoPagingToArray()
          : [];
      const spaceNameMap = new Map<string, string>();
      spacesList.forEach((space) => {
        if (space?.space) {
          spaceNameMap.set(space.space, space.name ?? space.space);
        }
      });

      const spaceMap = new Map<string, SpaceSummary>();
      modelSummaries.forEach((model) => {
        const spaceId = model.space ?? "unknown";
        if (!spaceMap.has(spaceId)) {
          spaceMap.set(spaceId, {
            space: spaceId,
            name: spaceNameMap.get(spaceId),
            models: [],
          });
        }
        spaceMap.get(spaceId)?.models.push(model);
      });

      const sortedSpaces = Array.from(spaceMap.values()).sort((a, b) =>
        a.space.localeCompare(b.space)
      );

      setSpaces(sortedSpaces);
      setStatus("ready");
    } catch (err) {
      setStatus("error");
      setMessage(err instanceof Error ? err.message : "Failed to load ISA data models.");
    }
  };

  if (isLoading) {
    return <div className="p-6 text-sm text-muted-foreground">Loading...</div>;
  }

  if (error) {
    return <div className="p-6 text-sm text-destructive-foreground">{error}</div>;
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-6 py-10">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-muted-foreground">ISA Manufacturing</p>
            <h1 className="text-3xl font-semibold tracking-tight">Data model explorer</h1>
          </div>
          <Badge variant="nordic">{sdk.project}</Badge>
        </header>

        <Card>
          <CardHeader>
            <CardTitle>Load ISA data models</CardTitle>
            <CardDescription>
              Fetch ISA manufacturing data models, then explore containers and views.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <Button onClick={loadIsaModels} disabled={status === "loading"}>
              {status === "loading" ? "Loading..." : "Load ISA models"}
            </Button>
            {message ? <p className="text-sm text-destructive-foreground">{message}</p> : null}
          </CardContent>
        </Card>

        {spaces.length === 0 ? (
          <p className="text-sm text-muted-foreground">No ISA models loaded yet.</p>
        ) : (
          <div className="space-y-3">
            {spaces.map((space) => (
              <div key={space.space} className="rounded-md border border-border">
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-accent"
                  onClick={() =>
                    setExpandedSpace((prev) => (prev === space.space ? null : space.space))
                  }
                >
                  <div>
                    <p className="text-sm font-medium">{space.name ?? space.space}</p>
                    <p className="text-xs text-muted-foreground">{space.space}</p>
                  </div>
                  <Badge variant="secondary">{space.models.length} models</Badge>
                </button>

                {expandedSpace === space.space ? (
                  <div className="border-t border-border p-3 space-y-2">
                    {space.models.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No models in this space.</p>
                    ) : (
                      <div className="space-y-2">
                        {space.models.map((model) => {
                          const modelId = `${model.space}:${model.externalId}:${model.version ?? "latest"}`;
                          return (
                            <div key={modelId} className="rounded-md border border-border">
                              <button
                                type="button"
                                className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-accent"
                                onClick={() =>
                                  setExpandedModel((prev) => (prev === modelId ? null : modelId))
                                }
                              >
                                <div>
                                  <p className="text-sm font-medium">
                                    {model.name ?? model.externalId}
                                  </p>
                                  <p className="text-xs text-muted-foreground">
                                    {model.externalId} {model.version ? `· ${model.version}` : ""}
                                  </p>
                                </div>
                                <div className="flex items-center gap-2">
                                  <Badge variant="secondary">
                                    {model.containers.length} containers
                                  </Badge>
                                  <Badge variant="secondary">{model.views.length} views</Badge>
                                </div>
                              </button>

                              {expandedModel === modelId ? (
                                <div className="border-t border-border p-3 grid gap-4 md:grid-cols-2">
                                  <div className="space-y-2">
                                    <p className="text-xs font-semibold uppercase text-muted-foreground">
                                      Containers
                                    </p>
                                    {model.containers.length === 0 ? (
                                      <p className="text-sm text-muted-foreground">
                                        No containers mapped.
                                      </p>
                                    ) : (
                                      model.containers.map((container) => (
                                        <button
                                          key={`${container.space}:${container.externalId}`}
                                          type="button"
                                          className="w-full rounded-md border border-border bg-background p-2 text-left text-sm hover:bg-accent"
                                          onClick={() =>
                                            openDetail({
                                              type: "container",
                                              title: container.name ?? container.externalId,
                                              subtitle: `${container.space} · ${container.externalId}`,
                                              properties: container.properties,
                                            })
                                          }
                                        >
                                          {container.name ?? container.externalId}
                                        </button>
                                      ))
                                    )}
                                  </div>
                                  <div className="space-y-2">
                                    <p className="text-xs font-semibold uppercase text-muted-foreground">
                                      Views
                                    </p>
                                    {model.views.length === 0 ? (
                                      <p className="text-sm text-muted-foreground">
                                        No views available.
                                      </p>
                                    ) : (
                                      model.views.map((view) => (
                                        <button
                                          key={`${view.space}:${view.externalId}:${view.version ?? "latest"}`}
                                          type="button"
                                          className="w-full rounded-md border border-border bg-background p-2 text-left text-sm hover:bg-accent"
                                          onClick={() =>
                                            openDetail({
                                              type: "view",
                                              title: view.name ?? view.externalId,
                                              subtitle: `${view.space} · ${view.externalId}${
                                                view.version ? ` · ${view.version}` : ""
                                              }`,
                                              properties: view.properties,
                                            })
                                          }
                                        >
                                          {view.name ?? view.externalId}
                                        </button>
                                      ))
                                    )}
                                  </div>
                                </div>
                              ) : null}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}

        <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
          <DialogContent className="max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{detailItem?.title ?? "Details"}</DialogTitle>
              <DialogDescription>{detailItem?.subtitle}</DialogDescription>
            </DialogHeader>
            <div className="space-y-3 pt-2">
              {!detailItem?.properties || Object.keys(detailItem.properties).length === 0 ? (
                <p className="text-sm text-muted-foreground">No properties available.</p>
              ) : (
                <div className="space-y-2">
                  {Object.entries(detailItem.properties).map(([key, value]) => (
                    <div key={key} className="rounded-md border border-border bg-muted p-3 text-sm">
                      <p className="font-medium">{value?.name ?? key}</p>
                      {detailItem.type === "view" ? (
                        <p className="text-xs text-muted-foreground">
                          {value?.container?.space
                            ? `${value.container.space} · ${value.container.externalId}`
                            : "No container mapping"}{" "}
                          {value?.containerPropertyIdentifier
                            ? `· ${value.containerPropertyIdentifier}`
                            : ""}
                        </p>
                      ) : (
                        <p className="text-xs text-muted-foreground">
                          {value?.type?.type ? `Type: ${value.type.type}` : "Type: unknown"}
                        </p>
                      )}
                      {value?.description ? (
                        <p className="text-xs text-muted-foreground">{value.description}</p>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      </main>
    </div>
  );
}

export default App;

